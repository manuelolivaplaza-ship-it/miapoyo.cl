-- Puntaje de encaje perfil–oferta (v7). Documentación: docs/encaje.md
--
-- 1. pgvector y campos estructurados por oferta (miapoyo_job_features) con índice HNSW.
--    Los escribe la ingesta (workers/ingesta/encaje.ts) solo para ofertas nuevas o cambiadas.
-- 2. Perfil de encaje por persona (miapoyo_fit_profiles): cuentas («u:<uuid>») e invitados
--    («g:<uuid>» del cookie firmado miapoyo_guest), con su embedding.
-- 3. Caché de puntajes por persona (miapoyo_fit_cache): se recalcula solo si cambia el perfil
--    o entran ofertas nuevas (catalog_version).
-- 4. Señales de feedback (miapoyo_fit_feedback): guardar, «no me interesa» y clic en postular,
--    con los componentes del puntaje, para ajustar los pesos (scripts/encaje/ajustar-pesos.ts).
-- 5. RPC miapoyo_match_jobs: las N ofertas más cercanas al embedding del perfil.
--
-- Todas las tablas tienen RLS sin políticas públicas: solo el servidor (service_role) lee y
-- escribe. Las personas ven su perfil a través de la API de MiApoyo, nunca directo.

create extension if not exists vector with schema extensions;

-- 1. Campos estructurados por oferta ------------------------------------------------------

create table if not exists public.miapoyo_job_features (
  job_id text primary key check (char_length(job_id) between 3 and 300),
  input_hash text not null,
  title text not null default '',
  extractor_version integer not null,
  occupation_code text check (occupation_code is null or occupation_code ~ '^[0-9]{4}$'),
  occupation_label text,
  skills_required text[] not null default '{}' check (cardinality(skills_required) <= 24),
  skills_preferred text[] not null default '{}' check (cardinality(skills_preferred) <= 16),
  min_years integer check (min_years is null or min_years between 0 and 25),
  seniority text check (seniority is null or seniority in ('practica', 'junior', 'semi', 'senior', 'lider')),
  modality text check (modality is null or modality in ('presencial', 'hibrido', 'remoto')),
  region_slug text,
  comuna text,
  salary_min_clp integer,
  salary_max_clp integer,
  education text check (education is null or education in ('basica', 'media', 'tecnica', 'universitaria', 'postgrado')),
  english text check (english is null or english in ('basico', 'intermedio', 'avanzado')),
  features jsonb not null check (jsonb_typeof(features) = 'object' and octet_length(features::text) <= 8000),
  llm_used boolean not null default false,
  embedding extensions.vector(512),
  embedded_at timestamptz,
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.miapoyo_job_features is
  'Campos del puntaje de encaje por oferta (ocupación CIUO-08, habilidades, seniority, modalidad, ubicación, sueldo, estudios, inglés) y embedding de 512 dimensiones.';

create index if not exists idx_miapoyo_job_features_embedding
  on public.miapoyo_job_features
  using hnsw (embedding extensions.vector_cosine_ops)
  with (m = 16, ef_construction = 64);

create index if not exists idx_miapoyo_job_features_occupation on public.miapoyo_job_features (occupation_code);
create index if not exists idx_miapoyo_job_features_last_seen on public.miapoyo_job_features (last_seen_at);

alter table public.miapoyo_job_features enable row level security;

-- 2. Perfil de encaje por persona -----------------------------------------------------------

create table if not exists public.miapoyo_fit_profiles (
  subject_key text primary key check (subject_key ~ '^(u|g):[0-9a-f-]{36}$'),
  user_id uuid references auth.users(id) on delete cascade,
  profile jsonb not null check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 6000),
  profile_hash text not null,
  embedding extensions.vector(512),
  updated_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_fit_profiles_user on public.miapoyo_fit_profiles (user_id);
alter table public.miapoyo_fit_profiles enable row level security;

-- 3. Caché de puntajes por persona ----------------------------------------------------------

create table if not exists public.miapoyo_fit_cache (
  subject_key text primary key check (subject_key ~ '^(u|g):[0-9a-f-]{36}$'),
  profile_hash text not null,
  catalog_version text not null,
  weights_version text not null,
  results jsonb not null check (jsonb_typeof(results) = 'array' and octet_length(results::text) <= 400000),
  computed_at timestamptz not null default now()
);

alter table public.miapoyo_fit_cache enable row level security;

-- 4. Señales de feedback ---------------------------------------------------------------------

create table if not exists public.miapoyo_fit_feedback (
  id bigint generated always as identity primary key,
  subject_key text not null check (subject_key ~ '^(u|g):[0-9a-f-]{36}$'),
  user_id uuid references auth.users(id) on delete set null,
  job_id text not null check (char_length(job_id) between 3 and 300),
  signal text not null check (signal in ('guardar', 'no_me_interesa', 'postular')),
  score smallint check (score is null or score between 0 and 100),
  components jsonb not null default '{}'::jsonb check (jsonb_typeof(components) = 'object' and octet_length(components::text) <= 2000),
  weights_version text not null,
  created_at timestamptz not null default now(),
  unique (subject_key, job_id, signal)
);

create index if not exists idx_miapoyo_fit_feedback_created on public.miapoyo_fit_feedback (created_at);
alter table public.miapoyo_fit_feedback enable row level security;

-- Las señales de invitados se borran a los 180 días; las de cuentas, con la cuenta.
create or replace function public.prune_miapoyo_fit_feedback()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.miapoyo_fit_feedback
  where user_id is null and created_at < now() - interval '180 days';
  delete from public.miapoyo_fit_profiles
  where user_id is null and updated_at < now() - interval '180 days';
$$;

revoke all on function public.prune_miapoyo_fit_feedback() from public, anon, authenticated;
grant execute on function public.prune_miapoyo_fit_feedback() to service_role;

select cron.schedule(
  'miapoyo-prune-fit-guests',
  '37 4 * * *',
  $$select public.prune_miapoyo_fit_feedback()$$
);

-- 5. Recuperación semántica -----------------------------------------------------------------

create or replace function public.miapoyo_match_jobs(
  query_embedding extensions.vector(512),
  match_count integer default 200
)
returns table (job_id text, similarity double precision)
language sql
stable
security definer
set search_path = ''
as $$
  select f.job_id,
         1 - (f.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.miapoyo_job_features f
  where f.embedding is not null
  order by f.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(coalesce(match_count, 200), 1), 500);
$$;

revoke all on function public.miapoyo_match_jobs(extensions.vector, integer) from public, anon, authenticated;
grant execute on function public.miapoyo_match_jobs(extensions.vector, integer) to service_role;

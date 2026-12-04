-- Prompt v5: Public company ATS ingestion, polite crawler sources,
-- Postgres Spanish + unaccent + trigram search, opt-outs, and ingestion runs.

create extension if not exists unaccent;
create extension if not exists pg_trgm;

create table if not exists public.miapoyo_job_sources (
  id text primary key,
  nombre text not null,
  tipo text not null, -- ats-publico | crawler | api-publica | directa | autorizada | excluida
  ats text,
  endpoint text,
  dominio_empresa text,
  consultora boolean not null default false,
  requiere_js boolean not null default false,
  robots_revisado_el timestamptz,
  robots_permite boolean not null default true,
  terminos_url text,
  terminos_version text,
  terminos_revisado_el timestamptz,
  terminos_hash text,
  estado text not null default 'pendiente', -- activa | pendiente | pausada | bloqueada | retirada | excluida | revisar
  motivo_estado text,
  full_description_allowed boolean not null default false,
  frecuencia_maxima text not null default '6h',
  ultima_corrida timestamptz,
  ultimo_resultado text,
  avisos_vigentes_chile integer not null default 0,
  consecutive_failures integer not null default 0,
  consecutive_empty integer not null default 0,
  paused_until timestamptz,
  etag text,
  last_modified text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_job_sources_estado
  on public.miapoyo_job_sources (estado, tipo);

create table if not exists public.miapoyo_jobs (
  id text primary key,
  source_id text not null references public.miapoyo_job_sources(id) on delete cascade,
  nivel text not null default 'publico', -- publico | autorizado | directo
  external_id text,
  title text not null,
  company text not null,
  company_slug text,
  company_logo_url text,
  region_slug text,
  comuna text,
  comuna_slug text,
  modality text not null default 'presencial',
  schedule text not null default 'completa',
  contract text,
  weekly_hours integer,
  salary_min integer,
  salary_max integer,
  salary_currency text,
  salary_period text,
  salary_basis text,
  cargo_slug text,
  ciuo_code text,
  skills jsonb not null default '[]'::jsonb,
  excerpt text,
  content_hash text,
  apply_url text not null,
  full_description_allowed boolean not null default false,
  is_consultora boolean not null default false,
  client_company_declared boolean not null default true,
  is_international_remote boolean not null default false,
  also_published_on jsonb not null default '[]'::jsonb,
  scam_flags jsonb not null default '[]'::jsonb,
  availability text not null default 'active', -- active | closed | unconfirmed
  date_posted date not null,
  valid_through date,
  missed_runs integer not null default 0,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  closed_at timestamptz,
  search_tsv tsvector generated always as (
    setweight(to_tsvector('spanish', unaccent(coalesce(title, ''))), 'A') ||
    setweight(to_tsvector('spanish', unaccent(coalesce(company, ''))), 'B') ||
    setweight(to_tsvector('spanish', unaccent(coalesce(comuna, '') || ' ' || coalesce(region_slug, ''))), 'C')
  ) stored
);

create index if not exists idx_miapoyo_jobs_tsv
  on public.miapoyo_jobs using gin (search_tsv);

create index if not exists idx_miapoyo_jobs_title_trgm
  on public.miapoyo_jobs using gin (title gin_trgm_ops);

create index if not exists idx_miapoyo_jobs_company_trgm
  on public.miapoyo_jobs using gin (company gin_trgm_ops);

create index if not exists idx_miapoyo_jobs_active_region
  on public.miapoyo_jobs (availability, region_slug, date_posted desc);

create table if not exists public.miapoyo_job_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms integer not null default 0,
  requests_count integer not null default 0,
  offers_new integer not null default 0,
  offers_updated integer not null default 0,
  offers_closed integer not null default 0,
  chile_active_count integer not null default 0,
  status text not null default 'ok',
  error_message text
);

create index if not exists idx_miapoyo_job_runs_started
  on public.miapoyo_job_runs (started_at desc);

create table if not exists public.miapoyo_source_optouts (
  id uuid primary key default gen_random_uuid(),
  domain text not null unique,
  contact_email text not null,
  verification_method text not null default 'email', -- email | dns | file
  token_hash text,
  expires_at timestamptz,
  verified_at timestamptz,
  hide_name boolean not null default false,
  status text not null default 'pending', -- pending | confirmed | expired
  created_at timestamptz not null default now()
);

create or replace view public.miapoyo_public_jobs as
select j.*
from public.miapoyo_jobs j
join public.miapoyo_job_sources s on s.id = j.source_id
where j.availability in ('active', 'unconfirmed')
  and s.estado = 'activa';

alter table public.miapoyo_job_sources enable row level security;
alter table public.miapoyo_jobs enable row level security;
alter table public.miapoyo_job_runs enable row level security;
alter table public.miapoyo_source_optouts enable row level security;

create policy "Public read active job sources"
  on public.miapoyo_job_sources for select
  using (estado = 'activa');

create policy "Public read active jobs"
  on public.miapoyo_jobs for select
  using (availability in ('active', 'unconfirmed'));

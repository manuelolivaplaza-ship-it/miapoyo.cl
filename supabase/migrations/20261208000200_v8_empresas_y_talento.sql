-- MiApoyo.cl · v8c + Panel de Empresas y Búsqueda de Talento con Consentimiento
-- Migración idempotente y reversible.
-- Rollback manual (en orden inverso si se requiere revertir):
--   drop function if exists private.is_active_employer_member(uuid, text);
--   drop trigger if exists trg_miapoyo_audit_immutable on public.miapoyo_audit_logs;
--   drop trigger if exists trg_miapoyo_last_owner on public.miapoyo_employer_members;
--   drop table if exists public.miapoyo_platform_settings, public.miapoyo_portal_outbound_clicks,
--     public.miapoyo_inbound_drafts, public.miapoyo_audit_logs, public.miapoyo_talent_profile_views,
--     public.miapoyo_talent_blocks, public.miapoyo_talent_contact_requests, public.miapoyo_talent_consent_log,
--     public.miapoyo_offer_daily_metrics, public.miapoyo_employer_feeds, public.miapoyo_employer_column_mappings,
--     public.miapoyo_import_rows, public.miapoyo_import_batches, public.miapoyo_employer_invitations,
--     public.miapoyo_employer_members, public.miapoyo_employer_domains, public.miapoyo_employers cascade;

-- 1. Empresas y dominios verificados
create table if not exists public.miapoyo_employers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  rut text not null,
  rut_valid boolean not null default false,
  website text,
  primary_domain text not null,
  status text not null default 'pending_review', -- pending_review | verified | trusted | suspended
  trust_tier text not null default 'new', -- new | trusted
  approved_offers_count integer not null default 0,
  terms_version text not null default '2026-12-v2',
  terms_accepted_at timestamptz not null default now(),
  claimed_at timestamptz,
  suspended_at timestamptz,
  suspension_reason text,
  talent_paused_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_employers_domain
  on public.miapoyo_employers (primary_domain);
create index if not exists idx_miapoyo_employers_status
  on public.miapoyo_employers (status, created_at desc);

create table if not exists public.miapoyo_employer_domains (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  domain text not null,
  status text not null default 'verified', -- pending_review | verified | blocked
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (employer_id, domain)
);

create index if not exists idx_miapoyo_employer_domains_domain
  on public.miapoyo_employer_domains (domain, status);

-- 2. Miembros, roles e invitaciones
create table if not exists public.miapoyo_employer_members (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  full_name text,
  role text not null default 'reclutador', -- propietario | administrador | reclutador | lector
  status text not null default 'active', -- pending | active | removed
  weekly_digest_enabled boolean not null default true,
  daily_applications_digest boolean not null default true,
  last_weekly_digest_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employer_id, email)
);

create index if not exists idx_miapoyo_employer_members_email
  on public.miapoyo_employer_members (email, status);
create index if not exists idx_miapoyo_employer_members_user
  on public.miapoyo_employer_members (user_id) where user_id is not null;

create or replace function public.guard_miapoyo_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_remaining integer;
begin
  if (tg_op = 'DELETE' and old.role = 'propietario' and old.status = 'active')
     or (tg_op = 'UPDATE' and old.role = 'propietario' and old.status = 'active' and (new.role <> 'propietario' or new.status <> 'active')) then
    select count(*) into v_remaining
      from public.miapoyo_employer_members
     where employer_id = old.employer_id
       and id <> old.id
       and role = 'propietario'
       and status = 'active';
    if v_remaining = 0 then
      raise exception 'Debe existir al menos un propietario activo por empresa.';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_miapoyo_last_owner on public.miapoyo_employer_members;
create trigger trg_miapoyo_last_owner
  before update or delete on public.miapoyo_employer_members
  for each row execute function public.guard_miapoyo_last_owner();

create table if not exists public.miapoyo_employer_invitations (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  email text not null,
  role text not null default 'reclutador',
  invited_by_email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_employer_invitations_employer
  on public.miapoyo_employer_invitations (employer_id, created_at desc);

-- 3. Cargas masivas (CSV/XLSX) y mapeos
create table if not exists public.miapoyo_import_batches (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  uploaded_by_email text not null,
  file_name text not null,
  file_format text not null, -- csv | xlsx
  total_rows integer not null default 0,
  created_count integer not null default 0,
  updated_count integer not null default 0,
  skipped_count integer not null default 0,
  error_count integer not null default 0,
  warning_count integer not null default 0,
  status text not null default 'draft', -- draft | published | undone
  undone_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_import_batches_employer
  on public.miapoyo_import_batches (employer_id, created_at desc);

create table if not exists public.miapoyo_import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.miapoyo_import_batches(id) on delete cascade,
  row_number integer not null,
  action text not null, -- create | update | skip | error
  external_ref text,
  offer_id text,
  errors jsonb not null default '[]'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  normalized_payload jsonb not null default '{}'::jsonb
);

create index if not exists idx_miapoyo_import_rows_batch
  on public.miapoyo_import_rows (batch_id, row_number);

create table if not exists public.miapoyo_employer_column_mappings (
  employer_id uuid primary key references public.miapoyo_employers(id) on delete cascade,
  mapping jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Feeds JSON/XML de empleadores
create table if not exists public.miapoyo_employer_feeds (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  feed_url text not null,
  format text not null default 'json', -- json | xml
  rights_accepted boolean not null default false,
  rights_version text not null default '2026-12-v1',
  status text not null default 'active', -- active | paused | error
  last_synced_at timestamptz,
  last_result text,
  last_error text,
  offers_active_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_employer_feeds_employer
  on public.miapoyo_employer_feeds (employer_id, status);

-- 5. Extensiones a ofertas curadas, ATS y métricas
alter table public.miapoyo_curated_offers
  add column if not exists employer_id uuid references public.miapoyo_employers(id) on delete set null,
  add column if not exists import_batch_id uuid references public.miapoyo_import_batches(id) on delete set null,
  add column if not exists feed_id uuid references public.miapoyo_employer_feeds(id) on delete set null,
  add column if not exists external_ref text,
  add column if not exists dedup_fingerprint text,
  add column if not exists workflow_status text not null default 'published', -- draft | pending_review | published | paused | closed | expired
  add column if not exists vacancies integer not null default 1,
  add column if not exists education_level text,
  add column if not exists apply_mode text not null default 'internal', -- internal | external
  add column if not exists show_salary boolean not null default true,
  add column if not exists renewal_count integer not null default 0,
  add column if not exists reminder_7d_sent_at timestamptz,
  add column if not exists reminder_2d_sent_at timestamptz,
  add column if not exists missed_feed_syncs integer not null default 0,
  add column if not exists closed_reason text;

create index if not exists idx_miapoyo_curated_offers_employer
  on public.miapoyo_curated_offers (employer_id, workflow_status, date_posted desc);
create index if not exists idx_miapoyo_curated_offers_extref
  on public.miapoyo_curated_offers (employer_id, external_ref) where external_ref is not null;
create index if not exists idx_miapoyo_curated_offers_dedup
  on public.miapoyo_curated_offers (dedup_fingerprint) where dedup_fingerprint is not null;

-- Endurecer política pública de miapoyo_curated_offers: solo publicados y aprobados
drop policy if exists "read active curated offers" on public.miapoyo_curated_offers;
drop policy if exists "Public read active curated offers" on public.miapoyo_curated_offers;
drop policy if exists "Public read curated offers" on public.miapoyo_curated_offers;
drop policy if exists "Public read approved published offers" on public.miapoyo_curated_offers;
create policy "Public read approved published offers"
  on public.miapoyo_curated_offers for select
  to anon, authenticated
  using (
    availability = 'active'
    and moderation_status = 'approved'
    and coalesce(workflow_status, 'published') = 'published'
  );

alter table public.miapoyo_ats_connections
  add column if not exists employer_id uuid references public.miapoyo_employers(id) on delete set null,
  add column if not exists encrypted_api_key text;

alter table public.miapoyo_offer_metrics
  add column if not exists impressions integer not null default 0,
  add column if not exists saves integer not null default 0;

create table if not exists public.miapoyo_offer_daily_metrics (
  offer_id text not null,
  day date not null,
  impressions integer not null default 0,
  views integer not null default 0,
  saves integer not null default 0,
  apply_clicks integer not null default 0,
  primary key (offer_id, day)
);

create index if not exists idx_miapoyo_offer_daily_day
  on public.miapoyo_offer_daily_metrics (day desc);

create or replace function public.increment_miapoyo_offer_metric(
  p_offer_id text,
  p_field text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Santiago')::date;
begin
  insert into public.miapoyo_offer_metrics (offer_id, impressions, views, saves, apply_clicks)
  values (
    p_offer_id,
    case when p_field = 'impressions' then 1 else 0 end,
    case when p_field = 'views' then 1 else 0 end,
    case when p_field = 'saves' then 1 else 0 end,
    case when p_field = 'apply_clicks' then 1 else 0 end
  )
  on conflict (offer_id) do update
    set impressions = public.miapoyo_offer_metrics.impressions + case when p_field = 'impressions' then 1 else 0 end,
        views = public.miapoyo_offer_metrics.views + case when p_field = 'views' then 1 else 0 end,
        saves = public.miapoyo_offer_metrics.saves + case when p_field = 'saves' then 1 else 0 end,
        apply_clicks = public.miapoyo_offer_metrics.apply_clicks + case when p_field = 'apply_clicks' then 1 else 0 end,
        updated_at = now();

  insert into public.miapoyo_offer_daily_metrics (offer_id, day, impressions, views, saves, apply_clicks)
  values (
    p_offer_id,
    v_today,
    case when p_field = 'impressions' then 1 else 0 end,
    case when p_field = 'views' then 1 else 0 end,
    case when p_field = 'saves' then 1 else 0 end,
    case when p_field = 'apply_clicks' then 1 else 0 end
  )
  on conflict (offer_id, day) do update
    set impressions = public.miapoyo_offer_daily_metrics.impressions + case when p_field = 'impressions' then 1 else 0 end,
        views = public.miapoyo_offer_daily_metrics.views + case when p_field = 'views' then 1 else 0 end,
        saves = public.miapoyo_offer_daily_metrics.saves + case when p_field = 'saves' then 1 else 0 end,
        apply_clicks = public.miapoyo_offer_daily_metrics.apply_clicks + case when p_field = 'apply_clicks' then 1 else 0 end;
end;
$$;

revoke all on function public.increment_miapoyo_offer_metric(text, text) from public, anon, authenticated;
grant execute on function public.increment_miapoyo_offer_metric(text, text) to service_role;

-- 6. Búsqueda de talento con consentimiento
alter table public.miapoyo_talent_profiles
  add column if not exists modality text,
  add column if not exists comuna text,
  add column if not exists consent_version text,
  add column if not exists consent_granted_at timestamptz,
  add column if not exists consent_revoked_at timestamptz,
  add column if not exists consent_origin text;

create index if not exists idx_miapoyo_talent_profiles_active
  on public.miapoyo_talent_profiles (enabled, region_slug, updated_at desc)
  where enabled = true and consent_revoked_at is null;

create table if not exists public.miapoyo_talent_consent_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null, -- granted | revoked | deleted
  consent_version text not null,
  origin text not null default 'app_perfil',
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_talent_consent_user
  on public.miapoyo_talent_consent_log (user_id, created_at desc);

create table if not exists public.miapoyo_talent_contact_requests (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  offer_id text not null,
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  requested_by_email text not null,
  message text not null,
  status text not null default 'pending', -- pending | accepted | rejected | blocked
  shared_fields jsonb not null default '[]'::jsonb,
  shared_payload jsonb not null default '{}'::jsonb,
  share_expires_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_talent_req_candidate
  on public.miapoyo_talent_contact_requests (candidate_user_id, status, created_at desc);
create index if not exists idx_miapoyo_talent_req_employer
  on public.miapoyo_talent_contact_requests (employer_id, created_at desc);

create table if not exists public.miapoyo_talent_blocks (
  id uuid primary key default gen_random_uuid(),
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  unique (candidate_user_id, employer_id)
);

create table if not exists public.miapoyo_talent_profile_views (
  id uuid primary key default gen_random_uuid(),
  candidate_user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid not null references public.miapoyo_employers(id) on delete cascade,
  employer_name text not null,
  viewer_email text not null,
  viewed_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_talent_views_candidate
  on public.miapoyo_talent_profile_views (candidate_user_id, viewed_at desc);

-- 7. Borradores entrantes (WhatsApp / Correo), clics en portales y parámetros
create table if not exists public.miapoyo_inbound_drafts (
  id uuid primary key default gen_random_uuid(),
  channel text not null, -- whatsapp | email
  sender_hash text not null,
  sender_contact text not null,
  raw_text text not null,
  extracted_payload jsonb not null default '{}'::jsonb,
  status text not null default 'draft', -- draft | confirmed | rejected
  rejection_reason text,
  token_hash text,
  token_expires_at timestamptz,
  offer_id text,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_inbound_drafts_token
  on public.miapoyo_inbound_drafts (token_hash) where token_hash is not null;

create table if not exists public.miapoyo_portal_outbound_clicks (
  month_key text not null,
  portal text not null,
  clicks integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (month_key, portal)
);

create or replace function public.increment_miapoyo_portal_click(
  p_month text,
  p_portal text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.miapoyo_portal_outbound_clicks (month_key, portal, clicks)
  values (p_month, p_portal, 1)
  on conflict (month_key, portal) do update
    set clicks = public.miapoyo_portal_outbound_clicks.clicks + 1,
        updated_at = now();
end;
$$;

revoke all on function public.increment_miapoyo_portal_click(text, text) from public, anon, authenticated;
grant execute on function public.increment_miapoyo_portal_click(text, text) to service_role;

create table if not exists public.miapoyo_platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now()
);

-- 8. Registro de auditoría inmutable (solo agregar)
create table if not exists public.miapoyo_audit_logs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid references public.miapoyo_employers(id) on delete set null,
  actor_email text,
  actor_user_id uuid,
  action text not null,
  target_type text,
  target_id text,
  ip_prefix text,
  result text not null default 'ok',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_audit_employer_date
  on public.miapoyo_audit_logs (employer_id, created_at desc);
create index if not exists idx_miapoyo_audit_created
  on public.miapoyo_audit_logs (created_at desc);

create or replace function public.prevent_miapoyo_audit_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'El registro de auditoría es de solo agregar y no puede modificarse ni borrarse desde la aplicación.';
end;
$$;

drop trigger if exists trg_miapoyo_audit_immutable on public.miapoyo_audit_logs;
create trigger trg_miapoyo_audit_immutable
  before update or delete on public.miapoyo_audit_logs
  for each row execute function public.prevent_miapoyo_audit_mutation();

create or replace function public.prune_miapoyo_audit_logs(p_months integer default 24)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
begin
  alter table public.miapoyo_audit_logs disable trigger trg_miapoyo_audit_immutable;
  delete from public.miapoyo_audit_logs
   where created_at < now() - make_interval(months => greatest(p_months, 1));
  get diagnostics v_deleted = row_count;
  alter table public.miapoyo_audit_logs enable trigger trg_miapoyo_audit_immutable;
  return v_deleted;
end;
$$;

revoke all on function public.prune_miapoyo_audit_logs(integer) from public, anon, authenticated;
grant execute on function public.prune_miapoyo_audit_logs(integer) to service_role;

-- 9. RLS estricto en todas las tablas nuevas (cero acceso anon)
alter table public.miapoyo_employers enable row level security;
alter table public.miapoyo_employer_domains enable row level security;
alter table public.miapoyo_employer_members enable row level security;
alter table public.miapoyo_employer_invitations enable row level security;
alter table public.miapoyo_import_batches enable row level security;
alter table public.miapoyo_import_rows enable row level security;
alter table public.miapoyo_employer_column_mappings enable row level security;
alter table public.miapoyo_employer_feeds enable row level security;
alter table public.miapoyo_offer_daily_metrics enable row level security;
alter table public.miapoyo_talent_consent_log enable row level security;
alter table public.miapoyo_talent_contact_requests enable row level security;
alter table public.miapoyo_talent_blocks enable row level security;
alter table public.miapoyo_talent_profile_views enable row level security;
alter table public.miapoyo_inbound_drafts enable row level security;
alter table public.miapoyo_portal_outbound_clicks enable row level security;
alter table public.miapoyo_platform_settings enable row level security;
alter table public.miapoyo_audit_logs enable row level security;

revoke all on public.miapoyo_employers from public, anon, authenticated;
revoke all on public.miapoyo_employer_domains from public, anon, authenticated;
revoke all on public.miapoyo_employer_members from public, anon, authenticated;
revoke all on public.miapoyo_employer_invitations from public, anon, authenticated;
revoke all on public.miapoyo_import_batches from public, anon, authenticated;
revoke all on public.miapoyo_import_rows from public, anon, authenticated;
revoke all on public.miapoyo_employer_column_mappings from public, anon, authenticated;
revoke all on public.miapoyo_employer_feeds from public, anon, authenticated;
revoke all on public.miapoyo_offer_daily_metrics from public, anon, authenticated;
revoke all on public.miapoyo_talent_consent_log from public, anon, authenticated;
revoke all on public.miapoyo_talent_contact_requests from public, anon, authenticated;
revoke all on public.miapoyo_talent_blocks from public, anon, authenticated;
revoke all on public.miapoyo_talent_profile_views from public, anon, authenticated;
revoke all on public.miapoyo_inbound_drafts from public, anon, authenticated;
revoke all on public.miapoyo_portal_outbound_clicks from public, anon, authenticated;
revoke all on public.miapoyo_platform_settings from public, anon, authenticated;
revoke all on public.miapoyo_audit_logs from public, anon, authenticated;

-- Políticas por membresía de empresa y para el candidato autenticado (TO authenticated + (select auth.uid()))
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_active_employer_member(
  p_employer_id uuid,
  p_required_role text default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miapoyo_employer_members m
    where m.employer_id = p_employer_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and (p_required_role is null or m.role = p_required_role)
  );
$$;

revoke all on function private.is_active_employer_member(uuid, text) from public, anon;
grant execute on function private.is_active_employer_member(uuid, text) to authenticated, service_role;

grant select on public.miapoyo_employers to authenticated;
drop policy if exists "Members read own employers" on public.miapoyo_employers;
create policy "Members read own employers"
  on public.miapoyo_employers for select
  to authenticated
  using (private.is_active_employer_member(id));

grant select on public.miapoyo_employer_members to authenticated;
drop policy if exists "Members read own company roster" on public.miapoyo_employer_members;
create policy "Members read own company roster"
  on public.miapoyo_employer_members for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_active_employer_member(employer_id)
  );

grant select on public.miapoyo_import_batches to authenticated;
drop policy if exists "Members read own company import batches" on public.miapoyo_import_batches;
create policy "Members read own company import batches"
  on public.miapoyo_import_batches for select
  to authenticated
  using (private.is_active_employer_member(employer_id));

grant select on public.miapoyo_audit_logs to authenticated;
grant insert on public.miapoyo_audit_logs to authenticated;
drop policy if exists "Owners read own company audit logs" on public.miapoyo_audit_logs;
create policy "Owners read own company audit logs"
  on public.miapoyo_audit_logs for select
  to authenticated
  using (private.is_active_employer_member(employer_id, 'propietario'));
drop policy if exists "Authenticated append audit logs" on public.miapoyo_audit_logs;
create policy "Authenticated append audit logs"
  on public.miapoyo_audit_logs for insert
  to authenticated
  with check (actor_user_id = (select auth.uid()));

-- Candidato solo ve y gestiona su propio perfil, consentimientos, vistas, solicitudes y bloqueos
grant select, insert, update on public.miapoyo_talent_profiles to authenticated;
drop policy if exists "Candidate manages own talent profile" on public.miapoyo_talent_profiles;
create policy "Candidate manages own talent profile"
  on public.miapoyo_talent_profiles for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select on public.miapoyo_talent_consent_log to authenticated;
drop policy if exists "Candidate reads own consent log" on public.miapoyo_talent_consent_log;
create policy "Candidate reads own consent log"
  on public.miapoyo_talent_consent_log for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select, update on public.miapoyo_talent_contact_requests to authenticated;
drop policy if exists "Candidate reads and responds own contact requests" on public.miapoyo_talent_contact_requests;
create policy "Candidate reads and responds own contact requests"
  on public.miapoyo_talent_contact_requests for select
  to authenticated
  using (candidate_user_id = (select auth.uid()));
drop policy if exists "Candidate updates own contact requests" on public.miapoyo_talent_contact_requests;
create policy "Candidate updates own contact requests"
  on public.miapoyo_talent_contact_requests for update
  to authenticated
  using (candidate_user_id = (select auth.uid()))
  with check (candidate_user_id = (select auth.uid()));

grant select, insert, delete on public.miapoyo_talent_blocks to authenticated;
drop policy if exists "Candidate manages own company blocks" on public.miapoyo_talent_blocks;
create policy "Candidate manages own company blocks"
  on public.miapoyo_talent_blocks for all
  to authenticated
  using (candidate_user_id = (select auth.uid()))
  with check (candidate_user_id = (select auth.uid()));

grant select on public.miapoyo_talent_profile_views to authenticated;
drop policy if exists "Candidate reads own profile views" on public.miapoyo_talent_profile_views;
create policy "Candidate reads own profile views"
  on public.miapoyo_talent_profile_views for select
  to authenticated
  using (candidate_user_id = (select auth.uid()));

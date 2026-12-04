-- Prompt v4: ATS connections, employer magic-link sessions, direct applications,
-- company notes, offer metrics, double opt-in alerts, push subscriptions,
-- talent opt-in, and indexing hysteresis.

create table if not exists public.miapoyo_ats_connections (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  company_rut text not null,
  company_slug text not null,
  contact_name text not null,
  contact_role text not null,
  contact_email text not null,
  provider text not null, -- greenhouse | lever | ashby | workable | smartrecruiters | teamtailor | bamboohr | buk
  portal_slug_or_token text not null,
  authorization_version text not null default '2026-12-v1',
  authorization_text text not null,
  ip_prefix text not null,
  verification_token_hash text,
  verification_expires_at timestamptz,
  verified_at timestamptz,
  status text not null default 'pending_verification', -- pending_verification | active | revoked
  revoked_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_ats_connections_status
  on public.miapoyo_ats_connections (status, created_at desc);

create index if not exists idx_miapoyo_ats_connections_email
  on public.miapoyo_ats_connections (contact_email);

create table if not exists public.miapoyo_employer_sessions (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company_slug text,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_employer_sessions_hash
  on public.miapoyo_employer_sessions (token_hash);

create table if not exists public.miapoyo_direct_applications (
  id uuid primary key default gen_random_uuid(),
  offer_id text not null,
  company_slug text not null,
  company_name text not null,
  applicant_name text not null,
  applicant_email text not null,
  applicant_phone text,
  cover_message text,
  cv_payload jsonb not null default '{}'::jsonb,
  match_score integer,
  consent_text text not null,
  status text not null default 'recibida', -- recibida | en_revision | entrevista | descartada | contratada
  first_status_change_at timestamptz,
  retention_expires_at timestamptz not null default (now() + interval '180 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_direct_apps_offer
  on public.miapoyo_direct_applications (offer_id, created_at desc);

create index if not exists idx_miapoyo_direct_apps_company
  on public.miapoyo_direct_applications (company_slug, created_at desc);

create table if not exists public.miapoyo_company_notes (
  company_slug text primary key,
  company_name text not null,
  comment text not null,
  updated_by_email text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.miapoyo_offer_metrics (
  offer_id text primary key,
  views integer not null default 0,
  apply_clicks integer not null default 0,
  updated_at timestamptz not null default now()
);

create or replace function public.increment_miapoyo_offer_metric(
  p_offer_id text,
  p_field text
)
returns void
language plpgsql
security definer
as $$
begin
  insert into public.miapoyo_offer_metrics (offer_id, views, apply_clicks)
  values (
    p_offer_id,
    case when p_field = 'views' then 1 else 0 end,
    case when p_field = 'apply_clicks' then 1 else 0 end
  )
  on conflict (offer_id) do update
    set views = public.miapoyo_offer_metrics.views + case when p_field = 'views' then 1 else 0 end,
        apply_clicks = public.miapoyo_offer_metrics.apply_clicks + case when p_field = 'apply_clicks' then 1 else 0 end,
        updated_at = now();
end;
$$;

create table if not exists public.miapoyo_email_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text not null,
  channel text not null default 'correo', -- correo | push | whatsapp
  frequency text not null default 'diaria', -- inmediata | diaria | semanal
  criteria jsonb not null default '{}'::jsonb,
  min_match integer not null default 70,
  use_cv_match boolean not null default false,
  verify_token_hash text,
  unsubscribe_token_hash text not null unique,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_email_alerts_active
  on public.miapoyo_email_alerts (channel, frequency)
  where confirmed_at is not null and unsubscribed_at is null;

create table if not exists public.miapoyo_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.miapoyo_talent_profiles (
  user_id uuid primary key,
  enabled boolean not null default false,
  headline text,
  region_slug text,
  years_experience integer,
  skills jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.miapoyo_indexing_hysteresis (
  path text primary key,
  first_above_threshold_at timestamptz,
  last_above_threshold_at timestamptz,
  currently_indexed boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.miapoyo_ats_connections enable row level security;
alter table public.miapoyo_employer_sessions enable row level security;
alter table public.miapoyo_direct_applications enable row level security;
alter table public.miapoyo_company_notes enable row level security;
alter table public.miapoyo_offer_metrics enable row level security;
alter table public.miapoyo_email_alerts enable row level security;
alter table public.miapoyo_push_subscriptions enable row level security;
alter table public.miapoyo_talent_profiles enable row level security;
alter table public.miapoyo_indexing_hysteresis enable row level security;

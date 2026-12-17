-- Migración v12 · Empresas (verificación automática, embudo de eventos, Google Indexing logs, notificaciones)

alter table public.miapoyo_employers
  add column if not exists verification_reason text,
  add column if not exists verification_rule text,
  add column if not exists verified_mode text check (verified_mode in ('auto', 'manual')),
  add column if not exists verified_at timestamptz;

alter table public.miapoyo_employer_members
  add column if not exists instant_application_email boolean not null default true;

create table if not exists public.miapoyo_employer_events (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid references public.miapoyo_employers(id) on delete set null,
  event_name text not null,
  mode text,
  step text,
  source text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_employer_events_name_time
  on public.miapoyo_employer_events (event_name, created_at desc);

alter table public.miapoyo_employer_events enable row level security;

create table if not exists public.miapoyo_indexing_logs (
  id uuid primary key default gen_random_uuid(),
  offer_id text,
  url text not null,
  notification_type text not null check (notification_type in ('URL_UPDATED', 'URL_DELETED')),
  status text not null check (status in ('sent', 'skipped', 'error')),
  http_status int,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_indexing_logs_time
  on public.miapoyo_indexing_logs (created_at desc);

alter table public.miapoyo_indexing_logs enable row level security;

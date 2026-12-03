-- Migración de plataforma de empleos:
-- 1. Extiende miapoyo_curated_offers con verificación de empleador, Ley 21.561, Ley 21.015 y metadatos públicos.
-- 2. Agrega tabla miapoyo_offer_reports con RLS para reportes ciudadanos de avisos.

alter table public.miapoyo_curated_offers
  add column if not exists employer_rut text,
  add column if not exists employer_email_domain text,
  add column if not exists verified_employer boolean not null default false,
  add column if not exists weekly_hours int,
  add column if not exists inclusion_ley_21015 boolean not null default false,
  add column if not exists no_experience boolean not null default false,
  add column if not exists first_job boolean not null default false,
  add column if not exists language text not null default 'es',
  add column if not exists last_verified_at timestamptz,
  add column if not exists full_description_allowed boolean not null default true,
  add column if not exists employer_industry text,
  add column if not exists employer_size text,
  add column if not exists employer_website text;

create index if not exists miapoyo_curated_offers_company_idx
  on public.miapoyo_curated_offers (company, availability, date_posted desc);

create table if not exists public.miapoyo_offer_reports (
  id uuid primary key default gen_random_uuid(),
  offer_id text not null,
  reason text not null,
  details text,
  reporter_ip_hash text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists miapoyo_offer_reports_offer_idx
  on public.miapoyo_offer_reports (offer_id, created_at desc);

alter table public.miapoyo_offer_reports enable row level security;
revoke all on public.miapoyo_offer_reports from public, anon, authenticated;
grant insert on public.miapoyo_offer_reports to anon, authenticated;

drop policy if exists "insert offer report" on public.miapoyo_offer_reports;
create policy "insert offer report" on public.miapoyo_offer_reports
  for insert to anon, authenticated
  with check (true);

-- MiApoyo.cl · Logos de empresas: bucket de Storage, columnas de empleador, registro de logos y opt-out granular
-- Migración idempotente y reversible. No aplicar en producción automáticamente; entregar en PR.
-- Rollback manual (en orden inverso si se requiere revertir):
--   alter table public.miapoyo_source_optouts drop column if exists scope;
--   drop table if exists public.miapoyo_company_logos;
--   alter table public.miapoyo_employers
--     drop column if exists logo_updated_at,
--     drop column if exists logo_url_192,
--     drop column if exists logo_url;
--   drop policy if exists "Public read company logos" on storage.objects;
--   delete from storage.buckets where id = 'company-logos';

-- 1. Bucket público de Storage para logos normalizados en WebP (lectura pública, escritura solo service_role)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-logos', 'company-logos', true, 524288, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read company logos" on storage.objects;
create policy "Public read company logos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'company-logos');

-- 2. Columnas de logo propio en empresas verificadas (panel)
alter table public.miapoyo_employers
  add column if not exists logo_url text,
  add column if not exists logo_url_192 text,
  add column if not exists logo_updated_at timestamptz;

-- 3. Registro único de logos por company_slug (prioridad panel > automático > monograma, y exclusión)
create table if not exists public.miapoyo_company_logos (
  company_slug text primary key,
  company_name text not null,
  logo_url_96 text,
  logo_url_192 text,
  source text not null default 'monogram'
    check (source in ('panel', 'ats-api', 'ats-career-page', 'official-site', 'monogram')),
  domain text,
  excluded boolean not null default false,
  excluded_at timestamptz,
  fetched_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_company_logos_domain
  on public.miapoyo_company_logos (domain)
  where domain is not null;

create index if not exists idx_miapoyo_company_logos_excluded
  on public.miapoyo_company_logos (excluded)
  where excluded = true;

alter table public.miapoyo_company_logos enable row level security;

revoke all on public.miapoyo_company_logos from public, anon, authenticated;
grant select on public.miapoyo_company_logos to anon, authenticated;

drop policy if exists "Public read company logos registry" on public.miapoyo_company_logos;
create policy "Public read company logos registry"
  on public.miapoyo_company_logos for select
  to anon, authenticated
  using (true);

-- 4. Alcance de opt-out en /empresas/retirar: 'all' (avisos + logo) o 'logo' (solo logo, mantiene avisos)
alter table public.miapoyo_source_optouts
  add column if not exists scope text not null default 'all'
    check (scope in ('all', 'logo'));

-- Extiende el espacio privado de MiApoyo (/app) con:
-- 1. Perfil laboral y preferencias del Radar unificados en miapoyo_profiles.
-- 2. Seguimiento CRM de postulaciones y respaldo compacto de avisos (miapoyo_applications).
-- 3. Currículum estructurado sincronizado por cuenta (miapoyo_resumes).

alter table public.miapoyo_profiles
  drop constraint if exists miapoyo_profiles_details_check;

alter table public.miapoyo_profiles
  add constraint miapoyo_profiles_details_check check (
    jsonb_typeof(details) = 'object' and octet_length(details::text) <= 16000
  );

create or replace function public.update_miapoyo_workspace(changes jsonb)
returns table (details jsonb, updated_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if changes is null or jsonb_typeof(changes) <> 'object' or octet_length(changes::text) > 12000 then
    raise exception 'Invalid workspace payload' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(changes) as key_name
    where key_name not in (
      'name', 'phone', 'region', 'cargo', 'experience', 'education', 'modality',
      'radar', 'onboardingCompleted'
    )
  ) then
    raise exception 'Unsupported workspace field' using errcode = '22023';
  end if;

  return query
    insert into public.miapoyo_profiles as p (user_id, details)
    values (owner_id, changes)
    on conflict (user_id) do update
      set details = p.details || excluded.details, updated_at = now()
    returning p.details, p.updated_at;
end;
$$;

revoke all on function public.update_miapoyo_workspace(jsonb) from public, anon, authenticated;
grant execute on function public.update_miapoyo_workspace(jsonb) to authenticated;

create table if not exists public.miapoyo_applications (
  user_id uuid not null references auth.users(id) on delete cascade,
  offer_id text not null check (char_length(offer_id) between 3 and 150),
  status text not null check (status in ('guardada', 'postule', 'entrevista', 'oferta', 'descartada')),
  offer_snapshot jsonb not null default '{}' check (
    jsonb_typeof(offer_snapshot) = 'object' and octet_length(offer_snapshot::text) <= 12000
  ),
  notes text not null default '' check (char_length(notes) <= 1000),
  pitch text check (pitch is null or char_length(pitch) <= 1500),
  applied_at timestamptz,
  follow_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, offer_id)
);

create index if not exists miapoyo_applications_user_status
  on public.miapoyo_applications (user_id, status, updated_at desc);

alter table public.miapoyo_applications enable row level security;
revoke all on public.miapoyo_applications from public, anon, authenticated;
grant select, insert, update, delete on public.miapoyo_applications to authenticated;

create policy "read own applications" on public.miapoyo_applications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own applications" on public.miapoyo_applications
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own applications" on public.miapoyo_applications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "delete own applications" on public.miapoyo_applications
  for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.miapoyo_resumes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  resume_data jsonb not null check (
    jsonb_typeof(resume_data) = 'object' and octet_length(resume_data::text) <= 120000
  ),
  extracted_skills text[] not null default '{}' check (cardinality(extracted_skills) <= 40),
  extracted_years numeric(4,1) check (extracted_years is null or (extracted_years >= 0 and extracted_years <= 60)),
  updated_at timestamptz not null default now()
);

alter table public.miapoyo_resumes enable row level security;
revoke all on public.miapoyo_resumes from public, anon, authenticated;
grant select, insert, update, delete on public.miapoyo_resumes to authenticated;

create policy "read own resume" on public.miapoyo_resumes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own resume" on public.miapoyo_resumes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own resume" on public.miapoyo_resumes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "delete own resume" on public.miapoyo_resumes
  for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.touch_miapoyo_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.touch_miapoyo_updated_at() from public, anon, authenticated;

drop trigger if exists miapoyo_applications_touch on public.miapoyo_applications;
create trigger miapoyo_applications_touch before update on public.miapoyo_applications
  for each row execute function public.touch_miapoyo_updated_at();

drop trigger if exists miapoyo_resumes_touch on public.miapoyo_resumes;
create trigger miapoyo_resumes_touch before update on public.miapoyo_resumes
  for each row execute function public.touch_miapoyo_updated_at();

-- Extiende miapoyo_profiles para soportar los 4 niveles progresivos de perfil:
-- Contacto extendido (linkedinUrl), especialidad (headline, summary),
-- historial laboral estructurado (workHistory) y formación (educationHistory).

alter table public.miapoyo_profiles
  drop constraint if exists miapoyo_profiles_details_check;

alter table public.miapoyo_profiles
  add constraint miapoyo_profiles_details_check check (
    jsonb_typeof(details) = 'object' and octet_length(details::text) <= 32000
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
  if changes is null or jsonb_typeof(changes) <> 'object' or octet_length(changes::text) > 28000 then
    raise exception 'Invalid workspace payload' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(changes) as key_name
    where key_name not in (
      'name', 'phone', 'region', 'linkedinUrl',
      'cargo', 'headline', 'experience', 'education', 'modality',
      'summary', 'workHistory', 'educationHistory',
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

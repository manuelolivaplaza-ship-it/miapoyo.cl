create table public.miapoyo_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  details jsonb not null default '{}' check (
    jsonb_typeof(details) = 'object' and octet_length(details::text) <= 6000
  ),
  updated_at timestamptz not null default now()
);

alter table public.miapoyo_profiles enable row level security;
revoke all on public.miapoyo_profiles from public, anon, authenticated;
grant select on public.miapoyo_profiles to authenticated;

create policy "read own profile" on public.miapoyo_profiles
  for select to authenticated using (user_id = (select auth.uid()));

create function public.update_miapoyo_profile(changes jsonb)
returns table (details jsonb, updated_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if changes is null or jsonb_typeof(changes) <> 'object' or exists (
    select 1 from jsonb_each(changes) as field(key, value)
    where field.key not in ('name', 'phone', 'region', 'cargo', 'experience', 'education', 'modality')
      or jsonb_typeof(field.value) <> 'string'
      or char_length(field.value #>> '{}') not between 1 and 160
  ) then
    raise exception 'Invalid profile fields' using errcode = '22023';
  end if;
  return query
    insert into public.miapoyo_profiles as p (user_id, details)
    values (owner_id, changes)
    on conflict (user_id) do update
      set details = p.details || excluded.details, updated_at = now()
    returning p.details, p.updated_at;
end;
$$;

revoke all on function public.update_miapoyo_profile(jsonb) from public, anon, authenticated;
grant execute on function public.update_miapoyo_profile(jsonb) to authenticated;

create table public.miapoyo_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 90),
  messages jsonb not null check (
    jsonb_typeof(messages) = 'array' and jsonb_array_length(messages) between 2 and 200
    and octet_length(messages::text) <= 1250000
  ),
  mode text not null default 'chat' check (mode in ('chat', 'interview')),
  cargo text check (char_length(cargo) between 1 and 80),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((mode = 'interview') = (cargo is not null))
);

create index miapoyo_chats_owner_recent on public.miapoyo_chats (user_id, updated_at desc, id desc);
create index miapoyo_chats_expiry on public.miapoyo_chats (updated_at);
alter table public.miapoyo_chats enable row level security;
revoke all on public.miapoyo_chats from public, anon, authenticated;
grant select, delete on public.miapoyo_chats to authenticated;
grant insert (id, user_id, title, messages, mode, cargo) on public.miapoyo_chats to authenticated;
grant update (messages, mode, cargo) on public.miapoyo_chats to authenticated;

create policy "read own unexpired chats" on public.miapoyo_chats
  for select to authenticated using (user_id = (select auth.uid()) and updated_at > now() - interval '12 months');
create policy "insert own chats" on public.miapoyo_chats
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own unexpired chats" on public.miapoyo_chats
  for update to authenticated
  using (user_id = (select auth.uid()) and updated_at > now() - interval '12 months')
  with check (user_id = (select auth.uid()));
create policy "delete own chats" on public.miapoyo_chats
  for delete to authenticated using (user_id = (select auth.uid()));

create function public.touch_miapoyo_chat()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.revision := old.revision + 1;
  return new;
end;
$$;

revoke all on function public.touch_miapoyo_chat() from public, anon, authenticated;
create trigger miapoyo_chats_touch before update on public.miapoyo_chats
  for each row execute function public.touch_miapoyo_chat();

create function public.delete_my_miapoyo_account()
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  delete from auth.users where id = owner_id;
  return found;
end;
$$;

revoke all on function public.delete_my_miapoyo_account() from public, anon, authenticated;
grant execute on function public.delete_my_miapoyo_account() to authenticated;

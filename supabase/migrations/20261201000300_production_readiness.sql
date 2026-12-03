-- Migración de preparación para producción:
-- 1. Catálogo curado propio de MiApoyo (miapoyo_curated_offers).
-- 2. Bandeja persistente de notificaciones del Radar (miapoyo_notifications).
-- 3. Rate limiting atómico distribuido por token bucket (miapoyo_rate_limits).

create table if not exists public.miapoyo_curated_offers (
  id text primary key,
  title text not null,
  company text not null,
  cargo_slug text,
  ciuo_code text,
  region_slug text,
  comuna text,
  coverage text,
  modality text,
  schedule text,
  contract text,
  salary jsonb,
  min_years numeric,
  seniority text,
  skills text[] default '{}',
  required_skills text[],
  preferred_skills text[],
  availability text default 'active',
  description text not null,
  date_posted date not null,
  valid_through date,
  url text not null,
  terms_url text not null default 'https://miapoyo.cl/fuentes',
  source_name text not null default 'Empresas verificadas MiApoyo',
  aggregates boolean default false,
  created_at timestamptz default now()
);

create index if not exists miapoyo_curated_offers_active_idx
  on public.miapoyo_curated_offers (availability, date_posted desc);

alter table public.miapoyo_curated_offers enable row level security;
revoke all on public.miapoyo_curated_offers from public, anon, authenticated;
grant select on public.miapoyo_curated_offers to anon, authenticated;

drop policy if exists "read active curated offers" on public.miapoyo_curated_offers;
create policy "read active curated offers" on public.miapoyo_curated_offers
  for select to anon, authenticated
  using (availability = 'active');

create table if not exists public.miapoyo_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  offer_id text not null,
  title text not null,
  company text not null,
  score int not null,
  url text not null,
  read boolean not null default false,
  found_at timestamptz not null default now(),
  unique(user_id, offer_id)
);

create index if not exists miapoyo_notifications_user_recent_idx
  on public.miapoyo_notifications (user_id, found_at desc);

alter table public.miapoyo_notifications enable row level security;
revoke all on public.miapoyo_notifications from public, anon, authenticated;
grant select, update, delete on public.miapoyo_notifications to authenticated;

drop policy if exists "read own notifications" on public.miapoyo_notifications;
create policy "read own notifications" on public.miapoyo_notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "update own notifications" on public.miapoyo_notifications;
create policy "update own notifications" on public.miapoyo_notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "delete own notifications" on public.miapoyo_notifications;
create policy "delete own notifications" on public.miapoyo_notifications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.miapoyo_rate_limits (
  bucket_key text primary key,
  tokens numeric not null,
  updated_at timestamptz not null default now()
);

alter table public.miapoyo_rate_limits enable row level security;
revoke all on public.miapoyo_rate_limits from public, anon, authenticated;

create or replace function public.consume_miapoyo_rate_limit(
  p_key text,
  p_capacity int,
  p_window_ms bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_tokens numeric;
  v_updated timestamptz;
  v_elapsed_ms numeric;
  v_refill_per_ms numeric;
  v_next_tokens numeric;
  v_retry int;
begin
  if p_key is null or char_length(p_key) = 0 or p_capacity <= 0 or p_window_ms <= 0 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;

  insert into public.miapoyo_rate_limits (bucket_key, tokens, updated_at)
  values (p_key, p_capacity::numeric, v_now)
  on conflict (bucket_key) do nothing;

  select tokens, updated_at
  into v_tokens, v_updated
  from public.miapoyo_rate_limits
  where bucket_key = p_key
  for update;

  v_elapsed_ms := greatest(0, extract(epoch from (v_now - v_updated)) * 1000);
  v_refill_per_ms := p_capacity::numeric / p_window_ms::numeric;
  v_next_tokens := least(p_capacity::numeric, v_tokens + (v_elapsed_ms * v_refill_per_ms));

  if v_next_tokens >= 1 then
    update public.miapoyo_rate_limits
    set tokens = v_next_tokens - 1, updated_at = v_now
    where bucket_key = p_key;
    return jsonb_build_object('ok', true, 'retry_after_seconds', 0);
  end if;

  update public.miapoyo_rate_limits
  set tokens = v_next_tokens, updated_at = v_now
  where bucket_key = p_key;

  v_retry := greatest(1, ceil((1 - v_next_tokens) / v_refill_per_ms / 1000)::int);
  return jsonb_build_object('ok', false, 'retry_after_seconds', v_retry);
end;
$$;

revoke all on function public.consume_miapoyo_rate_limit(text, int, bigint) from public, anon, authenticated;
grant execute on function public.consume_miapoyo_rate_limit(text, int, bigint) to service_role;

-- Prompt v2: Atomic AI daily budgets, usage logs, and employer moderation/verification

create table if not exists public.miapoyo_ai_daily_budgets (
  budget_day date not null,
  scope text not null, -- 'guest' | 'users_global' | 'user:<uuid>'
  limit_usd numeric(12, 6) not null,
  reserved_usd numeric(12, 6) not null default 0,
  spent_usd numeric(12, 6) not null default 0,
  requests_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (budget_day, scope)
);

create table if not exists public.miapoyo_ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  budget_day date not null,
  scope text not null,
  actor_type text not null, -- 'guest' | 'user'
  actor_id text not null,
  route text not null,
  provider text not null,
  model text not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  reasoning_tokens integer not null default 0,
  tool_rounds integer not null default 0,
  estimated_usd numeric(12, 6) not null default 0,
  actual_usd numeric(12, 6) not null default 0,
  source text not null default 'usage', -- 'usage' | 'allowance' | 'estimate' | 'settled'
  status text not null default 'reserved', -- 'reserved' | 'settled' | 'released'
  created_at timestamptz not null default now()
);

create index if not exists idx_miapoyo_ai_usage_logs_day_scope
  on public.miapoyo_ai_usage_logs (budget_day desc, scope, route);

create index if not exists idx_miapoyo_ai_usage_logs_created
  on public.miapoyo_ai_usage_logs (created_at desc);

alter table public.miapoyo_ai_daily_budgets enable row level security;
alter table public.miapoyo_ai_usage_logs enable row level security;

create or replace function public.reserve_miapoyo_ai_budget(
  p_budget_day date,
  p_scope text,
  p_limit_usd numeric,
  p_estimate_usd numeric,
  p_actor_type text,
  p_actor_id text,
  p_route text,
  p_provider text,
  p_model text
)
returns table (
  allowed boolean,
  log_id uuid,
  remaining_usd numeric,
  spent_usd numeric,
  reserved_usd numeric,
  limit_usd numeric
)
language plpgsql
security definer
as $$
declare
  v_row public.miapoyo_ai_daily_budgets%rowtype;
  v_log_id uuid;
  v_used numeric(12, 6);
begin
  insert into public.miapoyo_ai_daily_budgets (budget_day, scope, limit_usd, reserved_usd, spent_usd, requests_count)
  values (p_budget_day, p_scope, p_limit_usd, 0, 0, 0)
  on conflict (budget_day, scope) do update
    set limit_usd = excluded.limit_usd;

  select *
    into v_row
    from public.miapoyo_ai_daily_budgets
   where budget_day = p_budget_day and scope = p_scope
   for update;

  v_used := coalesce(v_row.spent_usd, 0) + coalesce(v_row.reserved_usd, 0);

  if p_limit_usd <= 0 or (v_used + greatest(p_estimate_usd, 0)) > p_limit_usd then
    return query select
      false,
      null::uuid,
      greatest(p_limit_usd - v_used, 0)::numeric,
      v_row.spent_usd,
      v_row.reserved_usd,
      v_row.limit_usd;
    return;
  end if;

  update public.miapoyo_ai_daily_budgets
     set reserved_usd = reserved_usd + greatest(p_estimate_usd, 0),
         requests_count = requests_count + 1,
         updated_at = now()
   where budget_day = p_budget_day and scope = p_scope
   returning * into v_row;

  insert into public.miapoyo_ai_usage_logs (
    budget_day, scope, actor_type, actor_id, route, provider, model, estimated_usd, status
  ) values (
    p_budget_day, p_scope, p_actor_type, p_actor_id, p_route, p_provider, p_model, greatest(p_estimate_usd, 0), 'reserved'
  ) returning id into v_log_id;

  return query select
    true,
    v_log_id,
    greatest(v_row.limit_usd - (v_row.spent_usd + v_row.reserved_usd), 0)::numeric,
    v_row.spent_usd,
    v_row.reserved_usd,
    v_row.limit_usd;
end;
$$;

create or replace function public.settle_miapoyo_ai_budget(
  p_log_id uuid,
  p_actual_usd numeric,
  p_prompt_tokens integer default 0,
  p_completion_tokens integer default 0,
  p_reasoning_tokens integer default 0,
  p_tool_rounds integer default 0,
  p_source text default 'usage'
)
returns void
language plpgsql
security definer
as $$
declare
  v_log public.miapoyo_ai_usage_logs%rowtype;
begin
  select * into v_log
    from public.miapoyo_ai_usage_logs
   where id = p_log_id
   for update;

  if not found or v_log.status <> 'reserved' then
    return;
  end if;

  update public.miapoyo_ai_daily_budgets
     set reserved_usd = greatest(reserved_usd - v_log.estimated_usd, 0),
         spent_usd = spent_usd + greatest(p_actual_usd, 0),
         updated_at = now()
   where budget_day = v_log.budget_day and scope = v_log.scope;

  update public.miapoyo_ai_usage_logs
     set actual_usd = greatest(p_actual_usd, 0),
         prompt_tokens = greatest(p_prompt_tokens, 0),
         completion_tokens = greatest(p_completion_tokens, 0),
         reasoning_tokens = greatest(p_reasoning_tokens, 0),
         tool_rounds = greatest(p_tool_rounds, 0),
         source = coalesce(p_source, 'usage'),
         status = case when p_actual_usd <= 0 then 'released' else 'settled' end
   where id = p_log_id;
end;
$$;

-- Employer verification & moderation columns on curated offers
alter table public.miapoyo_curated_offers
  add column if not exists verification_token_hash text,
  add column if not exists verification_expires_at timestamptz,
  add column if not exists verified_at timestamptz,
  add column if not exists moderation_status text not null default 'pending_verification',
  add column if not exists moderation_reason text,
  add column if not exists moderated_by text,
  add column if not exists moderated_at timestamptz,
  add column if not exists corporate_domain_match boolean not null default false,
  add column if not exists rut_valid boolean not null default false;

create index if not exists idx_miapoyo_curated_offers_moderation_status
  on public.miapoyo_curated_offers (moderation_status, created_at desc);

create index if not exists idx_miapoyo_curated_offers_verification_token
  on public.miapoyo_curated_offers (verification_token_hash)
  where verification_token_hash is not null;

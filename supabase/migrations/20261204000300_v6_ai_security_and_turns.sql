-- Prompt v6: AI security, cost_source tracking, and atomic guest conversation turn caps

alter table public.miapoyo_ai_usage_logs
  add column if not exists cost_source text not null default 'usage'
  check (cost_source in ('usage', 'estimate', 'allowance'));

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
set search_path = ''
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

revoke all on function public.reserve_miapoyo_ai_budget(date, text, numeric, numeric, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.reserve_miapoyo_ai_budget(date, text, numeric, numeric, text, text, text, text, text) to service_role;

drop function if exists public.settle_miapoyo_ai_budget(uuid, numeric, integer, integer, integer, integer, text);

create or replace function public.settle_miapoyo_ai_budget(
  p_log_id uuid,
  p_actual_usd numeric,
  p_prompt_tokens integer default 0,
  p_completion_tokens integer default 0,
  p_reasoning_tokens integer default 0,
  p_tool_rounds integer default 0,
  p_source text default 'usage',
  p_cost_source text default 'usage'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_log public.miapoyo_ai_usage_logs%rowtype;
  v_cost_source text;
begin
  select * into v_log
    from public.miapoyo_ai_usage_logs
   where id = p_log_id
   for update;

  if not found or v_log.status <> 'reserved' then
    return;
  end if;

  v_cost_source := case
    when coalesce(p_cost_source, p_source, 'usage') in ('usage', 'estimate', 'allowance')
      then coalesce(p_cost_source, p_source, 'usage')
    else 'estimate'
  end;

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
         cost_source = v_cost_source,
         status = case when p_actual_usd <= 0 then 'released' else 'settled' end
   where id = p_log_id;
end;
$$;

revoke all on function public.settle_miapoyo_ai_budget(uuid, numeric, integer, integer, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.settle_miapoyo_ai_budget(uuid, numeric, integer, integer, integer, integer, text, text) to service_role;

create table if not exists public.miapoyo_ai_guest_conversations (
  guest_id text not null,
  conversation_id text not null,
  budget_day date not null,
  turns_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (guest_id, conversation_id)
);

create index if not exists idx_miapoyo_ai_guest_conversations_day
  on public.miapoyo_ai_guest_conversations (guest_id, budget_day);

alter table public.miapoyo_ai_guest_conversations enable row level security;

create or replace function public.consume_miapoyo_guest_turn(
  p_guest_id text,
  p_conversation_id text,
  p_budget_day date,
  p_max_turns integer,
  p_max_conversations integer
)
returns table (
  allowed boolean,
  reason text,
  turns_used integer,
  conversations_today integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.miapoyo_ai_guest_conversations%rowtype;
  v_conversations_today integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_guest_id || ':' || p_budget_day::text));

  select count(*)::integer
    into v_conversations_today
    from public.miapoyo_ai_guest_conversations
   where guest_id = p_guest_id
     and budget_day = p_budget_day;

  select *
    into v_row
    from public.miapoyo_ai_guest_conversations
   where guest_id = p_guest_id
     and conversation_id = p_conversation_id
   for update;

  if not found then
    if v_conversations_today >= p_max_conversations then
      return query select false, 'max_conversations'::text, 0, v_conversations_today;
      return;
    end if;

    insert into public.miapoyo_ai_guest_conversations (
      guest_id, conversation_id, budget_day, turns_count
    ) values (
      p_guest_id, p_conversation_id, p_budget_day, 1
    );

    return query select true, 'ok'::text, 1, v_conversations_today + 1;
    return;
  end if;

  if v_row.turns_count >= p_max_turns then
    return query select false, 'max_turns'::text, v_row.turns_count, v_conversations_today;
    return;
  end if;

  update public.miapoyo_ai_guest_conversations
     set turns_count = turns_count + 1,
         updated_at = now()
   where guest_id = p_guest_id
     and conversation_id = p_conversation_id
   returning * into v_row;

  return query select true, 'ok'::text, v_row.turns_count, v_conversations_today;
end;
$$;

revoke all on function public.consume_miapoyo_guest_turn(text, text, date, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_miapoyo_guest_turn(text, text, date, integer, integer) to service_role;

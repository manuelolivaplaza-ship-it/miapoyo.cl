import "server-only"
import {
  AI_UNAVAILABLE_MESSAGE,
  computeCostUsd,
  getAiConfig,
  hasValidAiPricing,
  isProductionRuntime,
  santiagoDay,
} from "./config"
import { hasGuestSigningSecret } from "./guest-identity"

export interface ReserveAiBudgetInput {
  actorType: "guest" | "user" | "company"
  actorId: string
  route: string
  estimatedUsd?: number
}

export type ReserveAiBudgetResult =
  | {
      ok: true
      logIds: string[]
      bypass?: boolean
    }
  | {
      ok: false
      status: 429 | 503
      error: "guest_budget_exhausted" | "user_budget_exhausted" | "company_budget_exhausted" | "global_budget_exhausted" | "ai_budget_unavailable"
      message: string
    }

interface RpcReserveRow {
  allowed: boolean
  log_id: string | null
  remaining_usd: number | string
  spent_usd: number | string
  reserved_usd: number | string
  limit_usd: number | string
}

function supabaseServiceCredentials(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "")
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return { url, key }
}

let devReadinessWarned = false

export function isGuestAiAvailable(): boolean {
  const cfg = getAiConfig()
  if (!cfg.configured) return false
  const hasPricing = hasValidAiPricing(cfg)
  const hasSecret = hasGuestSigningSecret()
  const hasSupabase = Boolean(supabaseServiceCredentials())
  if (isProductionRuntime()) {
    return hasPricing && hasSecret && hasSupabase
  }
  if (!devReadinessWarned && (!hasPricing || !hasSecret || !hasSupabase)) {
    devReadinessWarned = true
    console.warn("[ai-budget] Configuración incompleta en desarrollo (precios, secreto o Supabase service role); permitiendo paso solo fuera de producción.")
  }
  return true
}

export type GuestAiReadyResult =
  | { ok: true }
  | { ok: false; status: 503; error: "ai_unavailable"; message: string }

export function requireGuestAiReady(): GuestAiReadyResult {
  if (!isGuestAiAvailable()) {
    return {
      ok: false,
      status: 503,
      error: "ai_unavailable",
      message: AI_UNAVAILABLE_MESSAGE,
    }
  }
  return { ok: true }
}

async function callReserveRpc(
  creds: { url: string; key: string },
  params: {
    budgetDay: string
    scope: string
    limitUsd: number
    estimateUsd: number
    actorType: "guest" | "user" | "company"
    actorId: string
    route: string
    provider: string
    model: string
  },
): Promise<RpcReserveRow | null> {
  const res = await fetch(`${creds.url}/rest/v1/rpc/reserve_miapoyo_ai_budget`, {
    method: "POST",
    headers: {
      apikey: creds.key,
      Authorization: `Bearer ${creds.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_budget_day: params.budgetDay,
      p_scope: params.scope,
      p_limit_usd: params.limitUsd,
      p_estimate_usd: params.estimateUsd,
      p_actor_type: params.actorType,
      p_actor_id: params.actorId,
      p_route: params.route,
      p_provider: params.provider,
      p_model: params.model,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) return null
  const data = (await res.json()) as RpcReserveRow[] | RpcReserveRow | null
  if (Array.isArray(data)) return data[0] ?? null
  return data
}

async function callSettleRpc(
  creds: { url: string; key: string },
  params: {
    logId: string
    actualUsd: number
    promptTokens: number
    completionTokens: number
    reasoningTokens: number
    toolRounds: number
    source: string
  },
): Promise<void> {
  await fetch(`${creds.url}/rest/v1/rpc/settle_miapoyo_ai_budget`, {
    method: "POST",
    headers: {
      apikey: creds.key,
      Authorization: `Bearer ${creds.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_log_id: params.logId,
      p_actual_usd: params.actualUsd,
      p_prompt_tokens: params.promptTokens,
      p_completion_tokens: params.completionTokens,
      p_reasoning_tokens: params.reasoningTokens,
      p_tool_rounds: params.toolRounds,
      p_source: params.source,
      p_cost_source: params.source,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })
}

export async function reserveAiBudget({
  actorType,
  actorId,
  route,
  estimatedUsd = 0.005,
}: ReserveAiBudgetInput): Promise<ReserveAiBudgetResult> {
  const creds = supabaseServiceCredentials()
  const isProd = isProductionRuntime()

  if (!creds) {
    if (isProd) {
      return {
        ok: false,
        status: 503,
        error: "ai_budget_unavailable",
        message: AI_UNAVAILABLE_MESSAGE,
      }
    }
    console.warn("[ai-budget] Supabase service role no configurado en desarrollo; omitiendo reserva de presupuesto.")
    return { ok: true, logIds: [], bypass: true }
  }

  const cfg = getAiConfig()
  const budgetDay = santiagoDay()
  const safeEstimate = Math.max(0, Number(estimatedUsd.toFixed(6)))

  try {
    if (actorType === "guest") {
      const guestRow = await callReserveRpc(creds, {
        budgetDay,
        scope: "guest",
        limitUsd: cfg.budgets.guestDailyUsd,
        estimateUsd: safeEstimate,
        actorType,
        actorId,
        route,
        provider: cfg.provider,
        model: cfg.model || "unknown",
      })
      if (!guestRow) {
        if (!isProd) {
          console.warn("[ai-budget] RPC reserve_miapoyo_ai_budget falló en desarrollo; permitiendo paso.")
          return { ok: true, logIds: [], bypass: true }
        }
        return { ok: false, status: 503, error: "ai_budget_unavailable", message: AI_UNAVAILABLE_MESSAGE }
      }
      if (!guestRow.allowed || !guestRow.log_id) {
        return {
          ok: false,
          status: 429,
          error: "guest_budget_exhausted",
          message: "Se agotó el cupo diario de invitados. Crea tu cuenta gratis o vuelve mañana.",
        }
      }
      return { ok: true, logIds: [guestRow.log_id] }
    }

    if (actorType === "company") {
      const companyRow = await callReserveRpc(creds, {
        budgetDay,
        scope: `company:${actorId}`,
        limitUsd: cfg.budgets.companyDailyUsd,
        estimateUsd: safeEstimate,
        actorType,
        actorId,
        route,
        provider: cfg.provider,
        model: cfg.model || "unknown",
      })
      if (!companyRow) {
        if (!isProd) {
          console.warn("[ai-budget] RPC reserve_miapoyo_ai_budget company falló en desarrollo; permitiendo paso.")
          return { ok: true, logIds: [], bypass: true }
        }
        return { ok: false, status: 503, error: "ai_budget_unavailable", message: AI_UNAVAILABLE_MESSAGE }
      }
      if (!companyRow.allowed || !companyRow.log_id) {
        return {
          ok: false,
          status: 429,
          error: "company_budget_exhausted",
          message: "Alcanzaste el tope diario de ayuda con IA para tu empresa. Puedes completar el formulario manualmente y volverá a estar disponible mañana.",
        }
      }
      return { ok: true, logIds: [companyRow.log_id] }
    }

    // Usuario autenticado: verifica cupo individual y cupo global de usuarios.
    const userRow = await callReserveRpc(creds, {
      budgetDay,
      scope: `user:${actorId}`,
      limitUsd: cfg.budgets.userDailyUsd,
      estimateUsd: safeEstimate,
      actorType,
      actorId,
      route,
      provider: cfg.provider,
      model: cfg.model || "unknown",
    })
    if (!userRow) {
      if (!isProd) {
        console.warn("[ai-budget] RPC reserve_miapoyo_ai_budget falló en desarrollo; permitiendo paso.")
        return { ok: true, logIds: [], bypass: true }
      }
      return { ok: false, status: 503, error: "ai_budget_unavailable", message: AI_UNAVAILABLE_MESSAGE }
    }
    if (!userRow.allowed || !userRow.log_id) {
      return {
        ok: false,
        status: 429,
        error: "user_budget_exhausted",
        message: "Alcanzaste tu cupo diario de asistencia con IA. Vuelve mañana para continuar.",
      }
    }

    const globalRow = await callReserveRpc(creds, {
      budgetDay,
      scope: "users_global",
      limitUsd: cfg.budgets.usersGlobalDailyUsd,
      estimateUsd: safeEstimate,
      actorType,
      actorId,
      route,
      provider: cfg.provider,
      model: cfg.model || "unknown",
    })

    if (!globalRow) {
      await settleAiBudget([userRow.log_id])
      if (!isProd) {
        console.warn("[ai-budget] RPC reserve_miapoyo_ai_budget global falló en desarrollo; permitiendo paso.")
        return { ok: true, logIds: [], bypass: true }
      }
      return { ok: false, status: 503, error: "ai_budget_unavailable", message: AI_UNAVAILABLE_MESSAGE }
    }

    if (!globalRow.allowed || !globalRow.log_id) {
      await settleAiBudget([userRow.log_id])
      return {
        ok: false,
        status: 429,
        error: "global_budget_exhausted",
        message: "El servicio alcanzó su cupo diario. Vuelve mañana para continuar.",
      }
    }

    return { ok: true, logIds: [userRow.log_id, globalRow.log_id] }
  } catch (err) {
    if (!isProd) {
      console.warn("[ai-budget] Error reservando presupuesto en desarrollo; permitiendo paso.", err)
      return { ok: true, logIds: [], bypass: true }
    }
    return { ok: false, status: 503, error: "ai_budget_unavailable", message: AI_UNAVAILABLE_MESSAGE }
  }
}

export interface SettleAiBudgetUsage {
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  inputChars?: number
  outputChars?: number
  allowanceUsd?: number | null
  toolRounds?: number
  estimatedUsdFallback?: number
}

export async function settleAiBudget(logIds: string[], usage?: SettleAiBudgetUsage): Promise<void> {
  if (!logIds.length) return
  const creds = supabaseServiceCredentials()
  if (!creds) return

  const promptTokens = Math.max(0, Math.floor(usage?.promptTokens ?? 0))
  const completionTokens = Math.max(0, Math.floor(usage?.completionTokens ?? 0))
  const reasoningTokens = Math.max(0, Math.floor(usage?.reasoningTokens ?? 0))
  const inputChars = Math.max(0, Math.floor(usage?.inputChars ?? 0))
  const outputChars = Math.max(0, Math.floor(usage?.outputChars ?? 0))
  const toolRounds = Math.max(0, Math.floor(usage?.toolRounds ?? 0))

  let actualUsd = 0
  let source: "usage" | "estimate" | "allowance" = "estimate"

  if (usage) {
    const computed = computeCostUsd({
      promptTokens,
      completionTokens,
      reasoningTokens,
      inputChars,
      outputChars,
      allowanceUsd: usage.allowanceUsd,
    })
    actualUsd = computed.costUsd
    source = computed.source
    if (!isProductionRuntime() && actualUsd <= 0 && typeof usage.estimatedUsdFallback === "number" && usage.estimatedUsdFallback > 0) {
      actualUsd = Number(usage.estimatedUsdFallback.toFixed(6))
      source = "estimate"
    }
  }

  await Promise.allSettled(
    logIds.map((logId) =>
      callSettleRpc(creds, {
        logId,
        actualUsd,
        promptTokens,
        completionTokens,
        reasoningTokens,
        toolRounds,
        source,
      }),
    ),
  )
}

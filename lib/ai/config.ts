import "server-only"
import iaConfig from "@/data/config/ia.json"
import iaEmpleadoresConfig from "@/data/config/ia-empleadores.json"

export const ia = iaConfig
export const iaEmpleadores = iaEmpleadoresConfig

export type ReasoningEffort = "low" | "medium" | "max"

const DEFAULT_BASE_URL = "https://opencode.ai/zen/go/v1"

function readNumberEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim()
  if (!raw) return fallback
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

export interface AiRuntimeConfig {
  provider: string
  baseUrl: string
  model: string
  apiKey: string
  configured: boolean
  pricing: {
    inputPerMtokUsd: number
    outputPerMtokUsd: number
    peakMultiplier: number
    peakWindowsUtc: string
  }
  budgets: {
    guestDailyUsd: number
    userDailyUsd: number
    usersGlobalDailyUsd: number
    companyDailyUsd: number
  }
}

export function getAiConfig(): AiRuntimeConfig {
  const provider = process.env.AI_PROVIDER?.trim() || "opencode"
  const baseUrl = (process.env.AI_BASE_URL?.trim() || process.env.OPENCODE_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
    /\/+$/,
    "",
  )
  const model = process.env.AI_MODEL?.trim() || process.env.OPENCODE_MODEL?.trim() || ""
  const apiKey = process.env.AI_API_KEY?.trim() || process.env.OPENCODE_API_KEY?.trim() || ""

  return {
    provider,
    baseUrl,
    model,
    apiKey,
    configured: Boolean(apiKey && model),
    pricing: {
      inputPerMtokUsd: readNumberEnv("AI_PRICE_INPUT_PER_MTOK_USD", 0),
      outputPerMtokUsd: readNumberEnv("AI_PRICE_OUTPUT_PER_MTOK_USD", 0),
      peakMultiplier: Math.max(1, readNumberEnv("AI_PRICE_PEAK_MULTIPLIER", 1)),
      peakWindowsUtc: process.env.AI_PEAK_WINDOWS_UTC?.trim() || "",
    },
    budgets: {
      guestDailyUsd: readNumberEnv("AI_GUEST_DAILY_BUDGET_USD", 0.5),
      userDailyUsd: readNumberEnv("AI_USER_DAILY_BUDGET_USD", 0.5),
      usersGlobalDailyUsd: readNumberEnv("AI_USERS_GLOBAL_DAILY_BUDGET_USD", 5.0),
      companyDailyUsd: readNumberEnv("AI_COMPANY_DAILY_BUDGET_USD", iaEmpleadoresConfig.dailyBudgetUsdPerCompany ?? 0.5),
    },
  }
}

export const aiModel = () => getAiConfig().model

export const aiBaseUrl = () => getAiConfig().baseUrl

export const aiApiKey = () => getAiConfig().apiKey

export const aiConfigured = () => getAiConfig().configured

export function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.VERCEL_ENV === "preview"
  )
}

export function hasValidAiPricing(cfg: AiRuntimeConfig = getAiConfig()): boolean {
  return (
    Number.isFinite(cfg.pricing.inputPerMtokUsd) &&
    cfg.pricing.inputPerMtokUsd > 0 &&
    Number.isFinite(cfg.pricing.outputPerMtokUsd) &&
    cfg.pricing.outputPerMtokUsd > 0
  )
}

export function estimateTokensFromChars(chars: number): number {
  return Math.max(1, Math.ceil(Math.max(0, chars) / 3))
}

export const AI_UNAVAILABLE_MESSAGE = "El servicio de asistencia no está disponible en este momento"

export const turnstileEnabled = () =>
  Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY)

function parseUtcMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return hours * 60 + minutes
}

export function isPeakWindowUtc(now: Date = new Date(), windowsCsv = getAiConfig().pricing.peakWindowsUtc): boolean {
  if (!windowsCsv) return false
  const currentMinutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  const ranges = windowsCsv.split(",").map((part) => part.trim()).filter(Boolean)

  for (const range of ranges) {
    const [startRaw, endRaw] = range.split("-")
    if (!startRaw || !endRaw) continue
    const start = parseUtcMinutes(startRaw)
    const end = parseUtcMinutes(endRaw)
    if (start === null || end === null) continue
    if (start <= end) {
      if (currentMinutes >= start && currentMinutes < end) return true
    } else if (currentMinutes >= start || currentMinutes < end) {
      return true
    }
  }
  return false
}

export interface ComputeCostInput {
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  inputChars?: number
  outputChars?: number
  allowanceUsd?: number | null
  now?: Date
}

export function computeCostUsd({
  promptTokens = 0,
  completionTokens = 0,
  reasoningTokens = 0,
  inputChars = 0,
  outputChars = 0,
  allowanceUsd,
  now = new Date(),
}: ComputeCostInput): { costUsd: number; source: "allowance" | "usage" | "estimate" } {
  if (typeof allowanceUsd === "number" && Number.isFinite(allowanceUsd) && allowanceUsd >= 0) {
    return { costUsd: Number(allowanceUsd.toFixed(6)), source: "allowance" }
  }

  const cfg = getAiConfig()
  const { pricing } = cfg
  const safePrompt = Math.max(0, promptTokens)
  const safeCompletion = Math.max(0, completionTokens)
  const safeReasoning = Math.max(0, reasoningTokens)
  const billableOutputTokens = safeCompletion + safeReasoning
  const hasRealUsage = safePrompt > 0 || billableOutputTokens > 0

  const effectivePromptTokens = hasRealUsage ? safePrompt : estimateTokensFromChars(inputChars)
  const effectiveOutputTokens = hasRealUsage ? billableOutputTokens : estimateTokensFromChars(outputChars)

  const baseCost =
    (effectivePromptTokens / 1_000_000) * pricing.inputPerMtokUsd +
    (effectiveOutputTokens / 1_000_000) * pricing.outputPerMtokUsd

  const multiplier = isPeakWindowUtc(now, pricing.peakWindowsUtc) ? pricing.peakMultiplier : 1
  const rawCost = Number((baseCost * multiplier).toFixed(6))
  const hasPricing = pricing.inputPerMtokUsd > 0 || pricing.outputPerMtokUsd > 0
  const costUsd = hasPricing && rawCost <= 0 ? 0.000001 : rawCost
  const source = hasRealUsage && hasPricing ? "usage" : "estimate"
  return { costUsd, source }
}

export function santiagoDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

import "server-only"
import { ia, iaEmpleadores } from "./config"

// Control de tasa por cubeta de fichas:
// - En producción con SUPABASE_SERVICE_ROLE_KEY usa la función atómica
//   public.consume_miapoyo_rate_limit en Postgres (compartida entre instancias serverless).
// - En producción falla cerrado (503) si Supabase no está configurado o falla.
// - En entorno no productivo usa la cubeta en memoria como respaldo.

export type LimitKind =
  | "analysis"
  | "guestAnalysis"
  | "message"
  | "guestMessage"
  | "resume"
  | "jobs"
  | "jobStatus"
  | "employerPublish"
  | "employerDraft"
  | "offerReport"

interface Bucket {
  tokens: number
  updatedAt: number
}

const CONFIG: Record<LimitKind, { capacity: number; windowMs: number; label: string }> = {
  analysis: { capacity: ia.limits.analysesPerDay, windowMs: 24 * 3600_000, label: "análisis de currículum por día" },
  guestAnalysis: { capacity: ia.guest.analysesPerDay, windowMs: 24 * 3600_000, label: "análisis gratuito al día como invitado" },
  message: { capacity: ia.limits.messagesPerHour, windowMs: 3600_000, label: "mensajes por hora" },
  guestMessage: { capacity: ia.guest.messagesPerDay, windowMs: 24 * 3600_000, label: "mensajes diarios sin cuenta" },
  resume: { capacity: ia.limits.messagesPerHour, windowMs: 3600_000, label: "operaciones del creador de CV por hora" },
  jobs: { capacity: ia.limits.messagesPerHour, windowMs: 3600_000, label: "explicaciones de calce por hora" },
  jobStatus: { capacity: 30, windowMs: 3600_000, label: "consultas de vigencia por hora" },
  employerPublish: { capacity: 5, windowMs: 24 * 3600_000, label: "publicaciones de avisos por día" },
  employerDraft: { capacity: iaEmpleadores.rateLimitPerHour, windowMs: 3600_000, label: "borradores con IA por hora" },
  offerReport: { capacity: 10, windowMs: 3600_000, label: "reportes de aviso por hora" },
}

const buckets = new Map<string, Bucket>()
let lastSweep = 0

function sweep(now: number) {
  if (now - lastSweep < 10 * 60_000) return
  lastSweep = now
  for (const [key, b] of buckets) {
    const kind = key.split(":")[0] as LimitKind
    if (now - b.updatedAt > CONFIG[kind].windowMs) buckets.delete(key)
  }
}

export interface LimitResult {
  ok: boolean
  limit: number
  retryAfterSeconds: number
  message: string
  unavailable?: boolean
}

function buildExhaustedResult(capacity: number, label: string, retryAfterSeconds: number): LimitResult {
  const safeRetry = Math.max(1, Math.ceil(retryAfterSeconds))
  const minutes = Math.max(1, Math.ceil(safeRetry / 60))
  const wait = minutes >= 90 ? `${Math.ceil(minutes / 60)} horas` : `${minutes} minutos`
  return {
    ok: false,
    limit: capacity,
    retryAfterSeconds: safeRetry,
    message: `Llegaste al límite de ${capacity} ${label}. Puedes volver a intentarlo en unos ${wait}.`,
  }
}

function buildUnavailableResult(capacity: number): LimitResult {
  return {
    ok: false,
    limit: capacity,
    retryAfterSeconds: 60,
    message: "El servicio de control de uso no está disponible en este momento. Intenta más tarde.",
    unavailable: true,
  }
}

export function consume(kind: LimitKind, ip: string): LimitResult {
  const now = Date.now()
  sweep(now)
  const { capacity, windowMs, label } = CONFIG[kind]
  const key = `${kind}:${ip}`
  const bucket = buckets.get(key) ?? { tokens: capacity, updatedAt: now }
  const refillPerMs = capacity / windowMs
  bucket.tokens = Math.min(capacity, bucket.tokens + (now - bucket.updatedAt) * refillPerMs)
  bucket.updatedAt = now
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1
    buckets.set(key, bucket)
    return { ok: true, limit: capacity, retryAfterSeconds: 0, message: "" }
  }
  buckets.set(key, bucket)
  const retryAfterSeconds = Math.ceil((1 - bucket.tokens) / refillPerMs / 1000)
  return buildExhaustedResult(capacity, label, retryAfterSeconds)
}

export async function consumePersistent(kind: LimitKind, ip: string): Promise<LimitResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const isProd = process.env.NODE_ENV === "production"
  const { capacity, windowMs, label } = CONFIG[kind]

  if (!supabaseUrl || !serviceKey) {
    if (isProd) return buildUnavailableResult(capacity)
    return consume(kind, ip)
  }

  const key = `${kind}:${ip}`

  try {
    const res = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/consume_miapoyo_rate_limit`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_key: key,
        p_capacity: capacity,
        p_window_ms: windowMs,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    })

    if (!res.ok) {
      return isProd ? buildUnavailableResult(capacity) : consume(kind, ip)
    }

    const payload = (await res.json()) as { ok?: boolean; retry_after_seconds?: number } | null
    if (!payload || typeof payload.ok !== "boolean") {
      return isProd ? buildUnavailableResult(capacity) : consume(kind, ip)
    }

    if (payload.ok) {
      return { ok: true, limit: capacity, retryAfterSeconds: 0, message: "" }
    }

    return buildExhaustedResult(capacity, label, Number(payload.retry_after_seconds ?? 60))
  } catch {
    return isProd ? buildUnavailableResult(capacity) : consume(kind, ip)
  }
}

export function clientIp(request: Request) {
  const fwd = request.headers.get("x-forwarded-for")
  const ip = fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim()
  return ip || "desconocida"
}

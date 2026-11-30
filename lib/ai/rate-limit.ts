import "server-only"
import { ia } from "./config"

// Límite por IP con cubeta de fichas, en memoria del proceso.
// TODO: en producción (varias instancias o serverless) esto NO es suficiente: cada instancia
// tiene su propia memoria y se reinicia al desplegar. Hay que mover el contador a un almacén
// compartido (Redis/Upstash, KV de la plataforma) antes del lanzamiento. Mismo contrato.

export type LimitKind = "analysis" | "message" | "resume" | "jobs" | "jobStatus"

interface Bucket {
  tokens: number
  updatedAt: number
}

const CONFIG: Record<LimitKind, { capacity: number; windowMs: number; label: string }> = {
  analysis: { capacity: ia.limits.analysesPerDay, windowMs: 24 * 3600_000, label: "análisis de currículum por día" },
  message: { capacity: ia.limits.messagesPerHour, windowMs: 3600_000, label: "mensajes por hora" },
  resume: { capacity: ia.limits.messagesPerHour, windowMs: 3600_000, label: "operaciones del creador de CV por hora" },
  jobs: { capacity: ia.limits.messagesPerHour, windowMs: 3600_000, label: "explicaciones de calce por hora" },
  jobStatus: { capacity: 30, windowMs: 3600_000, label: "consultas de vigencia por hora" },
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
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60))
  const wait = minutes >= 90 ? `${Math.ceil(minutes / 60)} horas` : `${minutes} minutos`
  return {
    ok: false,
    limit: capacity,
    retryAfterSeconds,
    message: `Llegaste al límite de ${capacity} ${label}. Puedes volver a intentarlo en unos ${wait}.`,
  }
}

export function clientIp(request: Request) {
  const fwd = request.headers.get("x-forwarded-for")
  const ip = fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim()
  return ip || "desconocida"
}

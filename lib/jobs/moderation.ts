import "server-only"
import crypto from "node:crypto"
import type { OfferSalary } from "./catalog-model"
import { evaluateOfferScamRisk, extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "./scam-filter"

/** Valida un RUT chileno usando dígito verificador módulo 11. */
export function validateRut(rut: string): boolean {
  if (!rut || !rut.trim()) return false
  return validateChileanRut(rut).valid
}

function normalizeHost(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.hostname.toLowerCase().replace(/^www\./, "")
  } catch {
    return null
  }
}

/**
 * Verifica que el correo pertenezca a un dominio corporativo (no gmail/hotmail/outlook/yahoo)
 * y, si se entrega sitio web de la empresa, que el dominio coincida con el host del sitio.
 */
export function isCorporateEmailMatch(email: string, companyWebsite?: string): boolean {
  const emailDomain = extractEmailDomain(email)
  if (!emailDomain || !isCorporateEmailDomain(emailDomain)) return false

  if (!companyWebsite || !companyWebsite.trim()) return true
  const siteHost = normalizeHost(companyWebsite)
  if (!siteHost) return true

  return emailDomain === siteHost || emailDomain.endsWith(`.${siteHost}`) || siteHost.endsWith(`.${emailDomain}`)
}

export interface DetectScamSignalsInput {
  title: string
  description: string
  company: string
  email: string
  rut?: string | null
  companyWebsite?: string
  salary?: OfferSalary
  schedule?: string
  existingTitles?: string[]
}

export interface ScamSignalsResult {
  riskScore: number
  flags: string[]
  corporateDomainMatch: boolean
  rutValid: boolean
  duplicateLikely: boolean
}

const MLM_OR_SUSPICIOUS_RE =
  /(?:gana\s+dinero\s+f[aá]cil|ingresos?\s+pasivos?\s+garantizados?|trabaja\s+desde\s+tu\s+celular\s+sin\s+horario|multinivel|red\s+de\s+mercadeo|cripto\s+garantizada|sin\s+tope\s+garantizado)/i

const DISCRIMINATION_RE =
  /(?:solo\s+(?:hombres|mujeres)|buena\s+presencia\s+excluyente|edad\s+(?:m[aá]xima|entre\s+\d+\s+y\s+\d+)|estado\s+civil\s+(?:soltero|soltera|casado|casada)|sin\s+hijos)/i

function normalizeTextForDup(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

/**
 * Evalúa señales anti-estafa, validez de RUT, dominio corporativo y posibles duplicados.
 */
export function detectScamSignals(input: DetectScamSignalsInput): ScamSignalsResult {
  const emailDomain = extractEmailDomain(input.email)
  const rutValid = validateRut(input.rut ?? "")
  const corporateDomainMatch = isCorporateEmailMatch(input.email, input.companyWebsite)

  const baseEval = evaluateOfferScamRisk({
    title: input.title,
    description: input.description,
    salary: input.salary,
    schedule: input.schedule,
    employerRut: rutValid ? validateChileanRut(input.rut ?? "").formatted : null,
    employerEmailDomain: emailDomain,
    isDirectPost: true,
  })

  const flags: string[] = baseEval.flags.map((f) => f.message)
  let riskScore = 0

  for (const f of baseEval.flags) {
    riskScore += f.level === "high" ? 45 : 20
  }

  const combinedText = `${input.title}\n${input.description}`
  if (MLM_OR_SUSPICIOUS_RE.test(combinedText)) {
    flags.push("Lenguaje asociado a esquemas multinivel o promesas de ingresos poco realistas.")
    riskScore += 35
  }

  if (DISCRIMINATION_RE.test(combinedText)) {
    flags.push("Posibles requisitos discriminatorios respecto de edad, sexo o estado civil.")
    riskScore += 25
  }

  if (!corporateDomainMatch) {
    if (!isCorporateEmailDomain(emailDomain)) {
      flags.push("Correo de dominio gratuito (ej. Gmail, Hotmail, Outlook o Yahoo).")
      riskScore += 15
    } else if (input.companyWebsite?.trim()) {
      flags.push("El dominio del correo no coincide con el sitio web declarado de la empresa.")
      riskScore += 20
    }
  }

  if (!rutValid) {
    flags.push("Sin RUT de empresa chileno validado.")
    riskScore += 15
  }

  if (input.title === input.title.toUpperCase() && input.title.length >= 10) {
    flags.push("Título escrito completamente en mayúsculas.")
    riskScore += 10
  }

  const normalizedTitle = normalizeTextForDup(`${input.company} ${input.title}`)
  const duplicateLikely = Boolean(
    input.existingTitles?.some((existing) => normalizeTextForDup(existing) === normalizedTitle),
  )
  if (duplicateLikely) {
    flags.push("Posible aviso duplicado para la misma empresa y cargo.")
    riskScore += 20
  }

  return {
    riskScore: Math.min(100, riskScore),
    flags: Array.from(new Set(flags)),
    corporateDomainMatch,
    rutValid,
    duplicateLikely,
  }
}

export function hashVerificationToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

/** Genera un token único de verificación (24 horas de vigencia) y su hash SHA-256. */
export function createVerificationToken(): { token: string; tokenHash: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString("hex")
  const tokenHash = hashVerificationToken(token)
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  return { token, tokenHash, expiresAt }
}

export type VerifyTokenResult =
  | { ok: true; offer: { id: string; title: string; company: string } }
  | { ok: false; code: "invalid" | "not_found" | "expired" | "unavailable" | "error"; message: string }

/**
 * Valida un token de un solo uso de empleador, registra verified_at,
 * limpia verification_token_hash y mueve moderation_status a pending_review.
 */
export async function verifyEmployerOfferToken(rawToken: string): Promise<VerifyTokenResult> {
  const token = rawToken.trim()
  if (!/^[a-f0-9]{32,128}$/i.test(token)) {
    return { ok: false, code: "invalid", message: "El token de verificación no tiene un formato válido." }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!supabaseUrl || !serviceKey) {
    return {
      ok: false,
      code: "unavailable",
      message: "El servicio de verificación no está configurado en este entorno.",
    }
  }

  const base = supabaseUrl.replace(/\/+$/, "")
  const tokenHash = hashVerificationToken(token)
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  }

  try {
    const findUrl = `${base}/rest/v1/miapoyo_curated_offers?verification_token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,title,company,moderation_status,verification_expires_at,verified_at&limit=1`
    const findRes = await fetch(findUrl, { headers, cache: "no-store", signal: AbortSignal.timeout(5000) })
    if (!findRes.ok) {
      return { ok: false, code: "error", message: "No pudimos consultar el estado de verificación." }
    }

    const rows = (await findRes.json()) as {
      id: string
      title: string
      company: string
      moderation_status?: string
      verification_expires_at?: string | null
    }[]

    const offer = rows[0]
    if (!offer) {
      return {
        ok: false,
        code: "not_found",
        message: "El enlace de verificación no es válido o ya fue utilizado.",
      }
    }

    const expiresMs = offer.verification_expires_at ? Date.parse(offer.verification_expires_at) : NaN
    if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
      return {
        ok: false,
        code: "expired",
        message: "El enlace de verificación venció (vigencia de 24 horas). Publica nuevamente el aviso.",
      }
    }

    const nowIso = new Date().toISOString()
    const patchUrl = `${base}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(offer.id)}&verification_token_hash=eq.${encodeURIComponent(tokenHash)}`
    const patchRes = await fetch(patchUrl, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        verified_at: nowIso,
        verification_token_hash: null,
        verification_expires_at: null,
        moderation_status: "pending_review",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!patchRes.ok) {
      return { ok: false, code: "error", message: "No pudimos confirmar tu correo. Intenta de nuevo." }
    }

    return { ok: true, offer: { id: offer.id, title: offer.title, company: offer.company } }
  } catch {
    return { ok: false, code: "error", message: "Error de conexión al verificar el enlace." }
  }
}

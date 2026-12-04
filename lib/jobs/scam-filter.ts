import { getCurrentJornadaHours, getImm } from "@/lib/calculators/params"
import type { CatalogOffer, OfferSalary, ScamFlag } from "./catalog-model"

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.cl",
  "outlook.com",
  "outlook.cl",
  "live.com",
  "live.cl",
  "yahoo.com",
  "yahoo.es",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "zoho.com",
])

export function isCorporateEmailDomain(domain: string | undefined | null): boolean {
  if (!domain) return false
  const clean = domain.trim().toLowerCase()
  return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(clean) && !FREE_EMAIL_DOMAINS.has(clean)
}

export function extractEmailDomain(email: string): string | null {
  const at = email.lastIndexOf("@")
  if (at <= 0) return null
  const domain = email.slice(at + 1).trim().toLowerCase()
  return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(domain) ? domain : null
}

/** Valida RUT chileno con dígito verificador módulo 11. */
export function validateChileanRut(raw: string): { valid: boolean; formatted: string } {
  const clean = raw.replace(/[^0-9kK]/g, "").toUpperCase()
  if (clean.length < 8 || clean.length > 9) return { valid: false, formatted: raw.trim() }
  const body = clean.slice(0, -1)
  const dv = clean.slice(-1)
  if (!/^\d+$/.test(body) || Number(body) < 1_000_000) return { valid: false, formatted: raw.trim() }

  let sum = 0
  let mul = 2
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * mul
    mul = mul === 7 ? 2 : mul + 1
  }
  const rest = 11 - (sum % 11)
  const expected = rest === 11 ? "0" : rest === 10 ? "K" : String(rest)
  if (dv !== expected) return { valid: false, formatted: raw.trim() }

  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return { valid: true, formatted: `${formattedBody}-${dv}` }
}

const ASKS_PAYMENT_RE =
  /(?:pagar|depositar|transferir|transferencia bancaria|abonar|comprar kit|costo de inscripci[oó]n|cuota de ingreso|pago previo|env[ií]o de dinero|western union|deposito previo)\b/i

const ASKS_BANK_CREDS_RE =
  /(?:clave\s+(?:bancaria|internet|[uú]nica|din[aá]mica)|pin\s+de\s+tarjeta|tarjeta\s+de\s+coordenadas|c[oó]digo\s+cvv|n[uú]mero\s+de\s+tarjeta|contrase[nñ]a\s+del\s+banco)\b/i

const WHATSAPP_PERSONAL_RE = /(?:whatsapp|wsp|wasap)\s*(?:al|a|:)?\s*\+?56\s*9|\bwa\.me\/569\d{8}\b/i

function monthlyClpEquivalent(salary: OfferSalary | undefined): { min?: number; max?: number } | null {
  if (!salary || salary.currency !== "CLP") return null
  const factor =
    salary.period === "mes"
      ? 1
      : salary.period === "ano"
        ? 1 / 12
        : salary.period === "semana"
          ? 4.33
          : salary.period === "dia"
            ? 22
            : salary.period === "hora"
              ? 176
              : 1
  return {
    min: salary.min !== undefined ? Math.round(salary.min * factor) : undefined,
    max: salary.max !== undefined ? Math.round(salary.max * factor) : undefined,
  }
}

export interface ScamEvaluationInput {
  title: string
  description: string
  salary?: OfferSalary
  schedule?: string
  weeklyHours?: number
  datePosted?: string
  employerRut?: string | null
  employerEmailDomain?: string | null
  isDirectPost?: boolean
  referenceP90?: number | null
  now?: Date
}

export interface ScamEvaluationResult {
  risk: "none" | "medium" | "high"
  flags: ScamFlag[]
}

export function evaluateOfferScamRisk(input: ScamEvaluationInput): ScamEvaluationResult {
  const flags: ScamFlag[] = []
  const text = `${input.title}\n${input.description}`

  // Reglas de alto riesgo (se excluyen del catálogo y se rechazan en publicación directa).
  if (ASKS_PAYMENT_RE.test(text)) {
    flags.push({
      level: "high",
      code: "asks_payment",
      message: "El aviso solicita pagos, depósitos, transferencias o compra de kit para postular.",
    })
  }

  if (ASKS_BANK_CREDS_RE.test(text)) {
    flags.push({
      level: "high",
      code: "asks_bank_credentials",
      message: "El aviso pide claves bancarias, PIN, ClaveÚnica o datos de tarjeta.",
    })
  }

  const clp = monthlyClpEquivalent(input.salary)
  const minWageClp = getImm()
  if (clp) {
    const lowValue = clp.max ?? clp.min
    const highValue = clp.min ?? clp.max
    if (input.schedule === "completa" && lowValue !== undefined && lowValue < minWageClp * 0.5) {
      flags.push({
        level: "high",
        code: "unrealistic_salary_low",
        message: "El sueldo declarado para jornada completa es inferior al 50% del ingreso mínimo legal.",
      })
    }
    if (
      input.referenceP90 &&
      input.referenceP90 > 0 &&
      highValue !== undefined &&
      highValue > input.referenceP90 * 4
    ) {
      flags.push({
        level: "high",
        code: "unrealistic_salary_high",
        message: "El sueldo declarado supera en más de 4 veces el percentil 90 de referencia para el grupo.",
      })
    }
  }

  // Reglas de riesgo medio (se muestran con advertencia visible al postulante).
  if (WHATSAPP_PERSONAL_RE.test(text)) {
    flags.push({
      level: "medium",
      code: "whatsapp_personal_contact",
      message: "Indica contacto por WhatsApp personal. Verifica la identidad de la empresa antes de enviar documentos.",
    })
  }

  if (input.isDirectPost) {
    const hasRut = Boolean(input.employerRut && validateChileanRut(input.employerRut).valid)
    const hasCorpDomain = isCorporateEmailDomain(input.employerEmailDomain)
    if (!hasRut && !hasCorpDomain) {
      flags.push({
        level: "medium",
        code: "unverified_direct_post",
        message: "Publicación directa sin RUT validado ni dominio corporativo verificado.",
      })
    }
  }

  if (input.datePosted) {
    const postedMs = Date.parse(`${input.datePosted}T12:00:00Z`)
    const nowMs = (input.now ?? new Date()).getTime()
    if (Number.isFinite(postedMs) && nowMs - postedMs > 60 * 86_400_000) {
      flags.push({
        level: "medium",
        code: "reposted_over_60_days",
        message: "Aviso republicado o con más de 60 días desde su fecha original.",
      })
    }
  }

  const maxLegalHours = getCurrentJornadaHours(input.now)
  if (input.weeklyHours !== undefined && input.weeklyHours > maxLegalHours) {
    flags.push({
      level: "medium",
      code: "weekly_hours_over_legal",
      message: `La jornada declarada (${input.weeklyHours} h semanales) supera el máximo legal vigente (${maxLegalHours} h).`,
    })
  }

  const hasHigh = flags.some((f) => f.level === "high")
  const hasMedium = flags.some((f) => f.level === "medium")
  return {
    risk: hasHigh ? "high" : hasMedium ? "medium" : "none",
    flags,
  }
}

export function applyScamFilterToOffer(
  offer: CatalogOffer,
  opts: { referenceP90?: number | null; employerRut?: string | null; employerEmailDomain?: string | null; now?: Date } = {},
): CatalogOffer | null {
  const isDirectPost = offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo"
  const evaluation = evaluateOfferScamRisk({
    title: offer.title,
    description: offer.description,
    salary: offer.salary,
    schedule: offer.schedule,
    weeklyHours: offer.weeklyHours,
    datePosted: offer.datePosted,
    employerRut: opts.employerRut,
    employerEmailDomain: opts.employerEmailDomain,
    isDirectPost: isDirectPost && !offer.verifiedEmployer,
    referenceP90: opts.referenceP90,
    now: opts.now,
  })
  if (evaluation.risk === "high") return null
  const existingFlags = offer.scamFlags ?? []
  const mergedFlags = [...existingFlags]
  for (const flag of evaluation.flags) {
    if (!mergedFlags.some((f) => f.code === flag.code)) mergedFlags.push(flag)
  }
  return mergedFlags.length > 0 ? { ...offer, scamFlags: mergedFlags } : offer
}

import "server-only"

import crypto from "node:crypto"
import comunasJson from "@/data/official/comunas.json"
import { cargos, regions } from "@/lib/data/official"
import { contracts, modalities, schedules, type CatalogContract, type CatalogSchedule } from "@/lib/jobs/catalog-model"
import { cargoForTitle, codeForTitle, plainText } from "@/lib/jobs/catalog-normalize"
import { normalizeText } from "@/lib/jobs/match"
import { evaluateOfferScamRisk, validateChileanRut } from "@/lib/jobs/scam-filter"

const COMUNAS = (comunasJson as { comunas?: Array<{ nombre: string; regionSlug: string }> }).comunas ?? []
const CARGOS_TAX = cargos.map((c) => ({ slug: c.slug, name: c.name, synonyms: c.synonyms, ciuoCode: c.ciuo.code }))

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "rb.gy",
  "shorturl.at",
  "cutt.ly",
  "tiny.cc",
  "rebrand.ly",
])

const PERSON_RUT_RE = /\b(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])\b/g
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "yahoo.com",
  "yahoo.es",
  "icloud.com",
  "proton.me",
  "protonmail.com",
])
const PHONE_RE = /(?:\+?56\s*9[\s-]?\d{4}[\s-]?\d{4}|\b9[\s-]?\d{4}[\s-]?\d{4}\b)/g

export function isShortenerOrInvalidHttpsUrl(rawUrl: string): { ok: boolean; normalized?: string; reason?: string } {
  const clean = rawUrl.trim()
  if (!clean) return { ok: false, reason: "Falta URL de postulación." }
  try {
    const u = new URL(clean)
    if (u.protocol !== "https:") {
      return { ok: false, reason: "La URL de postulación debe usar HTTPS." }
    }
    const host = u.hostname.toLowerCase().replace(/^www\./, "")
    if (SHORTENER_HOSTS.has(host)) {
      return { ok: false, reason: `No se permiten acortadores de enlace (${host}).` }
    }
    return { ok: true, normalized: u.toString() }
  } catch {
    return { ok: false, reason: "La URL de postulación no es válida." }
  }
}

export function sanitizePlainDescription(raw: string): string {
  return plainText(raw).replace(/\s+/g, " ").trim()
}

export function checkDescriptionPrivacyAndSafety(description: string): { ok: true } | { ok: false; reason: string } {
  const clean = description.trim()
  if (clean.length < 40) {
    return { ok: false, reason: "La descripción debe tener al menos 40 caracteres en texto claro." }
  }

  const ruts = clean.match(PERSON_RUT_RE) ?? []
  for (const r of ruts) {
    const check = validateChileanRut(r)
    if (!check.valid) continue
    const num = Number(r.replace(/[^0-9]/g, "").slice(0, -1))
    if (Number.isFinite(num) && num > 0 && num < 50_000_000) {
      return { ok: false, reason: "No incluyas RUT de personas naturales en la descripción del aviso." }
    }
  }

  const emails = clean.match(EMAIL_RE) ?? []
  for (const em of emails) {
    const domain = em.split("@")[1]?.toLowerCase()
    if (domain && PERSONAL_EMAIL_DOMAINS.has(domain)) {
      return {
        ok: false,
        reason: "No incluyas correos personales (Gmail, Hotmail, etc.) en la descripción. Usa el canal de postulación.",
      }
    }
  }

  if (PHONE_RE.test(clean)) {
    return {
      ok: false,
      reason: "No incluyas números de celular o teléfono personal en la descripción del aviso.",
    }
  }

  return { ok: true }
}

export function computeOfferDedupFingerprint(params: {
  company: string
  title: string
  comuna?: string | null
  regionSlug?: string | null
}): string {
  const raw = [
    normalizeText(params.company),
    normalizeText(params.title),
    normalizeText(params.comuna ?? ""),
    normalizeText(params.regionSlug ?? ""),
  ].join("|")
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32)
}

export function resolveComunaAndRegion(rawComuna?: string | null, rawRegion?: string | null): {
  comuna: string | null
  regionSlug: string | null
} {
  const comunaInput = rawComuna?.trim() || ""
  if (comunaInput) {
    const target = normalizeText(comunaInput)
    const foundComuna = COMUNAS.find((c) => normalizeText(c.nombre) === target)
    if (foundComuna) {
      return { comuna: foundComuna.nombre, regionSlug: foundComuna.regionSlug }
    }
  }
  const regionInput = rawRegion?.trim() || ""
  if (regionInput) {
    const target = normalizeText(regionInput)
    const found = regions.find(
      (r) => r.slug === regionInput || normalizeText(r.name) === target || normalizeText(r.officialName) === target,
    )
    if (found) {
      return { comuna: comunaInput || null, regionSlug: found.slug }
    }
  }
  return { comuna: comunaInput || null, regionSlug: null }
}

export function normalizeEnumValue<T extends readonly string[]>(
  raw: string | null | undefined,
  allowed: T,
  aliases: Record<string, T[number]>,
  fallback: T[number],
): T[number] {
  if (!raw) return fallback
  const n = normalizeText(raw)
  if ((allowed as readonly string[]).includes(n)) return n as T[number]
  if (aliases[n]) return aliases[n]
  return fallback
}

export const MODALITY_ALIASES: Record<string, (typeof modalities)[number]> = {
  presencial: "presencial",
  "en terreno": "presencial",
  oficina: "presencial",
  hibrido: "hibrido",
  "híbrido": "hibrido",
  mixto: "hibrido",
  remoto: "remoto",
  teletrabajo: "remoto",
  "100% remoto": "remoto",
}

export const SCHEDULE_ALIASES: Record<string, CatalogSchedule> = {
  completa: "completa",
  "jornada completa": "completa",
  "full time": "completa",
  "full-time": "completa",
  parcial: "parcial",
  "part time": "parcial",
  "part-time": "parcial",
  "media jornada": "parcial",
  turnos: "turnos",
  practica: "practica",
  "práctica": "practica",
}

export const CONTRACT_ALIASES: Record<string, CatalogContract> = {
  indefinido: "indefinido",
  "plazo fijo": "plazo-fijo",
  "plazo-fijo": "plazo-fijo",
  fijo: "plazo-fijo",
  temporal: "plazo-fijo",
  honorarios: "honorarios",
  proyecto: "obra",
  obra: "obra",
  practica: "practica",
  "práctica": "practica",
}

export function validateDirectOfferPayload(input: {
  title: string
  company: string
  description: string
  comuna?: string | null
  regionSlug?: string | null
  modality?: string | null
  schedule?: string | null
  contract?: string | null
  salaryMin?: number | null
  salaryMax?: number | null
  salaryBasis?: "liquido" | "bruto" | null
  applyMode?: "internal" | "external"
  applyUrl?: string | null
  employerRut?: string | null
  emailDomain?: string | null
  website?: string | null
}) {
  const title = plainText(input.title).slice(0, 140)
  if (title.length < 4) {
    return { ok: false as const, message: "El título debe tener al menos 4 caracteres." }
  }

  const description = sanitizePlainDescription(input.description)
  const safety = checkDescriptionPrivacyAndSafety(description)
  if (!safety.ok) {
    return { ok: false as const, message: safety.reason }
  }

  const modality = normalizeEnumValue(input.modality, modalities, MODALITY_ALIASES, "presencial")
  const schedule = normalizeEnumValue(input.schedule, schedules, SCHEDULE_ALIASES, "completa")
  const contract = normalizeEnumValue(input.contract, contracts, CONTRACT_ALIASES, "indefinido")
  const loc = resolveComunaAndRegion(input.comuna, input.regionSlug)

  if (modality !== "remoto" && !loc.comuna && !loc.regionSlug) {
    return { ok: false as const, message: "Indica una comuna o región válida de Chile para avisos presenciales o híbridos." }
  }

  let salary: { min?: number; max?: number; currency: "CLP"; period: "mes"; basis: "liquido" | "bruto" } | null = null
  const sMin = typeof input.salaryMin === "number" && Number.isFinite(input.salaryMin) ? Math.round(input.salaryMin) : null
  const sMax = typeof input.salaryMax === "number" && Number.isFinite(input.salaryMax) ? Math.round(input.salaryMax) : null
  if (sMin !== null && sMin < 0) return { ok: false as const, message: "El sueldo mínimo no puede ser negativo." }
  if (sMax !== null && sMax < 0) return { ok: false as const, message: "El sueldo máximo no puede ser negativo." }
  if (sMin !== null && sMax !== null && sMin > sMax) {
    return { ok: false as const, message: "El sueldo mínimo no puede superar al sueldo máximo." }
  }
  if (sMin !== null || sMax !== null) {
    salary = {
      ...(sMin !== null ? { min: sMin } : {}),
      ...(sMax !== null ? { max: sMax } : {}),
      currency: "CLP",
      period: "mes",
      basis: input.salaryBasis === "bruto" ? "bruto" : "liquido",
    }
  }

  const applyMode = input.applyMode === "external" ? "external" : "internal"
  let validatedApplyUrl: string | null = null
  if (applyMode === "external") {
    const urlCheck = isShortenerOrInvalidHttpsUrl(input.applyUrl ?? "")
    if (!urlCheck.ok) {
      return { ok: false as const, message: urlCheck.reason ?? "URL externa inválida." }
    }
    validatedApplyUrl = urlCheck.normalized ?? null
  }

  const scam = evaluateOfferScamRisk({
    title,
    description,
    salary: salary ?? undefined,
    schedule,
    employerRut: input.employerRut ?? undefined,
    employerEmailDomain: input.emailDomain ?? undefined,
    isDirectPost: true,
  })

  if (scam.risk === "high") {
    return {
      ok: false as const,
      message: scam.flags[0]?.message ?? "El aviso fue rechazado por señales de fraude o estafa.",
    }
  }

  const scamDecision = scam.risk === "medium" ? ("review" as const) : ("approve" as const)
  const scamReasons = scam.flags.map((f) => f.message)
  const scamScore = scam.flags.length * 35

  const matchedCargo = cargoForTitle(title, CARGOS_TAX)
  const ciuoCode = codeForTitle(title)
  const fingerprint = computeOfferDedupFingerprint({
    company: input.company,
    title,
    comuna: loc.comuna,
    regionSlug: loc.regionSlug,
  })

  return {
    ok: true as const,
    data: {
      title,
      description,
      modality,
      schedule,
      contract,
      comuna: loc.comuna,
      regionSlug: loc.regionSlug,
      salary,
      applyMode,
      applyUrl: validatedApplyUrl,
      cargoSlug: matchedCargo?.slug ?? null,
      ciuoCode: ciuoCode ?? null,
      dedupFingerprint: fingerprint,
      scamScore,
      scamDecision,
      scamReasons,
    },
  }
}

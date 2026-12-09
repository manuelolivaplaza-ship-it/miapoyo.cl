import "server-only"

import crypto from "node:crypto"
import { cargos, regions } from "@/lib/data/official"
import comunasJson from "@/data/official/comunas.json"
import { cargoForTitle, codeForTitle, plainText, slugifyCompany } from "./catalog-normalize"
import { evaluateOfferScamRisk, extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "./scam-filter"
import type { CatalogModality, OfferSalary } from "./catalog-model"

export interface ExtractedInboundDraft {
  title: string
  company: string
  comuna: string | null
  regionSlug: string | null
  modality: CatalogModality
  salary: OfferSalary | null
  howToApply: string
  applyUrl: string | null
  description: string
}

const PERSON_RUT_RE = /\b(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])\b/g
const CANDIDATE_PII_RE = /(?:fecha\s+de\s+nacimiento|estado\s+civil|adjunto\s+mi\s+cv|curriculum\s+del\s+postulante|rut\s+del\s+candidato)/i

const COMUNA_LIST = ((comunasJson as { comunas?: Array<{ nombre: string; regionSlug: string }> }).comunas ?? []).map((c) => ({
  name: c.nombre,
  regionSlug: c.regionSlug,
}))

export function detectProhibitedDraftContent(text: string): { rejected: boolean; reason?: string } {
  const clean = text.trim()
  if (!clean) return { rejected: true, reason: "El mensaje está vacío." }

  const rutMatches = clean.match(PERSON_RUT_RE) ?? []
  for (const rawRut of rutMatches) {
    const check = validateChileanRut(rawRut)
    if (!check.valid) continue
    const numericBody = Number(rawRut.replace(/[^0-9]/g, "").slice(0, -1))
    if (Number.isFinite(numericBody) && numericBody > 0 && numericBody < 50_000_000) {
      return {
        rejected: true,
        reason: "El texto contiene un RUT de persona natural. Por privacidad, no publiques RUTs de personas.",
      }
    }
  }

  if (CANDIDATE_PII_RE.test(clean)) {
    return {
      rejected: true,
      reason: "El texto incluye datos personales de candidatos.",
    }
  }

  const scam = evaluateOfferScamRisk({
    title: clean.split(/\r?\n/, 1)[0] ?? "",
    description: clean,
  })
  if (scam.risk === "high") {
    return {
      rejected: true,
      reason: scam.flags[0]?.message ?? "El aviso incumple las reglas anti-estafa (cobros o claves).",
    }
  }

  return { rejected: false }
}

export function extractDraftFromFreeText(
  rawText: string,
  opts: { senderEmail?: string; defaultCompany?: string } = {},
): ExtractedInboundDraft {
  const text = plainText(rawText).slice(0, 4000)
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

  const cargoMatch = /(?:cargo|puesto|vacante|buscamos)\s*[:\-]\s*([^\n.;]{3,120})/i.exec(text)
  const rawTitle = (cargoMatch?.[1] ?? lines[0] ?? "Vacante laboral").replace(/^(?:se\s+busca|buscamos)\s+/i, "").trim().slice(0, 140)

  const companyMatch = /(?:empresa|compa[ñn][ií]a|empleador)\s*[:\-]\s*([^\n.;]{2,120})/i.exec(text)
  let company = companyMatch?.[1]?.trim() ?? opts.defaultCompany ?? ""
  if (!company && opts.senderEmail) {
    const dom = extractEmailDomain(opts.senderEmail)
    if (dom && isCorporateEmailDomain(dom)) {
      company = dom.split(".")[0].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    }
  }
  if (!company) company = "Empresa por confirmar"

  let comuna: string | null = null
  let regionSlug: string | null = null
  const lower = text.toLowerCase()
  for (const c of COMUNA_LIST) {
    if (lower.includes(c.name.toLowerCase())) {
      comuna = c.name
      regionSlug = c.regionSlug
      break
    }
  }
  if (!regionSlug) {
    for (const r of regions) {
      if (lower.includes(r.name.toLowerCase()) || lower.includes(r.slug.replace(/-/g, " "))) {
        regionSlug = r.slug
        break
      }
    }
  }

  let modality: CatalogModality = "no_informada"
  if (/\b(?:h[ií]brido|hibrida|hybrid)\b/i.test(text)) modality = "hibrido"
  else if (/\b(?:remoto|teletrabajo|100%\s*remoto)\b/i.test(text)) modality = "remoto"
  else if (/\b(?:presencial|en\s+terreno|oficina)\b/i.test(text)) modality = "presencial"

  let salary: OfferSalary | null = null
  const salMatch = /\$\s*([\d.]{5,10})(?:\s*(?:a|-|–)\s*\$?\s*([\d.]{5,10}))?/i.exec(text)
  if (salMatch) {
    const min = Number(salMatch[1].replace(/\./g, ""))
    const max = salMatch[2] ? Number(salMatch[2].replace(/\./g, "")) : undefined
    if (Number.isFinite(min) && min >= 100_000 && min <= 50_000_000) {
      salary = {
        min,
        ...(max && Number.isFinite(max) && max >= min ? { max } : {}),
        currency: "CLP",
        period: "mes",
        basis: /bruto/i.test(text) ? "bruto" : "liquido",
      }
    }
  }

  const urlMatch = /(https:\/\/[^\s<>"{}|\\^`[\]]+)/i.exec(text)
  const applyUrl = urlMatch?.[1] ?? null
  const mailMatch = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/.exec(text)
  const howToApply = applyUrl ?? (mailMatch ? `Postular enviando antecedentes a ${mailMatch[1]}` : "Postulación vía enlace oficial")

  return {
    title: rawTitle,
    company: company.slice(0, 140),
    comuna,
    regionSlug: regionSlug ?? (modality === "remoto" ? "metropolitana" : null),
    modality,
    salary,
    howToApply,
    applyUrl,
    description: text,
  }
}

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex")
}

export async function createInboundDraft(input: {
  channel: "whatsapp" | "email"
  sender: string
  rawText: string
}): Promise<{
  ok: boolean
  rejected?: boolean
  reason?: string
  token?: string
  extracted?: ExtractedInboundDraft
}> {
  const prohibited = detectProhibitedDraftContent(input.rawText)
  const extracted = extractDraftFromFreeText(input.rawText, {
    senderEmail: input.channel === "email" ? input.sender : undefined,
  })

  const db = supabaseAdmin()
  const rawToken = crypto.randomBytes(24).toString("base64url")
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString()

  if (db) {
    await fetch(`${db.url}/rest/v1/miapoyo_inbound_drafts`, {
      method: "POST",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        channel: input.channel,
        sender_hash: hashToken(input.sender.trim().toLowerCase()).slice(0, 32),
        sender_contact: input.sender.trim().slice(0, 160),
        raw_text: input.rawText.slice(0, 4000),
        extracted_payload: extracted,
        status: prohibited.rejected ? "rejected" : "draft",
        rejection_reason: prohibited.reason ?? null,
        token_hash: prohibited.rejected ? null : tokenHash,
        token_expires_at: prohibited.rejected ? null : expiresAt,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined)
  }

  if (prohibited.rejected) {
    return { ok: false, rejected: true, reason: prohibited.reason }
  }

  return { ok: true, token: rawToken, extracted }
}

export async function getInboundDraftByToken(rawToken: string): Promise<{
  ok: boolean
  draft?: { id: string; channel: string; sender_contact: string; extracted_payload: ExtractedInboundDraft; status: string }
  error?: string
}> {
  const db = supabaseAdmin()
  if (!db) return { ok: false, error: "Servicio no disponible." }
  const tokenHash = hashToken(rawToken.trim())
  try {
    const res = await fetch(
      `${db.url}/rest/v1/miapoyo_inbound_drafts?token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,channel,sender_contact,extracted_payload,status,token_expires_at&limit=1`,
      {
        headers: { apikey: db.key, Authorization: `Bearer ${db.key}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!res.ok) return { ok: false, error: "No pudimos consultar el borrador." }
    const rows = (await res.json()) as Array<{
      id: string
      channel: string
      sender_contact: string
      extracted_payload: ExtractedInboundDraft
      status: string
      token_expires_at: string | null
    }>
    const row = rows[0]
    if (!row || row.status !== "draft") {
      return { ok: false, error: "Este enlace de confirmación no es válido o ya fue usado." }
    }
    if (row.token_expires_at && Date.parse(row.token_expires_at) < Date.now()) {
      return { ok: false, error: "El enlace de confirmación venció." }
    }
    return { ok: true, draft: row }
  } catch {
    return { ok: false, error: "Error de conexión al consultar el borrador." }
  }
}

export async function confirmInboundDraft(
  rawToken: string,
  edits?: Partial<ExtractedInboundDraft>,
): Promise<{ ok: boolean; offerId?: string; message: string }> {
  const lookup = await getInboundDraftByToken(rawToken)
  if (!lookup.ok || !lookup.draft) {
    return { ok: false, message: lookup.error ?? "Borrador inválido." }
  }

  const merged: ExtractedInboundDraft = {
    ...lookup.draft.extracted_payload,
    ...edits,
  }
  const check = detectProhibitedDraftContent(`${merged.title}\n${merged.description}`)
  if (check.rejected) {
    return { ok: false, message: check.reason ?? "El aviso no cumple las reglas de seguridad." }
  }

  const db = supabaseAdmin()
  if (!db) return { ok: false, message: "Base de datos no configurada." }

  const tax = cargos.map((c) => ({ slug: c.slug, name: c.name, synonyms: c.synonyms, ciuoCode: c.ciuo.code }))
  const cargo = cargoForTitle(merged.title, tax)
  const offerId = `publicacion-directa:${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`
  const todayIso = new Date().toISOString().slice(0, 10)
  const validThrough = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  const applyUrl = merged.applyUrl && merged.applyUrl.startsWith("https://") ? merged.applyUrl : `https://miapoyo.cl/empleos/aviso/${encodeURIComponent(offerId)}`
  const emailDomain =
    lookup.draft.channel === "email" ? extractEmailDomain(lookup.draft.sender_contact) : null

  const offerRow = {
    id: offerId,
    title: plainText(merged.title).slice(0, 180),
    company: plainText(merged.company).slice(0, 160),
    cargo_slug: cargo?.slug ?? null,
    ciuo_code: cargo?.ciuoCode ?? codeForTitle(merged.title) ?? null,
    region_slug: merged.regionSlug,
    comuna: merged.comuna,
    modality: merged.modality === "no_informada" ? "presencial" : merged.modality,
    schedule: "completa",
    salary: merged.salary,
    description: plainText(merged.description).slice(0, 5500),
    availability: "pending",
    moderation_status: "pending_review",
    workflow_status: "pending_review",
    date_posted: todayIso,
    valid_through: validThrough,
    url: applyUrl,
    source_name: "Publicación directa",
    aggregates: false,
    employer_email_domain: emailDomain,
    verified_employer: false,
    full_description_allowed: true,
    verified_at: new Date().toISOString(),
    apply_mode: merged.applyUrl ? "external" : "internal",
  }

  const insertRes = await fetch(`${db.url}/rest/v1/miapoyo_curated_offers`, {
    method: "POST",
    headers: {
      apikey: db.key,
      Authorization: `Bearer ${db.key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(offerRow),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })

  if (!insertRes.ok) {
    return { ok: false, message: "No pudimos enviar el borrador a moderación." }
  }

  await fetch(`${db.url}/rest/v1/miapoyo_inbound_drafts?id=eq.${encodeURIComponent(lookup.draft.id)}`, {
    method: "PATCH",
    headers: {
      apikey: db.key,
      Authorization: `Bearer ${db.key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
      offer_id: offerId,
      token_hash: null,
      token_expires_at: null,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  }).catch(() => undefined)

  return {
    ok: true,
    offerId,
    message: "Borrador confirmado y enviado a moderación. Se publicará tras la revisión anti-estafa.",
  }
}

export function companySlugForDraft(company: string): string {
  return slugifyCompany(company) ?? "empresa"
}

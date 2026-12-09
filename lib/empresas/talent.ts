import "server-only"

import crypto from "node:crypto"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { extractOfferFeatures } from "@/lib/encaje/extract"
import { encajeProfileInputSchema, toProfileFeatures } from "@/lib/encaje/profile"
import { buildRarity } from "@/lib/encaje/rank-core"
import { scoreFit } from "@/lib/encaje/score"
import { siteConfig } from "@/lib/site"
import { recordAuditLog } from "./audit"
import { getSupabaseAdminConfig, type EmployerRecord } from "./store"

export function isTalentSearchEnabled(): boolean {
  return process.env.TALENT_SEARCH_ENABLED?.trim().toLowerCase() !== "off"
}

export function getTalentLimits() {
  const dailyViewsLimit = Math.max(5, Number(process.env.TALENT_DAILY_VIEWS_LIMIT ?? 40) || 40)
  const monthlyContactQuota = Math.max(1, Number(process.env.TALENT_MONTHLY_CONTACT_QUOTA ?? 15) || 15)
  const contactCooldownDays = Math.max(7, Number(process.env.TALENT_REJECTION_COOLDOWN_DAYS ?? 90) || 90)
  const autoPauseBlocks = Math.max(2, Number(process.env.TALENT_AUTO_PAUSE_BLOCKS ?? 3) || 3)
  return { dailyViewsLimit, monthlyContactQuota, contactCooldownDays, autoPauseBlocks }
}

export function anonymousCandidateToken(candidateUserId: string, employerId: string): string {
  const secret =
    process.env.EMPLOYER_SESSION_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "miapoyo-anon-salt"
  return crypto
    .createHmac("sha256", secret)
    .update(`${employerId}:${candidateUserId}`)
    .digest("hex")
    .slice(0, 20)
}

export interface AnonymousTalentMatch {
  anonymousId: string
  headline: string
  regionSlug: string | null
  comuna: string | null
  modality: string | null
  yearsExperience: number | null
  skills: string[]
  fitScore: number | null
  fitSummary: string[]
}

interface TalentProfileRow {
  user_id: string
  enabled: boolean
  consent_revoked_at: string | null
  headline: string | null
  region_slug: string | null
  comuna: string | null
  modality: string | null
  years_experience: number | null
  skills: string[] | null
}

function isEmployerTalentPaused(employer: EmployerRecord): boolean {
  return Boolean(employer.talent_paused_until && employer.talent_paused_until > new Date().toISOString())
}

function isEmployerVerified(employer: EmployerRecord): boolean {
  return employer.status === "verified" || employer.status === "trusted"
}

export async function searchConsentingTalent(params: {
  employer: EmployerRecord
  actorEmail: string
  offerId?: string | null
  regionSlug?: string | null
  comuna?: string | null
  modality?: string | null
  skill?: string | null
  minYears?: number | null
  page?: number
  limit?: number
}): Promise<{
  ok: boolean
  message?: string
  items?: AnonymousTalentMatch[]
  total?: number
  page?: number
  dailyViewsRemaining?: number
}> {
  if (!isTalentSearchEnabled()) {
    return { ok: false, message: "La búsqueda de talento está desactivada temporalmente." }
  }
  if (!isEmployerVerified(params.employer)) {
    return { ok: false, message: "Solo las empresas verificadas pueden buscar talento disponible." }
  }
  if (isEmployerTalentPaused(params.employer)) {
    return { ok: false, message: "La búsqueda de talento de tu empresa está pausada temporalmente." }
  }

  const db = getSupabaseAdminConfig()
  if (!db) return { ok: false, message: "Base de datos no configurada." }

  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, "Content-Type": "application/json" }
  const limits = getTalentLimits()

  // Verificar cuota diaria de vistas
  const dayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00Z`
  const viewsRes = await fetch(
    `${db.url}/rest/v1/miapoyo_talent_profile_views?employer_id=eq.${encodeURIComponent(params.employer.id)}&viewed_at=gte.${encodeURIComponent(dayStart)}&select=id`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
  ).catch(() => null)
  const viewsToday = viewsRes && viewsRes.ok ? ((await viewsRes.json()) as Array<{ id: string }>).length : 0
  if (viewsToday >= limits.dailyViewsLimit) {
    return { ok: false, message: `Alcanzaste el límite diario de ${limits.dailyViewsLimit} perfiles consultados.` }
  }

  let offerFeat: ReturnType<typeof extractOfferFeatures> | null = null
  let offerTitle = ""
  let rarity: ((s: string) => number) | null = null

  if (params.offerId) {
    const oRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(params.offerId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}&select=id,title,description,region_slug,comuna,modality,min_years,skills&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    const offerRow = oRes && oRes.ok ? ((await oRes.json()) as Array<Record<string, unknown>>)[0] : null
    if (offerRow) {
      offerTitle = String(offerRow.title ?? "")
      offerFeat = extractOfferFeatures({
        id: String(offerRow.id ?? ""),
        title: offerTitle,
        text: String(offerRow.description ?? ""),
        regionSlug: offerRow.region_slug ? String(offerRow.region_slug) : undefined,
        comuna: offerRow.comuna ? String(offerRow.comuna) : undefined,
        modality: offerRow.modality ? String(offerRow.modality) : "presencial",
        minYears: typeof offerRow.min_years === "number" ? offerRow.min_years : undefined,
        skills: Array.isArray(offerRow.skills) ? (offerRow.skills as string[]) : [],
      })
      rarity = buildRarity([offerFeat])
    }
  }

  const queryParts = [
    "enabled=eq.true",
    "consent_revoked_at=is.null",
    "select=user_id,enabled,consent_revoked_at,headline,region_slug,comuna,modality,years_experience,skills",
    "limit=250",
  ]
  if (params.regionSlug) queryParts.push(`region_slug=eq.${encodeURIComponent(params.regionSlug)}`)
  if (params.modality) queryParts.push(`modality=eq.${encodeURIComponent(params.modality)}`)

  const [poolRes, blocksRes] = await Promise.all([
    fetch(`${db.url}/rest/v1/miapoyo_talent_profiles?${queryParts.join("&")}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }).catch(() => null),
    fetch(
      `${db.url}/rest/v1/miapoyo_talent_blocks?employer_id=eq.${encodeURIComponent(params.employer.id)}&select=candidate_user_id`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null),
  ])

  const poolRows = poolRes && poolRes.ok ? ((await poolRes.json()) as TalentProfileRow[]) : []
  const blockedIds = new Set(
    blocksRes && blocksRes.ok
      ? ((await blocksRes.json()) as Array<{ candidate_user_id: string }>).map((b) => b.candidate_user_id)
      : [],
  )

  const skillNeedle = params.skill?.trim().toLowerCase() || ""
  const comunaNeedle = params.comuna?.trim().toLowerCase() || ""

  const scored: Array<{ row: TalentProfileRow; match: AnonymousTalentMatch }> = []

  for (const row of poolRows) {
    if (blockedIds.has(row.user_id)) continue
    if (params.minYears && (row.years_experience ?? 0) < params.minYears) continue
    if (comunaNeedle && !(row.comuna ?? "").toLowerCase().includes(comunaNeedle)) continue

    const skills = Array.isArray(row.skills) ? row.skills.slice(0, 12) : []
    if (skillNeedle && !skills.some((s) => s.toLowerCase().includes(skillNeedle))) continue

    let fitScore: number | null = null
    let fitSummary: string[] = []
    if (offerFeat && rarity) {
      const prof = toProfileFeatures(
        encajeProfileInputSchema.parse({
          roles: row.headline ? [row.headline] : [],
          region: row.region_slug ?? "",
          comuna: row.comuna ?? "",
          years: row.years_experience ?? null,
          skills,
        }),
      )
      const fit = scoreFit(prof, offerFeat, { rarity, offerTitle })
      fitScore = fit.score
      fitSummary = fit.have.slice(0, 5)
    }

    scored.push({
      row,
      match: {
        anonymousId: anonymousCandidateToken(row.user_id, params.employer.id),
        headline: row.headline?.trim() || "Postulante disponible",
        regionSlug: row.region_slug,
        comuna: row.comuna,
        modality: row.modality,
        yearsExperience: row.years_experience,
        skills,
        fitScore,
        fitSummary,
      },
    })
  }

  scored.sort(
    (a, b) =>
      (b.match.fitScore ?? 0) - (a.match.fitScore ?? 0) ||
      (b.match.yearsExperience ?? 0) - (a.match.yearsExperience ?? 0),
  )

  const page = Math.max(1, params.page ?? 1)
  const limit = Math.min(20, Math.max(1, params.limit ?? 12))
  const start = (page - 1) * limit
  const slice = scored.slice(start, start + limit)

  if (slice.length > 0) {
    const viewLogs = slice.map((item) => ({
      candidate_user_id: item.row.user_id,
      employer_id: params.employer.id,
      employer_name: params.employer.name,
      viewer_email: params.actorEmail,
    }))
    await fetch(`${db.url}/rest/v1/miapoyo_talent_profile_views`, {
      method: "POST",
      headers,
      body: JSON.stringify(viewLogs),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    }).catch(() => undefined)
  }

  await recordAuditLog({
    employerId: params.employer.id,
    actorEmail: params.actorEmail,
    action: "talent_search",
    targetType: "talent_profiles",
    metadata: {
      offerId: params.offerId ?? null,
      regionSlug: params.regionSlug ?? null,
      returned: slice.length,
    },
  })

  return {
    ok: true,
    items: slice.map((s) => s.match),
    total: scored.length,
    page,
    dailyViewsRemaining: Math.max(0, limits.dailyViewsLimit - viewsToday - slice.length),
  }
}

export async function requestTalentContact(params: {
  employer: EmployerRecord
  actorEmail: string
  anonymousId: string
  offerId: string
  message: string
}): Promise<{ ok: boolean; requestId?: string; message: string }> {
  if (!isTalentSearchEnabled()) {
    return { ok: false, message: "La búsqueda de talento está desactivada temporalmente." }
  }
  if (!isEmployerVerified(params.employer) || isEmployerTalentPaused(params.employer)) {
    return { ok: false, message: "Tu empresa no tiene permiso activo para contactar talento." }
  }

  const db = getSupabaseAdminConfig()
  if (!db) return { ok: false, message: "Base de datos no configurada." }

  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, "Content-Type": "application/json" }
  const limits = getTalentLimits()

  const monthStart = `${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`
  const quotaRes = await fetch(
    `${db.url}/rest/v1/miapoyo_talent_contact_requests?employer_id=eq.${encodeURIComponent(params.employer.id)}&created_at=gte.${encodeURIComponent(monthStart)}&select=id`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
  ).catch(() => null)
  const sentThisMonth = quotaRes && quotaRes.ok ? ((await quotaRes.json()) as Array<{ id: string }>).length : 0
  if (sentThisMonth >= limits.monthlyContactQuota) {
    return { ok: false, message: `Alcanzaste tu cuota mensual de ${limits.monthlyContactQuota} solicitudes de contacto.` }
  }

  const [poolRes, blocksRes] = await Promise.all([
    fetch(
      `${db.url}/rest/v1/miapoyo_talent_profiles?enabled=eq.true&consent_revoked_at=is.null&select=user_id&limit=500`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null),
    fetch(
      `${db.url}/rest/v1/miapoyo_talent_blocks?employer_id=eq.${encodeURIComponent(params.employer.id)}&select=candidate_user_id`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null),
  ])

  const candidates = poolRes && poolRes.ok ? ((await poolRes.json()) as Array<{ user_id: string }>) : []
  const blockedIds = new Set(
    blocksRes && blocksRes.ok
      ? ((await blocksRes.json()) as Array<{ candidate_user_id: string }>).map((b) => b.candidate_user_id)
      : [],
  )

  const target = candidates.find((c) => anonymousCandidateToken(c.user_id, params.employer.id) === params.anonymousId)
  if (!target || blockedIds.has(target.user_id)) {
    return { ok: false, message: "El perfil ya no está disponible para recibir solicitudes." }
  }

  const cooldownSince = new Date(Date.now() - limits.contactCooldownDays * 86_400_000).toISOString()
  const prevRes = await fetch(
    `${db.url}/rest/v1/miapoyo_talent_contact_requests?employer_id=eq.${encodeURIComponent(params.employer.id)}&candidate_user_id=eq.${encodeURIComponent(target.user_id)}&created_at=gte.${encodeURIComponent(cooldownSince)}&select=id,status&limit=5`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
  ).catch(() => null)
  const prev = prevRes && prevRes.ok ? ((await prevRes.json()) as Array<{ id: string; status: string }>) : []
  if (prev.some((p) => p.status === "pending" || p.status === "rejected" || p.status === "blocked")) {
    return { ok: false, message: "Ya existe una solicitud reciente o rechazada para este perfil." }
  }

  const offerRes = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(params.offerId)}&employer_id=eq.${encodeURIComponent(params.employer.id)}&select=id,title&limit=1`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
  ).catch(() => null)
  const offer = offerRes && offerRes.ok ? ((await offerRes.json()) as Array<{ id: string; title: string }>)[0] : null
  if (!offer) {
    return { ok: false, message: "Selecciona un aviso activo de tu empresa para invitar a postular." }
  }

  const createRes = await fetch(`${db.url}/rest/v1/miapoyo_talent_contact_requests`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({
      employer_id: params.employer.id,
      candidate_user_id: target.user_id,
      offer_id: offer.id,
      message: params.message.trim().slice(0, 1200),
      status: "pending",
      requested_by_email: params.actorEmail,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })

  if (!createRes.ok) {
    return { ok: false, message: "No pudimos enviar la solicitud de contacto." }
  }

  const created = (await createRes.json()) as Array<{ id: string }>
  const requestId = created[0]?.id

  const profRes = await fetch(
    `${db.url}/rest/v1/miapoyo_profiles?user_id=eq.${encodeURIComponent(target.user_id)}&select=email,name&limit=1`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
  ).catch(() => null)
  const prof = profRes && profRes.ok ? ((await profRes.json()) as Array<{ email?: string; name?: string }>)[0] : null
  if (prof?.email) {
    const bodyText = `Hola ${prof.name || ""},\n\nLa empresa verificada ${params.employer.name} revisó tu perfil anónimo para el cargo "${offer.title}" y te envió una solicitud de contacto.\n\nTú decides si aceptas compartir tus datos o rechazarla desde ${siteConfig.url}/cuenta/perfil.`
    await sendTransactionalEmail({
      to: prof.email,
      subject: `${params.employer.name} te invitó a conocer un cargo en MiApoyo`,
      text: bodyText,
      html: `<p>${bodyText.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br/>")}</p>`,
    }).catch(() => undefined)
  }

  await recordAuditLog({
    employerId: params.employer.id,
    actorEmail: params.actorEmail,
    action: "talent_contact_requested",
    targetType: "talent_contact",
    targetId: requestId ?? params.anonymousId,
    metadata: { offerId: offer.id },
  })

  return {
    ok: true,
    requestId,
    message: "Solicitud enviada. El candidato decidirá si acepta compartir sus datos contigo.",
  }
}

export async function checkAndAutoPauseEmployerOnBlock(employerId: string): Promise<void> {
  const db = getSupabaseAdminConfig()
  if (!db) return
  const limits = getTalentLimits()
  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, "Content-Type": "application/json" }
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_talent_blocks?employer_id=eq.${encodeURIComponent(employerId)}&select=id`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
  ).catch(() => null)
  const blocks = res && res.ok ? ((await res.json()) as Array<{ id: string }>).length : 0
  if (blocks >= limits.autoPauseBlocks) {
    const pausedUntil = new Date(Date.now() + 30 * 86_400_000).toISOString()
    await fetch(`${db.url}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(employerId)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ talent_paused_until: pausedUntil }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    }).catch(() => undefined)
  }
}

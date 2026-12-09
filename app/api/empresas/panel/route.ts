import { cookies } from "next/headers"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import {
  EMPLOYER_SESSION_COOKIE,
  revokeAtsConnection,
  verifyEmployerSessionToken,
  type EmployerSessionPayload,
} from "@/lib/jobs/ats-connections"
import { contracts, modalities, schedules } from "@/lib/jobs/catalog-model"
import { plainText, slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { extractEmailDomain } from "@/lib/jobs/scam-filter"
import { listEmployerAuditLogs } from "@/lib/empresas/audit"
import { rolePermissions } from "@/lib/empresas/roles"
import { resolveEmployerContext } from "@/lib/empresas/store"

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

async function getSession(): Promise<EmployerSessionPayload | null> {
  const jar = await cookies()
  const raw = jar.get(EMPLOYER_SESSION_COOKIE)?.value
  return verifyEmployerSessionToken(raw)
}

interface OfferRow {
  id: string
  title: string
  company: string
  comuna: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  salary: { min?: number; max?: number; currency?: string; period?: string; basis?: string } | null
  description: string
  availability: string
  moderation_status: string | null
  date_posted: string
  valid_through: string | null
  employer_email_domain: string | null
}

async function fetchEmployerOffers(
  db: { url: string; key: string },
  session: EmployerSessionPayload,
): Promise<OfferRow[]> {
  const domain = extractEmailDomain(session.email)
  if (!domain) return []

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    Accept: "application/json",
  }

  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?employer_email_domain=eq.${encodeURIComponent(domain)}&select=id,title,company,comuna,modality,schedule,contract,salary,description,availability,moderation_status,date_posted,valid_through,employer_email_domain&order=date_posted.desc&limit=100`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
  )
  if (!res.ok) return []
  const rows = (await res.json()) as OfferRow[]
  return Array.isArray(rows) ? rows : []
}

export async function GET() {
  const session = await getSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión en el panel de empresas para continuar." }, 401)
  }

  const db = supabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    Accept: "application/json",
  }

  try {
    const ctx = await resolveEmployerContext(session)
    const activeEmployer = ctx.activeEmployer
    const myRole = ctx.activeMember?.role ?? null
    const offers = await fetchEmployerOffers(db, session)
    const offerIds = offers.map((o) => o.id)
    const resolvedSlug =
      activeEmployer?.slug || session.companySlug || (offers[0] ? slugifyCompany(offers[0].company) : null)
    const resolvedName = activeEmployer?.name ?? offers[0]?.company ?? resolvedSlug ?? "Tu empresa"

    const [metricsRes, appsRes, atsRes, noteRes, feedsRes, batchesRes, auditLogs] = await Promise.allSettled([
      offerIds.length > 0
        ? fetch(
            `${db.url}/rest/v1/miapoyo_offer_metrics?offer_id=in.(${offerIds.map((id) => `"${id}"`).join(",")})&select=offer_id,views,apply_clicks,impressions,saves`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
          )
        : Promise.resolve(null),
      resolvedSlug
        ? fetch(
            `${db.url}/rest/v1/miapoyo_direct_applications?company_slug=eq.${encodeURIComponent(resolvedSlug)}&select=id,offer_id,company_slug,company_name,applicant_name,applicant_email,applicant_phone,cover_message,cv_payload,match_score,status,first_status_change_at,created_at&order=created_at.desc&limit=250`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
          )
        : Promise.resolve(null),
      fetch(
        `${db.url}/rest/v1/miapoyo_ats_connections?contact_email=eq.${encodeURIComponent(session.email)}&select=id,company_name,company_slug,provider,portal_slug_or_token,status,verified_at,revoked_at,created_at&order=created_at.desc&limit=20`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      ),
      resolvedSlug
        ? fetch(
            `${db.url}/rest/v1/miapoyo_company_notes?company_slug=eq.${encodeURIComponent(resolvedSlug)}&select=comment,updated_at&limit=1`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
          )
        : Promise.resolve(null),
      activeEmployer
        ? fetch(
            `${db.url}/rest/v1/miapoyo_employer_feeds?employer_id=eq.${encodeURIComponent(activeEmployer.id)}&select=id,feed_url,format,status,last_synced_at,last_result,last_error,offers_active_count&order=created_at.desc&limit=20`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
          )
        : Promise.resolve(null),
      activeEmployer
        ? fetch(
            `${db.url}/rest/v1/miapoyo_import_batches?employer_id=eq.${encodeURIComponent(activeEmployer.id)}&select=id,file_name,file_format,total_rows,created_count,updated_count,skipped_count,error_count,warning_count,status,undone_at,created_at&order=created_at.desc&limit=20`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
          )
        : Promise.resolve(null),
      activeEmployer && myRole === "propietario"
        ? listEmployerAuditLogs(activeEmployer.id, 60)
        : Promise.resolve([]),
    ])

    const metricsMap = new Map<string, { views: number; apply_clicks: number }>()
    if (metricsRes.status === "fulfilled" && metricsRes.value && metricsRes.value.ok) {
      const mRows = (await metricsRes.value.json()) as { offer_id: string; views: number; apply_clicks: number }[]
      if (Array.isArray(mRows)) {
        for (const m of mRows) metricsMap.set(m.offer_id, { views: m.views, apply_clicks: m.apply_clicks })
      }
    }

    let applications: Record<string, unknown>[] = []
    if (appsRes.status === "fulfilled" && appsRes.value && appsRes.value.ok) {
      const aRows = (await appsRes.value.json()) as Record<string, unknown>[]
      if (Array.isArray(aRows)) applications = aRows
    }

    const appCountByOffer = new Map<string, number>()
    for (const app of applications) {
      const oid = String(app.offer_id ?? "")
      if (oid) appCountByOffer.set(oid, (appCountByOffer.get(oid) ?? 0) + 1)
    }

    let atsConnections: Record<string, unknown>[] = []
    if (atsRes.status === "fulfilled" && atsRes.value && atsRes.value.ok) {
      const cRows = (await atsRes.value.json()) as Record<string, unknown>[]
      if (Array.isArray(cRows)) atsConnections = cRows
    }

    let companyNote: { comment: string; updated_at: string } | null = null
    if (noteRes.status === "fulfilled" && noteRes.value && noteRes.value.ok) {
      const nRows = (await noteRes.value.json()) as { comment: string; updated_at: string }[]
      if (Array.isArray(nRows) && nRows[0]) companyNote = nRows[0]
    }

    const enrichedOffers = offers.map((o) => {
      const m = metricsMap.get(o.id) ?? { views: 0, apply_clicks: 0 }
      return {
        ...o,
        views: m.views,
        apply_clicks: m.apply_clicks,
        direct_applications_count: appCountByOffer.get(o.id) ?? 0,
      }
    })

    let feeds: Record<string, unknown>[] = []
    if (feedsRes.status === "fulfilled" && feedsRes.value && feedsRes.value.ok) {
      const fRows = (await feedsRes.value.json()) as Record<string, unknown>[]
      if (Array.isArray(fRows)) feeds = fRows
    }

    let batches: Record<string, unknown>[] = []
    if (batchesRes.status === "fulfilled" && batchesRes.value && batchesRes.value.ok) {
      const bRows = (await batchesRes.value.json()) as Record<string, unknown>[]
      if (Array.isArray(bRows)) batches = bRows
    }

    const resolvedAuditLogs = auditLogs.status === "fulfilled" ? auditLogs.value : []

    return privateJson({
      ok: true,
      session: { email: session.email, companySlug: resolvedSlug, companyName: resolvedName },
      activeEmployer,
      companies: ctx.companies,
      myRole,
      permissions: myRole ? rolePermissions(myRole) : [],
      offers: enrichedOffers,
      applications,
      atsConnections,
      companyNote,
      feeds,
      batches,
      auditLogs: resolvedAuditLogs,
    })
  } catch {
    return privateJson({ message: "Error al cargar los datos del panel." }, 502)
  }
}

const editOfferSchema = z.object({
  action: z.literal("edit_offer"),
  offerId: z.string().trim().min(3).max(160),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(80).max(5000),
  comuna: z.string().trim().max(140).optional().default(""),
  modality: z.enum(modalities),
  schedule: z.enum(schedules),
  contract: z.enum(contracts),
  salaryMin: z.number().int().min(100_000).max(50_000_000).nullable().optional(),
  salaryMax: z.number().int().min(100_000).max(50_000_000).nullable().optional(),
})

const applicationStatuses = ["recibida", "en_revision", "entrevista", "descartada", "contratada"] as const

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("close_offer"), offerId: z.string().trim().min(3).max(160) }),
  z.object({ action: z.literal("renew_offer"), offerId: z.string().trim().min(3).max(160) }),
  editOfferSchema,
  z.object({
    action: z.literal("update_application_status"),
    applicationId: z.string().uuid(),
    status: z.enum(applicationStatuses),
  }),
  z.object({ action: z.literal("revoke_ats"), connectionId: z.string().uuid() }),
  z.object({
    action: z.literal("save_company_note"),
    comment: z.string().trim().max(1200),
    companyName: z.string().trim().min(1).max(160).optional(),
  }),
])

async function handleAction(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getSession()
  if (!session) {
    return privateJson({ message: "Sesión expirada. Inicia sesión nuevamente." }, 401)
  }

  const db = supabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const parsed = actionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Acción o datos inválidos." }, 400)
  }

  const data = parsed.data
  const domain = extractEmailDomain(session.email)
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  }

  if (data.action === "close_offer") {
    if (!domain) return privateJson({ message: "Dominio corporativo no válido." }, 403)
    const res = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(data.offerId)}&employer_email_domain=eq.${encodeURIComponent(domain)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ availability: "closed" }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!res.ok) return privateJson({ message: "No pudimos cerrar el aviso." }, 502)
    return privateJson({ ok: true, message: "Aviso marcado como cerrado." })
  }

  if (data.action === "renew_offer") {
    if (!domain) return privateJson({ message: "Dominio corporativo no válido." }, 403)
    const findRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(data.offerId)}&employer_email_domain=eq.${encodeURIComponent(domain)}&select=date_posted,moderation_status&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    const rows = findRes.ok ? ((await findRes.json()) as { date_posted: string; moderation_status: string | null }[]) : []
    const offer = rows[0]
    if (!offer) return privateJson({ message: "Aviso no encontrado." }, 404)

    const postedMs = Date.parse(offer.date_posted)
    const maxValidMs = (Number.isFinite(postedMs) ? postedMs : Date.now()) + 60 * 86_400_000
    const targetMs = Math.min(Date.now() + 30 * 86_400_000, maxValidMs)
    if (targetMs <= Date.now()) {
      return privateJson({ message: "Este aviso alcanzó el máximo de 60 días de vigencia. Publica uno nuevo." }, 400)
    }
    const newValidThrough = new Date(targetMs).toISOString().slice(0, 10)
    const patchBody: Record<string, unknown> = { valid_through: newValidThrough }
    if (offer.moderation_status === "approved") patchBody.availability = "active"

    const res = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(data.offerId)}&employer_email_domain=eq.${encodeURIComponent(domain)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify(patchBody),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!res.ok) return privateJson({ message: "No pudimos renovar el aviso." }, 502)
    return privateJson({ ok: true, valid_through: newValidThrough, message: `Vigencia extendida hasta ${newValidThrough}.` })
  }

  if (data.action === "edit_offer") {
    if (!domain) return privateJson({ message: "Dominio corporativo no válido." }, 403)
    if (data.salaryMin && data.salaryMax && data.salaryMin > data.salaryMax) {
      return privateJson({ message: "El sueldo mínimo no puede superar al máximo." }, 400)
    }
    const salary =
      data.salaryMin || data.salaryMax
        ? {
            min: data.salaryMin ?? undefined,
            max: data.salaryMax ?? undefined,
            currency: "CLP",
            period: "mes",
            basis: "liquido",
          }
        : null

    const res = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(data.offerId)}&employer_email_domain=eq.${encodeURIComponent(domain)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          title: plainText(data.title).slice(0, 180),
          description: plainText(data.description).slice(0, 5000),
          comuna: data.comuna ? plainText(data.comuna).slice(0, 140) : null,
          modality: data.modality,
          schedule: data.schedule,
          contract: data.contract,
          salary,
          moderation_status: "pending_review",
          availability: "pending",
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!res.ok) return privateJson({ message: "No pudimos actualizar el aviso." }, 502)
    return privateJson({
      ok: true,
      message: "Aviso actualizado. Pasó nuevamente a revisión de moderación (pending_review).",
    })
  }

  if (data.action === "update_application_status") {
    const offers = await fetchEmployerOffers(db, session)
    const slug = session.companySlug || (offers[0] ? slugifyCompany(offers[0].company) : null)
    if (!slug) return privateJson({ message: "No se pudo verificar la empresa de la sesión." }, 403)

    const findRes = await fetch(
      `${db.url}/rest/v1/miapoyo_direct_applications?id=eq.${encodeURIComponent(data.applicationId)}&company_slug=eq.${encodeURIComponent(slug)}&select=id,first_status_change_at&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    const rows = findRes.ok ? ((await findRes.json()) as { id: string; first_status_change_at: string | null }[]) : []
    const appRow = rows[0]
    if (!appRow) return privateJson({ message: "Postulación no encontrada." }, 404)

    const nowIso = new Date().toISOString()
    const patchBody: Record<string, unknown> = {
      status: data.status,
      updated_at: nowIso,
    }
    if (!appRow.first_status_change_at) {
      patchBody.first_status_change_at = nowIso
    }

    const res = await fetch(
      `${db.url}/rest/v1/miapoyo_direct_applications?id=eq.${encodeURIComponent(data.applicationId)}&company_slug=eq.${encodeURIComponent(slug)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify(patchBody),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!res.ok) return privateJson({ message: "No pudimos actualizar el estado de la postulación." }, 502)
    return privateJson({ ok: true, message: "Estado actualizado." })
  }

  if (data.action === "revoke_ats") {
    const res = await revokeAtsConnection(data.connectionId, session.email)
    if (!res.ok) return privateJson({ message: res.error ?? "No pudimos revocar la conexión." }, 400)
    return privateJson({ ok: true, message: "Conexión ATS revocada." })
  }

  if (data.action === "save_company_note") {
    const offers = await fetchEmployerOffers(db, session)
    const slug = session.companySlug || (offers[0] ? slugifyCompany(offers[0].company) : null)
    const companyName = data.companyName || offers[0]?.company || slug
    if (!slug || !companyName) {
      return privateJson({ message: "No se pudo determinar la empresa para guardar el comentario." }, 400)
    }

    const res = await fetch(`${db.url}/rest/v1/miapoyo_company_notes?on_conflict=company_slug`, {
      method: "POST",
      headers: {
        ...headers,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        company_slug: slug,
        company_name: plainText(companyName).slice(0, 160),
        comment: plainText(data.comment).slice(0, 1200),
        updated_by_email: session.email,
        updated_at: new Date().toISOString(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) return privateJson({ message: "No pudimos guardar el comentario de la empresa." }, 502)
    return privateJson({ ok: true, message: "Comentario público de la empresa guardado." })
  }

  return privateJson({ message: "Acción no soportada." }, 400)
}

export async function POST(request: Request) {
  return handleAction(request)
}

export async function PATCH(request: Request) {
  return handleAction(request)
}

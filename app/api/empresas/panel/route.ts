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
import { extractEmailDomain, isCorporateEmailDomain } from "@/lib/jobs/scam-filter"
import { listEmployerAuditLogs } from "@/lib/empresas/audit"
import { canRole, rolePermissions, type EmployerPermission } from "@/lib/empresas/roles"
import { getEmployerConfigLimits, resolveEmployerContext, type ResolvedEmployerContext } from "@/lib/empresas/store"

type Db = { url: string; key: string }

function supabaseAdminConfig(): Db | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

async function getSession(): Promise<EmployerSessionPayload | null> {
  const jar = await cookies()
  const raw = jar.get(EMPLOYER_SESSION_COOKIE)?.value
  return verifyEmployerSessionToken(raw)
}

/*
  Quien entra sin ser integrante de una empresa registrada (accedió con un aviso verificado o un ATS
  de su dominio) conserva el acceso de siempre a sus avisos y postulaciones, sin equipo ni talento.
*/
const LEGACY_PERMISSIONS: EmployerPermission[] = [
  "view_stats",
  "manage_offers",
  "view_applications",
  "update_applications",
  "manage_company",
]

interface Access {
  session: EmployerSessionPayload
  ctx: ResolvedEmployerContext
  /** Dominio del correo solo si es corporativo: un dominio gratuito (gmail, hotmail…) no da acceso a nada. */
  domain: string | null
  employerId: string | null
  permissions: EmployerPermission[]
}

async function resolveAccess(session: EmployerSessionPayload): Promise<Access> {
  const ctx = await resolveEmployerContext(session)
  const rawDomain = extractEmailDomain(session.email)
  const domain = rawDomain && isCorporateEmailDomain(rawDomain) ? rawDomain : null
  const role = ctx.activeMember?.role ?? null
  const suspended = ctx.activeEmployer?.status === "suspended"
  const permissions = suspended ? [] : role ? rolePermissions(role) : LEGACY_PERMISSIONS
  return { session, ctx, domain, employerId: ctx.activeEmployer?.id ?? null, permissions }
}

function can(access: Access, permission: EmployerPermission) {
  if (access.ctx.activeMember) return canRole(access.ctx.activeMember.role, permission) && access.permissions.includes(permission)
  return access.permissions.includes(permission)
}

function quoteList(values: string[]) {
  return values.map((v) => `"${v.replaceAll('"', "")}"`).join(",")
}

interface OfferRow {
  id: string
  title: string
  company: string
  comuna: string | null
  region_slug: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  salary: { min?: number; max?: number; currency?: string; period?: string; basis?: string } | null
  show_salary: boolean | null
  apply_mode: string | null
  url: string | null
  description: string
  skills: string[] | null
  availability: string
  workflow_status: string | null
  moderation_status: string | null
  moderation_reason: string | null
  date_posted: string
  valid_through: string | null
  renewal_count: number | null
  employer_id: string | null
  employer_email_domain: string | null
}

const OFFER_FIELDS =
  "id,title,company,comuna,region_slug,modality,schedule,contract,salary,show_salary,apply_mode,url,description,skills,availability,workflow_status,moderation_status,moderation_reason,date_posted,valid_through,renewal_count,employer_id,employer_email_domain"

/** Avisos de la empresa activa (por empresa registrada) y, si el correo es corporativo, los publicados con ese dominio. */
async function fetchEmployerOffers(db: Db, access: Access): Promise<OfferRow[]> {
  const scopes: string[] = []
  if (access.employerId) scopes.push(`employer_id.eq.${access.employerId}`)
  if (access.domain) scopes.push(`employer_email_domain.eq."${access.domain}"`)
  if (scopes.length === 0) return []

  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, Accept: "application/json" }
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?or=${encodeURIComponent(`(${scopes.join(",")})`)}&select=${OFFER_FIELDS}&order=date_posted.desc&limit=200`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
  )
  if (!res.ok) return []
  const rows = (await res.json()) as OfferRow[]
  return Array.isArray(rows) ? rows : []
}

function companySlugs(access: Access, offers: OfferRow[]) {
  const slugs = new Set<string>()
  if (access.ctx.activeEmployer?.slug) slugs.add(access.ctx.activeEmployer.slug)
  if (access.session.companySlug) slugs.add(access.session.companySlug)
  for (const offer of offers) {
    const slug = slugifyCompany(offer.company)
    if (slug) slugs.add(slug)
  }
  return [...slugs].slice(0, 12)
}

/** Postulaciones de la empresa: por ficha (slug) o porque llegaron a uno de sus avisos. */
function applicationsScope(slugs: string[], offerIds: string[]) {
  const parts: string[] = []
  if (slugs.length > 0) parts.push(`company_slug.in.(${quoteList(slugs)})`)
  if (offerIds.length > 0) parts.push(`offer_id.in.(${quoteList(offerIds.slice(0, 150))})`)
  return parts.length > 0 ? `or=${encodeURIComponent(`(${parts.join(",")})`)}` : null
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
    const access = await resolveAccess(session)
    const { ctx } = access
    const activeEmployer = ctx.activeEmployer
    const myRole = ctx.activeMember?.role ?? null
    const offers = await fetchEmployerOffers(db, access)
    const offerIds = offers.map((o) => o.id)
    const slugs = companySlugs(access, offers)
    const resolvedSlug = slugs[0] ?? null
    const resolvedName = activeEmployer?.name ?? offers[0]?.company ?? resolvedSlug ?? "Tu empresa"
    const appScope = can(access, "view_applications") ? applicationsScope(slugs, offerIds) : null

    const atsQuery = activeEmployer?.id
      ? `or=${encodeURIComponent(`(employer_id.eq.${activeEmployer.id},contact_email.eq."${session.email}")`)}`
      : `contact_email=eq.${encodeURIComponent(session.email)}`

    const [metricsRes, appsRes, atsRes, noteRes, feedsRes, batchesRes, auditLogs, memberPrefsRes] = await Promise.allSettled([
      offerIds.length > 0
        ? fetch(
            `${db.url}/rest/v1/miapoyo_offer_metrics?offer_id=in.(${encodeURIComponent(quoteList(offerIds))})&select=offer_id,views,apply_clicks,impressions,saves`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
          )
        : Promise.resolve(null),
      appScope
        ? fetch(
            `${db.url}/rest/v1/miapoyo_direct_applications?${appScope}&select=id,offer_id,company_slug,company_name,applicant_name,applicant_email,applicant_phone,cover_message,cv_payload,match_score,status,first_status_change_at,created_at&order=created_at.desc&limit=300`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
          )
        : Promise.resolve(null),
      fetch(
        `${db.url}/rest/v1/miapoyo_ats_connections?${atsQuery}&select=id,company_name,company_slug,provider,portal_slug_or_token,status,verified_at,revoked_at,created_at&order=created_at.desc&limit=20`,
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
      ctx.activeMember
        ? fetch(
            `${db.url}/rest/v1/miapoyo_employer_members?id=eq.${encodeURIComponent(ctx.activeMember.id)}&select=instant_application_email,daily_applications_digest&limit=1`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
          )
        : Promise.resolve(null),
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
    const limits = getEmployerConfigLimits()

    let notificationPrefs = {
      instantApplicationEmail: true,
      dailyApplicationsDigest: ctx.activeMember?.daily_applications_digest ?? true,
    }
    if (memberPrefsRes.status === "fulfilled" && memberPrefsRes.value && memberPrefsRes.value.ok) {
      const mRows = (await memberPrefsRes.value.json()) as Array<{
        instant_application_email?: boolean | null
        daily_applications_digest?: boolean | null
      }>
      if (mRows[0]) {
        notificationPrefs = {
          instantApplicationEmail: mRows[0].instant_application_email !== false,
          dailyApplicationsDigest: mRows[0].daily_applications_digest !== false,
        }
      }
    }

    return privateJson({
      ok: true,
      session: { email: session.email, companySlug: resolvedSlug, companyName: resolvedName },
      activeEmployer,
      companies: ctx.companies,
      myRole,
      permissions: access.permissions,
      notificationPrefs,
      limits: {
        offerTtlDays: limits.offerTtlDays,
        maxRenewals: limits.maxRenewals,
        unverifiedMaxOffers: limits.unverifiedMaxOffers,
      },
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
  z.object({
    action: z.literal("update_notification_prefs"),
    instantApplicationEmail: z.boolean().optional(),
    dailyApplicationsDigest: z.boolean().optional(),
  }),
])

const ACTION_PERMISSION: Record<z.infer<typeof actionSchema>["action"], EmployerPermission | null> = {
  close_offer: "manage_offers",
  renew_offer: "manage_offers",
  edit_offer: "manage_offers",
  update_application_status: "update_applications",
  revoke_ats: null,
  save_company_note: "manage_company",
  update_notification_prefs: null,
}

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
  const access = await resolveAccess(session)
  const needed = ACTION_PERMISSION[data.action]
  if (needed && !can(access, needed)) {
    return privateJson({ message: "Tu rol en la empresa no permite realizar esta acción." }, 403)
  }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  }

  // Toda acción sobre un aviso exige que el aviso pertenezca a la empresa o al dominio corporativo de la sesión.
  async function ownedOffer(offerId: string) {
    const offers = await fetchEmployerOffers(db!, access)
    return offers.find((o) => o.id === offerId) ?? null
  }

  async function patchOffer(offerId: string, body: Record<string, unknown>) {
    return fetch(`${db!.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(offerId)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
  }

  if (data.action === "close_offer") {
    const offer = await ownedOffer(data.offerId)
    if (!offer) return privateJson({ message: "Aviso no encontrado para tu empresa." }, 404)
    const res = await patchOffer(offer.id, { availability: "closed" })
    if (!res.ok) return privateJson({ message: "No pudimos cerrar el aviso." }, 502)
    return privateJson({ ok: true, message: "Aviso cerrado. Ya no recibe postulaciones." })
  }

  if (data.action === "renew_offer") {
    const offer = await ownedOffer(data.offerId)
    if (!offer) return privateJson({ message: "Aviso no encontrado para tu empresa." }, 404)

    const postedMs = Date.parse(offer.date_posted)
    const maxValidMs = (Number.isFinite(postedMs) ? postedMs : Date.now()) + 60 * 86_400_000
    const targetMs = Math.min(Date.now() + 30 * 86_400_000, maxValidMs)
    if (targetMs <= Date.now()) {
      return privateJson({ message: "Este aviso alcanzó el máximo de 60 días de vigencia. Publica uno nuevo." }, 400)
    }
    const newValidThrough = new Date(targetMs).toISOString().slice(0, 10)
    const patchBody: Record<string, unknown> = { valid_through: newValidThrough }
    if (offer.moderation_status === "approved") patchBody.availability = "active"

    const res = await patchOffer(offer.id, patchBody)
    if (!res.ok) return privateJson({ message: "No pudimos renovar el aviso." }, 502)
    return privateJson({ ok: true, valid_through: newValidThrough, message: `Vigencia extendida hasta el ${newValidThrough}.` })
  }

  if (data.action === "edit_offer") {
    const offer = await ownedOffer(data.offerId)
    if (!offer) return privateJson({ message: "Aviso no encontrado para tu empresa." }, 404)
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

    const res = await patchOffer(offer.id, {
      title: plainText(data.title).slice(0, 180),
      description: plainText(data.description).slice(0, 5000),
      comuna: data.comuna ? plainText(data.comuna).slice(0, 140) : null,
      modality: data.modality,
      schedule: data.schedule,
      contract: data.contract,
      salary,
      moderation_status: "pending_review",
      availability: "pending",
    })
    if (!res.ok) return privateJson({ message: "No pudimos actualizar el aviso." }, 502)
    return privateJson({
      ok: true,
      message: "Aviso actualizado. Vuelve a revisión antes de mostrarse otra vez.",
    })
  }

  if (data.action === "update_application_status") {
    const offers = await fetchEmployerOffers(db, access)
    const slugs = new Set(companySlugs(access, offers))
    const offerIds = new Set(offers.map((o) => o.id))

    const findRes = await fetch(
      `${db.url}/rest/v1/miapoyo_direct_applications?id=eq.${encodeURIComponent(data.applicationId)}&select=id,offer_id,company_slug,first_status_change_at&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    const rows = findRes.ok
      ? ((await findRes.json()) as { id: string; offer_id: string; company_slug: string; first_status_change_at: string | null }[])
      : []
    const appRow = rows[0]
    if (!appRow || !(slugs.has(appRow.company_slug) || offerIds.has(appRow.offer_id))) {
      return privateJson({ message: "Postulación no encontrada." }, 404)
    }

    const nowIso = new Date().toISOString()
    const patchBody: Record<string, unknown> = {
      status: data.status,
      updated_at: nowIso,
    }
    if (!appRow.first_status_change_at) {
      patchBody.first_status_change_at = nowIso
    }

    const res = await fetch(`${db.url}/rest/v1/miapoyo_direct_applications?id=eq.${encodeURIComponent(appRow.id)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(patchBody),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return privateJson({ message: "No pudimos actualizar el estado de la postulación." }, 502)
    return privateJson({ ok: true, message: "Estado actualizado." })
  }

  if (data.action === "revoke_ats") {
    const res = await revokeAtsConnection(data.connectionId, session.email)
    if (!res.ok) return privateJson({ message: res.error ?? "No pudimos revocar la conexión." }, 400)
    return privateJson({ ok: true, message: "Conexión ATS revocada." })
  }

  if (data.action === "save_company_note") {
    const offers = await fetchEmployerOffers(db, access)
    const slug = companySlugs(access, offers)[0] ?? null
    const companyName = access.ctx.activeEmployer?.name || data.companyName || offers[0]?.company || slug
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
    return privateJson({ ok: true, message: "Presentación pública de la empresa guardada." })
  }

  if (data.action === "update_notification_prefs") {
    const member = access.ctx.activeMember
    if (!member) {
      return privateJson({ message: "Necesitas estar registrado en el equipo de la empresa para cambiar esta preferencia." }, 403)
    }
    const patchBody: Record<string, boolean> = {}
    if (typeof data.instantApplicationEmail === "boolean") {
      patchBody.instant_application_email = data.instantApplicationEmail
    }
    if (typeof data.dailyApplicationsDigest === "boolean") {
      patchBody.daily_applications_digest = data.dailyApplicationsDigest
    }
    if (Object.keys(patchBody).length === 0) {
      return privateJson({ ok: true, message: "Sin cambios en preferencias." })
    }
    const res = await fetch(`${db.url}/rest/v1/miapoyo_employer_members?id=eq.${encodeURIComponent(member.id)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(patchBody),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return privateJson({ message: "No pudimos actualizar tus preferencias de notificación." }, 502)
    return privateJson({ ok: true, message: "Preferencias de notificación actualizadas." })
  }

  return privateJson({ message: "Acción no soportada." }, 400)
}

export async function POST(request: Request) {
  return handleAction(request)
}

export async function PATCH(request: Request) {
  return handleAction(request)
}

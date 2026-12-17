import { revalidatePath } from "next/cache"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { recordAuditLog } from "@/lib/empresas/audit"
import { recordEmployerEvent } from "@/lib/empresas/events"
import { validateDirectOfferPayload } from "@/lib/empresas/offer-validation"
import {
  getEmployerConfigLimits,
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { clearCatalogCache } from "@/lib/jobs/catalog"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { notifyGoogleIndexing } from "@/lib/seo/google-indexing"
import { siteConfig } from "@/lib/site"

const createOfferSchema = z.object({
  title: z.string().trim().min(4).max(140),
  description: z.string().trim().min(40).max(8000),
  comuna: z.string().trim().max(90).nullable().optional(),
  regionSlug: z.string().trim().max(60).nullable().optional(),
  modality: z.string().trim().max(40).optional(),
  schedule: z.string().trim().max(40).optional(),
  contract: z.string().trim().max(40).optional(),
  salaryMin: z.number().int().min(0).max(50_000_000).nullable().optional(),
  salaryMax: z.number().int().min(0).max(50_000_000).nullable().optional(),
  salaryBasis: z.enum(["liquido", "bruto"]).optional(),
  showSalary: z.boolean().optional().default(true),
  applyMode: z.enum(["internal", "external"]).optional().default("internal"),
  applyUrl: z.string().trim().max(500).nullable().optional(),
  externalRef: z.string().trim().max(120).nullable().optional(),
  requirements: z.array(z.string().trim().max(160)).max(15).optional(),
  skills: z.array(z.string().trim().max(60)).max(25).optional(),
  status: z.enum(["published", "draft"]).optional().default("published"),
})

export async function GET() {
  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión en el panel de empresas para continuar." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "view_stats")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    Accept: "application/json",
  }

  const filter = `employer_id=eq.${encodeURIComponent(check.employer.id)}`
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?${filter}&select=id,title,company,comuna,region_slug,modality,schedule,contract,salary,show_salary,apply_mode,url,external_ref,description,availability,workflow_status,moderation_status,moderation_reason,date_posted,valid_through,renewal_count,created_at&order=created_at.desc&limit=200`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
  )

  const offers = res.ok ? ((await res.json()) as Array<Record<string, unknown>>) : []
  const ids = offers.map((o) => String(o.id ?? "")).filter(Boolean)

  const metricsMap = new Map<string, { views: number; apply_clicks: number; impressions: number; saves: number }>()
  if (ids.length > 0) {
    const mRes = await fetch(
      `${db.url}/rest/v1/miapoyo_offer_metrics?offer_id=in.(${ids.map((id) => `"${id}"`).join(",")})&select=offer_id,views,apply_clicks,impressions,saves`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    if (mRes && mRes.ok) {
      const mRows = (await mRes.json()) as Array<{
        offer_id: string
        views: number
        apply_clicks: number
        impressions?: number
        saves?: number
      }>
      for (const m of mRows) {
        metricsMap.set(m.offer_id, {
          views: m.views ?? 0,
          apply_clicks: m.apply_clicks ?? 0,
          impressions: m.impressions ?? 0,
          saves: m.saves ?? 0,
        })
      }
    }
  }

  return privateJson({
    ok: true,
    employerId: check.employer.id,
    offers: offers.map((o) => {
      const id = String(o.id ?? "")
      const met = metricsMap.get(id) ?? { views: 0, apply_clicks: 0, impressions: 0, saves: 0 }
      return { ...o, ...met }
    }),
  })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión en el panel de empresas para continuar." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "manage_offers")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const employer = check.employer
  if (employer.status === "suspended") {
    return privateJson({ message: "Tu empresa se encuentra suspendida y no puede publicar avisos." }, 403)
  }

  const parsed = createOfferSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Revisa los campos del aviso." }, 400)
  }

  const limits = getEmployerConfigLimits()
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  }

  // Límite de avisos activos para empresas aún no verificadas
  if (employer.status !== "verified" && employer.status !== "trusted") {
    const countRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(employer.id)}&availability=eq.active&select=id`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    const activeRows = countRes && countRes.ok ? ((await countRes.json()) as Array<{ id: string }>) : []
    if (activeRows.length >= limits.unverifiedMaxOffers) {
      return privateJson(
        {
          message: `Mientras tu empresa está en verificación puedes mantener hasta ${limits.unverifiedMaxOffers} avisos activos.`,
        },
        409,
      )
    }
  }

  const payload = parsed.data
  const validation = validateDirectOfferPayload({
    title: payload.title,
    company: employer.name,
    description: payload.description,
    comuna: payload.comuna,
    regionSlug: payload.regionSlug,
    modality: payload.modality,
    schedule: payload.schedule,
    contract: payload.contract,
    salaryMin: payload.salaryMin,
    salaryMax: payload.salaryMax,
    salaryBasis: payload.salaryBasis,
    applyMode: payload.applyMode,
    applyUrl: payload.applyUrl,
    employerRut: employer.rut,
    emailDomain: employer.primary_domain,
    website: employer.website,
  })

  if (!validation.ok) {
    return privateJson({ message: validation.message }, 400)
  }

  const d = validation.data
  const isDraft = payload.status === "draft"
  const autoApproved =
    !isDraft &&
    (employer.status === "verified" || employer.status === "trusted" || employer.trust_tier === "trusted") &&
    d.scamDecision === "approve"

  const moderationStatus = isDraft ? "pending_review" : autoApproved ? "approved" : "pending_review"
  const workflowStatus = isDraft ? "draft" : autoApproved ? "published" : "pending_review"
  const availability = isDraft ? "closed" : autoApproved ? "active" : "closed"

  const today = new Date().toISOString().slice(0, 10)
  const validThrough = new Date(Date.now() + limits.offerTtlDays * 86_400_000).toISOString().slice(0, 10)

  const id = `dir_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  const canonicalUrl = d.applyMode === "external" && d.applyUrl ? d.applyUrl : `${siteConfig.url}/empleos/aviso/${id}`

  // Si trae external_ref, verificamos si ya existe en la empresa para actualizar en vez de duplicar
  if (payload.externalRef) {
    const existingRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(employer.id)}&external_ref=eq.${encodeURIComponent(payload.externalRef)}&select=id,availability,moderation_status,verified_employer&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    const existing =
      existingRes && existingRes.ok
        ? ((await existingRes.json()) as Array<{
            id: string
            availability: string | null
            moderation_status: string | null
            verified_employer: boolean | null
          }>)
        : []
    if (existing[0]?.id) {
      const existingOffer = existing[0]
      const wasLive =
        existingOffer.availability === "active" &&
        existingOffer.moderation_status === "approved" &&
        existingOffer.verified_employer === true

      await fetch(
        `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(existingOffer.id)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            title: d.title,
            description: d.description,
            comuna: d.comuna,
            region_slug: d.regionSlug,
            modality: d.modality,
            schedule: d.schedule,
            contract: d.contract,
            salary: d.salary,
            show_salary: payload.showSalary,
            apply_mode: d.applyMode,
            url: d.applyMode === "external" && d.applyUrl ? d.applyUrl : `${siteConfig.url}/empleos/aviso/${existingOffer.id}`,
            cargo_slug: d.cargoSlug,
            ciuo_code: d.ciuoCode,
            dedup_fingerprint: d.dedupFingerprint,
            workflow_status: workflowStatus,
            moderation_status: moderationStatus,
            availability,
            valid_through: validThrough,
            ...(autoApproved ? { verified_employer: true } : {}),
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        },
      )
      clearCatalogCache()
      revalidatePath("/empleos")
      revalidatePath(`/empleos/aviso/${existingOffer.id}`)

      if (autoApproved) {
        await notifyGoogleIndexing(canonicalOfferUrl(existingOffer.id, siteConfig.url), "URL_UPDATED").catch(() => undefined)
      } else if (wasLive) {
        await notifyGoogleIndexing(canonicalOfferUrl(existingOffer.id, siteConfig.url), "URL_DELETED").catch(() => undefined)
      }

      await recordEmployerEvent({
        employerId: employer.id,
        eventName: "employer_offer_created",
        mode: autoApproved ? "auto" : "manual",
        metadata: { offerId: existingOffer.id, updated: true },
      })
      if (!isDraft) {
        await recordEmployerEvent({
          employerId: employer.id,
          eventName: "employer_publish_submit",
          mode: autoApproved ? "auto" : "manual",
          metadata: { offerId: existingOffer.id },
        })
      }
      if (autoApproved) {
        await recordEmployerEvent({
          employerId: employer.id,
          eventName: "employer_offer_published",
          mode: "auto",
          metadata: { offerId: existingOffer.id },
        })
      }

      await recordAuditLog({
        employerId: employer.id,
        actorEmail: session.email,
        action: "offer_upserted",
        targetType: "offer",
        targetId: existingOffer.id,
        metadata: { externalRef: payload.externalRef, workflowStatus },
      })
      return privateJson({ ok: true, id: existingOffer.id, updated: true, workflowStatus, moderationStatus })
    }
  }

  const insertRes = await fetch(`${db.url}/rest/v1/miapoyo_curated_offers`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({
      id,
      employer_id: employer.id,
      source_id: "publicacion-directa",
      source_name: employer.name,
      title: d.title,
      company: employer.name,
      region_slug: d.regionSlug,
      comuna: d.comuna,
      modality: d.modality,
      schedule: d.schedule,
      contract: d.contract,
      salary: d.salary,
      show_salary: payload.showSalary,
      apply_mode: d.applyMode,
      external_ref: payload.externalRef ?? null,
      dedup_fingerprint: d.dedupFingerprint,
      cargo_slug: d.cargoSlug,
      ciuo_code: d.ciuoCode,
      description: d.description,
      requirements: payload.requirements ?? [],
      skills: payload.skills ?? [],
      url: canonicalUrl,
      date_posted: today,
      valid_through: validThrough,
      availability,
      workflow_status: workflowStatus,
      moderation_status: moderationStatus,
      moderation_reason: d.scamReasons.length > 0 ? d.scamReasons.join(" | ") : null,
      ...(autoApproved ? { verified_employer: true } : {}),
      employer_rut: employer.rut,
      employer_email_domain: employer.primary_domain,
      employer_website: employer.website,
      corporate_domain_match: Boolean(employer.primary_domain),
      rut_valid: Boolean(employer.rut),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })

  if (!insertRes.ok) {
    return privateJson({ message: "No pudimos guardar el aviso en este momento." }, 503)
  }

  clearCatalogCache()
  revalidatePath("/empleos")

  if (autoApproved) {
    await notifyGoogleIndexing(canonicalOfferUrl(id, siteConfig.url), "URL_UPDATED").catch(() => undefined)
  }

  await recordEmployerEvent({
    employerId: employer.id,
    eventName: "employer_offer_created",
    mode: autoApproved ? "auto" : "manual",
    metadata: { offerId: id },
  })
  if (!isDraft) {
    await recordEmployerEvent({
      employerId: employer.id,
      eventName: "employer_publish_submit",
      mode: autoApproved ? "auto" : "manual",
      metadata: { offerId: id },
    })
  }
  if (autoApproved) {
    await recordEmployerEvent({
      employerId: employer.id,
      eventName: "employer_offer_published",
      mode: "auto",
      metadata: { offerId: id },
    })
  }

  await recordAuditLog({
    employerId: employer.id,
    actorEmail: session.email,
    action: "offer_created",
    targetType: "offer",
    targetId: id,
    metadata: { title: d.title, workflowStatus, moderationStatus, applyMode: d.applyMode },
  })

  return privateJson(
    {
      ok: true,
      id,
      workflowStatus,
      moderationStatus,
      validThrough,
      message: autoApproved
        ? "Aviso publicado correctamente."
        : isDraft
          ? "Borrador guardado en tu panel."
          : "Aviso guardado y enviado a moderación.",
    },
    201,
  )
}

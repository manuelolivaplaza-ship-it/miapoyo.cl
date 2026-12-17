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

const patchOfferSchema = z.object({
  action: z.enum(["edit", "pause", "publish", "close_filled", "renew"]),
  title: z.string().trim().min(4).max(140).optional(),
  description: z.string().trim().min(40).max(8000).optional(),
  comuna: z.string().trim().max(90).nullable().optional(),
  regionSlug: z.string().trim().max(60).nullable().optional(),
  modality: z.string().trim().max(40).optional(),
  schedule: z.string().trim().max(40).optional(),
  contract: z.string().trim().max(40).optional(),
  salaryMin: z.number().int().min(0).max(50_000_000).nullable().optional(),
  salaryMax: z.number().int().min(0).max(50_000_000).nullable().optional(),
  salaryBasis: z.enum(["liquido", "bruto"]).optional(),
  showSalary: z.boolean().optional(),
  applyMode: z.enum(["internal", "external"]).optional(),
  applyUrl: z.string().trim().max(500).nullable().optional(),
})

interface ExistingOfferRow {
  id: string
  employer_id: string | null
  title: string
  company: string
  description: string
  comuna: string | null
  region_slug: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  availability: string
  workflow_status: string | null
  moderation_status: string | null
  renewal_count: number | null
  valid_through: string | null
  source_id: string | null
  verified_employer: boolean | null
}

function hadPublishedJobPosting(offer: ExistingOfferRow): boolean {
  return (
    offer.availability === "active" &&
    offer.moderation_status === "approved" &&
    offer.verified_employer === true &&
    (offer.source_id === "publicacion-directa" || offer.source_id === "miapoyo")
  )
}

async function fetchOwnedOffer(
  db: { url: string; key: string },
  id: string,
  employerId: string,
): Promise<ExistingOfferRow | null> {
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(id)}&employer_id=eq.${encodeURIComponent(employerId)}&select=id,employer_id,title,company,description,comuna,region_slug,modality,schedule,contract,availability,workflow_status,moderation_status,renewal_count,valid_through,source_id,verified_employer&limit=1`,
    {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => null)
  if (!res || !res.ok) return null
  const rows = (await res.json()) as ExistingOfferRow[]
  return rows[0] ?? null
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para editar avisos." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const { id } = await context.params
  const body = patchOfferSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return privateJson({ message: body.error.issues[0]?.message ?? "Acción inválida." }, 400)
  }

  const check = requireEmployerPermission(ctx, "manage_offers")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const offer = await fetchOwnedOffer(db, id, check.employer.id)
  if (!offer) {
    return privateJson({ message: "Aviso no encontrado para esta empresa." }, 404)
  }

  const limits = getEmployerConfigLimits()
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
  }

  let updatePayload: Record<string, unknown> = {}
  const action = body.data.action
  const hadJobPosting = hadPublishedJobPosting(offer)
  let indexingAction: "URL_UPDATED" | "URL_DELETED" | null = null
  let publishedNow = false

  if (action === "pause") {
    updatePayload = { workflow_status: "paused", availability: "closed" }
    if (hadJobPosting) indexingAction = "URL_DELETED"
  } else if (action === "close_filled") {
    updatePayload = { workflow_status: "closed", availability: "closed", closed_reason: "filled" }
    if (hadJobPosting) indexingAction = "URL_DELETED"
  } else if (action === "publish") {
    // Empresa verificada con aviso aprobado: vuelve a estar visible. En otro caso, el aviso pasa a revisión.
    // Un borrador de una empresa verificada pasa el mismo filtro anti-estafa que un aviso nuevo.
    const trustedEmployer =
      check.employer.status === "verified" || check.employer.status === "trusted" || check.employer.trust_tier === "trusted"
    const draftPassesFilter =
      trustedEmployer &&
      offer.workflow_status === "draft" &&
      (() => {
        const v = validateDirectOfferPayload({
          title: offer.title,
          company: check.employer.name,
          description: offer.description,
          comuna: offer.comuna,
          regionSlug: offer.region_slug,
          modality: offer.modality,
          schedule: offer.schedule,
          contract: offer.contract,
          employerRut: check.employer.rut,
          emailDomain: check.employer.primary_domain,
          website: check.employer.website,
        })
        return v.ok && v.data.scamDecision === "approve"
      })()
    const canGoLive = trustedEmployer && (offer.moderation_status === "approved" || draftPassesFilter)
    updatePayload = canGoLive && draftPassesFilter
      ? { workflow_status: "published", moderation_status: "approved", availability: "active", verified_employer: true }
      : canGoLive
      ? { workflow_status: "published", availability: "active", verified_employer: true }
      : { workflow_status: "pending_review", moderation_status: "pending_review", availability: "closed" }
    if (canGoLive) {
      indexingAction = "URL_UPDATED"
      publishedNow = true
    }
  } else if (action === "renew") {
    const currentCount = offer.renewal_count ?? 0
    if (currentCount >= limits.maxRenewals) {
      return privateJson({ message: `Este aviso alcanzó el máximo de ${limits.maxRenewals} renovación(es).` }, 409)
    }
    const newValid = new Date(Date.now() + limits.offerTtlDays * 86_400_000).toISOString().slice(0, 10)
    updatePayload = {
      valid_through: newValid,
      renewal_count: currentCount + 1,
      reminder_7d_sent_at: null,
      reminder_2d_sent_at: null,
      workflow_status: offer.moderation_status === "approved" ? "published" : offer.workflow_status,
      availability: offer.moderation_status === "approved" ? "active" : offer.availability,
    }
    if (offer.moderation_status === "approved" && (offer.verified_employer === true || check.employer.status === "verified" || check.employer.status === "trusted")) {
      indexingAction = "URL_UPDATED"
    }
  } else if (action === "edit") {
    const validation = validateDirectOfferPayload({
      title: body.data.title ?? offer.title,
      company: check.employer.name,
      description: body.data.description ?? offer.description,
      comuna: body.data.comuna !== undefined ? body.data.comuna : offer.comuna,
      regionSlug: body.data.regionSlug !== undefined ? body.data.regionSlug : offer.region_slug,
      modality: body.data.modality ?? offer.modality,
      schedule: body.data.schedule ?? offer.schedule,
      contract: body.data.contract ?? offer.contract,
      salaryMin: body.data.salaryMin,
      salaryMax: body.data.salaryMax,
      salaryBasis: body.data.salaryBasis,
      applyMode: body.data.applyMode,
      applyUrl: body.data.applyUrl,
      employerRut: check.employer.rut,
      emailDomain: check.employer.primary_domain,
      website: check.employer.website,
    })
    if (!validation.ok) {
      return privateJson({ message: validation.message }, 400)
    }
    const d = validation.data
    updatePayload = {
      title: d.title,
      description: d.description,
      comuna: d.comuna,
      region_slug: d.regionSlug,
      modality: d.modality,
      schedule: d.schedule,
      contract: d.contract,
      salary: d.salary,
      ...(body.data.showSalary !== undefined ? { show_salary: body.data.showSalary } : {}),
      apply_mode: d.applyMode,
      ...(d.applyMode === "external" && d.applyUrl ? { url: d.applyUrl } : {}),
      cargo_slug: d.cargoSlug,
      ciuo_code: d.ciuoCode,
      dedup_fingerprint: d.dedupFingerprint,
    }
    // Un cambio de una empresa sin verificar, o con señales de riesgo, vuelve a revisión antes de mostrarse.
    const trustedEmployer =
      check.employer.status === "verified" || check.employer.status === "trusted" || check.employer.trust_tier === "trusted"
    const wasLive = offer.availability === "active" || offer.workflow_status === "published"
    if (wasLive && (!trustedEmployer || d.scamDecision !== "approve")) {
      updatePayload = {
        ...updatePayload,
        workflow_status: "pending_review",
        moderation_status: "pending_review",
        availability: "closed",
        moderation_reason: d.scamReasons.length > 0 ? d.scamReasons.join(" | ") : null,
      }
      if (hadJobPosting) indexingAction = "URL_DELETED"
    } else if (wasLive && trustedEmployer && d.scamDecision === "approve" && offer.moderation_status === "approved") {
      indexingAction = "URL_UPDATED"
    }
  }

  const patchRes = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(id)}&employer_id=eq.${encodeURIComponent(check.employer.id)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify(updatePayload),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  )

  if (!patchRes.ok) {
    return privateJson({ message: "No pudimos actualizar el aviso." }, 503)
  }

  clearCatalogCache()
  revalidatePath("/empleos")
  revalidatePath(`/empleos/aviso/${id}`)

  if (indexingAction) {
    await notifyGoogleIndexing(canonicalOfferUrl(id, siteConfig.url), indexingAction).catch(() => undefined)
  }
  if (publishedNow) {
    await recordEmployerEvent({
      employerId: check.employer.id,
      eventName: "employer_offer_published",
      mode: "auto",
      metadata: { offerId: id },
    })
  }

  await recordAuditLog({
    employerId: check.employer.id,
    actorEmail: session.email,
    action: `offer_${action}`,
    targetType: "offer",
    targetId: id,
    metadata: updatePayload,
  })

  return privateJson({ ok: true, id, action, updated: updatePayload })
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para cerrar avisos." }, 401)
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

  const { id } = await context.params
  const offer = await fetchOwnedOffer(db, id, check.employer.id)
  if (!offer) {
    return privateJson({ message: "Aviso no encontrado." }, 404)
  }

  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(id)}&employer_id=eq.${encodeURIComponent(check.employer.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ workflow_status: "closed", availability: "closed" }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  )

  if (!res.ok) {
    return privateJson({ message: "No pudimos cerrar el aviso." }, 503)
  }

  clearCatalogCache()
  revalidatePath("/empleos")
  revalidatePath(`/empleos/aviso/${id}`)

  if (hadPublishedJobPosting(offer)) {
    await notifyGoogleIndexing(canonicalOfferUrl(id, siteConfig.url), "URL_DELETED").catch(() => undefined)
  }

  await recordAuditLog({
    employerId: check.employer.id,
    actorEmail: session.email,
    action: "offer_deleted",
    targetType: "offer",
    targetId: id,
  })

  return privateJson({ ok: true, id, closed: true })
}

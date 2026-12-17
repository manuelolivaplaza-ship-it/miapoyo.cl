import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireAdmin } from "@/lib/account/admin"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { recordAuditLog } from "@/lib/empresas/audit"
import { recordEmployerEvent } from "@/lib/empresas/events"
import { getEmployerConfigLimits } from "@/lib/empresas/store"
import { clearCatalogCache } from "@/lib/jobs/catalog"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { detectScamSignals } from "@/lib/jobs/moderation"
import { notifyGoogleIndexing } from "@/lib/seo/google-indexing"
import { siteConfig } from "@/lib/site"

interface RawOfferRow {
  id: string
  title: string
  company: string
  region_slug: string | null
  comuna: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  salary: { min?: number; max?: number; currency?: string; period?: string; basis?: string } | null
  description: string
  url: string
  date_posted: string
  created_at?: string
  availability: string
  moderation_status: string
  moderation_reason: string | null
  moderated_by: string | null
  moderated_at: string | null
  verified_at: string | null
  employer_rut: string | null
  employer_email_domain: string | null
  employer_website: string | null
  corporate_domain_match: boolean
  rut_valid: boolean
}

const actionSchema = z.object({
  id: z.string().trim().min(3).max(160),
  action: z.enum(["approve", "reject", "request_changes", "verify_employer", "suspend_employer"]),
  reason: z.string().trim().max(600).optional().default(""),
})

async function resolveAdmin(): Promise<{ ok: true; email: string } | { ok: false; response: Response }> {
  const res = (await requireAdmin()) as unknown
  if (!res) {
    return { ok: false, response: privateJson({ message: "Acceso restringido a administradores." }, 403) }
  }
  if (res instanceof Response) {
    return { ok: false, response: res }
  }
  if (typeof res === "object" && res !== null) {
    const obj = res as {
      error?: Response
      ok?: boolean
      user?: { email?: string | null; id?: string }
      email?: string | null
    }
    if (obj.error instanceof Response) {
      return { ok: false, response: obj.error }
    }
    if (obj.ok === false) {
      return { ok: false, response: privateJson({ message: "Acceso restringido a administradores." }, 403) }
    }
    const email = obj.user?.email ?? obj.email ?? "admin"
    return { ok: true, email }
  }
  return { ok: false, response: privateJson({ message: "Acceso restringido a administradores." }, 403) }
}

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return { base: url.replace(/\/+$/, ""), key }
}

export async function GET() {
  const admin = await resolveAdmin()
  if (!admin.ok) return admin.response

  const sb = supabaseConfig()
  if (!sb) {
    return privateJson({ message: "Supabase no configurado en este entorno." }, 503)
  }

  try {
    const selectCols = [
      "id",
      "title",
      "company",
      "region_slug",
      "comuna",
      "modality",
      "schedule",
      "contract",
      "salary",
      "description",
      "url",
      "date_posted",
      "created_at",
      "availability",
      "moderation_status",
      "moderation_reason",
      "moderated_by",
      "moderated_at",
      "verified_at",
      "employer_rut",
      "employer_email_domain",
      "employer_website",
      "corporate_domain_match",
      "rut_valid",
    ].join(",")

    const endpoint = `${sb.base}/rest/v1/miapoyo_curated_offers?moderation_status=in.(pending_review,approved,rejected,changes_requested)&select=${selectCols}&order=created_at.desc&limit=60`
    const [offersRes, employersRes] = await Promise.all([
      fetch(endpoint, {
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }),
      fetch(
        `${sb.base}/rest/v1/miapoyo_employers?select=id,slug,name,rut,primary_domain,website,status,trust_tier,approved_offers_count,created_at&order=created_at.desc&limit=60`,
        {
          headers: {
            apikey: sb.key,
            Authorization: `Bearer ${sb.key}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        },
      ).catch(() => null),
    ])

    const res = offersRes
    const employers = employersRes && employersRes.ok ? await employersRes.json() : []

    if (!res.ok) {
      return privateJson({ message: "No pudimos cargar la cola de moderación." }, 502)
    }

    const rows = (await res.json()) as RawOfferRow[]
    const enriched = rows.map((row, idx) => {
      const otherTitles = rows.filter((_, j) => j !== idx).map((r) => `${r.company} ${r.title}`)
      const signals = detectScamSignals({
        title: row.title,
        description: row.description,
        company: row.company,
        email: row.employer_email_domain ? `contacto@${row.employer_email_domain}` : "desconocido@gmail.com",
        rut: row.employer_rut ?? "",
        companyWebsite: row.employer_website ?? undefined,
        salary: row.salary
          ? {
              min: row.salary.min,
              max: row.salary.max,
              currency: row.salary.currency ?? "CLP",
              period: "mes",
              basis: row.salary.basis === "bruto" ? "bruto" : "liquido",
            }
          : undefined,
        schedule: row.schedule ?? undefined,
        existingTitles: otherTitles,
      })

      return {
        ...row,
        signals: {
          ...signals,
          corporateDomainMatch: row.corporate_domain_match || signals.corporateDomainMatch,
          rutValid: row.rut_valid || signals.rutValid,
        },
      }
    })

    return privateJson({
      ok: true,
      offers: enriched,
      employers: Array.isArray(employers) ? employers : [],
    })
  } catch {
    return privateJson({ message: "Error de conexión al consultar ofertas." }, 502)
  }
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const admin = await resolveAdmin()
  if (!admin.ok) return admin.response

  const parsed = actionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Datos de moderación inválidos." }, 400)
  }

  const { id, action, reason } = parsed.data
  if ((action === "reject" || action === "request_changes" || action === "suspend_employer") && reason.length < 5) {
    return privateJson({ message: "Ingresa un motivo claro (al menos 5 caracteres)." }, 400)
  }

  const sb = supabaseConfig()
  if (!sb) {
    return privateJson({ message: "Supabase no configurado en este entorno." }, 503)
  }

  const nowIso = new Date().toISOString()

  if (action === "verify_employer" || action === "suspend_employer") {
    const isSuspend = action === "suspend_employer"
    const empPatch = isSuspend
      ? { status: "suspended", suspended_at: nowIso }
      : {
          status: "verified",
          suspended_at: null,
          verified_mode: "manual",
          verified_at: nowIso,
          verification_rule: "admin_manual",
          verification_reason: "Aprobada manualmente por moderación",
        }

    let empRes = await fetch(`${sb.base}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(empPatch),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!empRes.ok && !isSuspend) {
      empRes = await fetch(`${sb.base}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "verified", suspended_at: null }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      })
    }

    if (!empRes.ok) {
      return privateJson({ message: "No pudimos actualizar el estado de la empresa." }, 502)
    }

    if (isSuspend) {
      // Notificar a Google SOLO avisos directos del panel que tenían JobPosting (aprobados, verificados y activos)
      const activeRes = await fetch(
        `${sb.base}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(id)}&availability=eq.active&moderation_status=eq.approved&verified_employer=eq.true&source_id=in.(publicacion-directa,miapoyo)&select=id`,
        {
          headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        },
      ).catch(() => null)
      const activeOffers = activeRes && activeRes.ok ? ((await activeRes.json()) as Array<{ id: string }>) : []

      await fetch(`${sb.base}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ availability: "closed", workflow_status: "closed", moderation_reason: reason }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }).catch(() => undefined)

      for (const offer of activeOffers.slice(0, 50)) {
        await notifyGoogleIndexing(canonicalOfferUrl(offer.id, siteConfig.url), "URL_DELETED").catch(() => undefined)
      }
      clearCatalogCache()
      revalidatePath("/empleos")
    }

    await recordAuditLog({
      employerId: id,
      actorEmail: admin.email,
      action: isSuspend ? "admin_employer_suspended" : "admin_employer_verified",
      targetType: "employer",
      targetId: id,
      metadata: isSuspend ? { reason: reason || null } : { reason: reason || null, rule: "admin_manual" },
    })

    if (!isSuspend) {
      await recordEmployerEvent({
        employerId: id,
        eventName: "employer_verified",
        mode: "manual",
      })
    }

    return privateJson({ ok: true, id, moderation_status: empPatch.status })
  }

  const patch =
    action === "approve"
      ? {
          availability: "active",
          workflow_status: "published",
          verified_employer: true,
          last_verified_at: nowIso,
          moderation_status: "approved",
          moderation_reason: null,
          moderated_at: nowIso,
          moderated_by: admin.email,
        }
      : action === "reject"
        ? {
            availability: "inactive",
            workflow_status: "closed",
            moderation_status: "rejected",
            moderation_reason: reason,
            moderated_at: nowIso,
            moderated_by: admin.email,
          }
        : {
            availability: "pending",
            moderation_status: "changes_requested",
            moderation_reason: reason,
            moderated_at: nowIso,
            moderated_by: admin.email,
          }

  try {
    const prevMetaRes = await fetch(
      `${sb.base}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(id)}&select=employer_id,source_id,availability,moderation_status&limit=1`,
      {
        headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      },
    ).catch(() => null)
    const offerMeta =
      prevMetaRes && prevMetaRes.ok
        ? ((await prevMetaRes.json()) as Array<{
            employer_id: string | null
            source_id: string | null
            availability: string | null
            moderation_status: string | null
          }>)[0]
        : null

    const patchUrl = `${sb.base}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(id)}`
    const res = await fetch(patchUrl, {
      method: "PATCH",
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(patch),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      return privateJson({ message: "No pudimos actualizar el estado del aviso." }, 502)
    }

    const offerUrl = canonicalOfferUrl(id, siteConfig.url)
    let indexingResult: { ok: boolean; skipped: boolean } = { ok: false, skipped: true }

    const isDirectPanelOffer =
      offerMeta?.source_id === "publicacion-directa" || offerMeta?.source_id === "miapoyo"
    const wasLive = offerMeta?.availability === "active" && offerMeta?.moderation_status === "approved"

    if (action === "approve") {
      // Auto-promoción de trust_tier si supera el umbral de avisos aprobados
      if (offerMeta?.employer_id) {
        const empRes = await fetch(
          `${sb.base}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(offerMeta.employer_id)}&select=id,approved_offers_count,trust_tier,status&limit=1`,
          {
            headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          },
        ).catch(() => null)
        const emp = empRes && empRes.ok
          ? ((await empRes.json()) as Array<{ id: string; approved_offers_count: number; trust_tier: string; status: string }>)[0]
          : null
        if (emp) {
          const nextCount = (emp.approved_offers_count ?? 0) + 1
          const { trustMinApproved } = getEmployerConfigLimits()
          const nextTier =
            (emp.status === "verified" || emp.status === "trusted") && nextCount >= trustMinApproved
              ? "trusted"
              : emp.trust_tier
          await fetch(`${sb.base}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(emp.id)}`, {
            method: "PATCH",
            headers: {
              apikey: sb.key,
              Authorization: `Bearer ${sb.key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ approved_offers_count: nextCount, trust_tier: nextTier }),
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          }).catch(() => undefined)
        }
      }

      clearCatalogCache()
      if (isDirectPanelOffer) {
        indexingResult = await notifyGoogleIndexing(offerUrl, "URL_UPDATED")
      }
      revalidatePath("/empleos")
      revalidatePath(`/empleos/aviso/${id}`)
    } else if (action === "reject") {
      clearCatalogCache()
      if (isDirectPanelOffer) {
        indexingResult = await notifyGoogleIndexing(offerUrl, "URL_DELETED")
      }
      revalidatePath("/empleos")
    } else if (action === "request_changes") {
      clearCatalogCache()
      if (isDirectPanelOffer && wasLive) {
        indexingResult = await notifyGoogleIndexing(offerUrl, "URL_DELETED")
      }
      revalidatePath("/empleos")
      revalidatePath(`/empleos/aviso/${id}`)
    }

    return privateJson({
      ok: true,
      id,
      moderation_status: patch.moderation_status,
      indexing: indexingResult,
    })
  } catch {
    return privateJson({ message: "Error de conexión al moderar el aviso." }, 502)
  }
}

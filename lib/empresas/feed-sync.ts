import "server-only"

import { revalidatePath } from "next/cache"
import { clearCatalogCache } from "@/lib/jobs/catalog"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { safeFetchPublicHttps } from "@/lib/security/ssrf"
import { notifyGoogleIndexing } from "@/lib/seo/google-indexing"
import { siteConfig } from "@/lib/site"
import { recordAuditLog } from "./audit"
import { validateDirectOfferPayload } from "./offer-validation"
import { getEmployerConfigLimits, getSupabaseAdminConfig, type EmployerRecord } from "./store"

export interface EmployerFeedRow {
  id: string
  employer_id: string
  feed_url: string
  format: "json" | "xml"
  status: "active" | "paused" | "error"
  rights_accepted: boolean
  rights_version: string
  last_synced_at: string | null
  last_result: string | null
  last_error: string | null
  offers_active_count: number
}

interface RawFeedItem {
  externalRef?: string
  title?: string
  description?: string
  comuna?: string
  region?: string
  modality?: string
  schedule?: string
  contract?: string
  salaryMin?: number
  salaryMax?: number
  applyMode?: "internal" | "external"
  applyUrl?: string
}

function extractXmlTag(block: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i")
  const m = block.match(re)
  if (!m) return undefined
  return m[1]
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&")
    .trim()
}

export function parseFeedItems(text: string, formatHint?: "json" | "xml"): RawFeedItem[] {
  const trimmed = text.trim()
  const isXml = formatHint === "xml" || trimmed.startsWith("<")

  if (isXml) {
    if (/<!DOCTYPE/i.test(trimmed) || /<!ENTITY/i.test(trimmed)) {
      throw new Error("El feed XML contiene declaraciones DOCTYPE/ENTITY no permitidas.")
    }
    const items: RawFeedItem[] = []
    const blocks = [...trimmed.matchAll(/<(?:job|offer|item|vacante)\b[^>]*>([\s\S]*?)<\/(?:job|offer|item|vacante)>/gi)]
    for (const b of blocks.slice(0, 500)) {
      const inner = b[1] ?? ""
      const sMin = Number(extractXmlTag(inner, "salary_min") ?? extractXmlTag(inner, "sueldo_min") ?? "")
      const sMax = Number(extractXmlTag(inner, "salary_max") ?? extractXmlTag(inner, "sueldo_max") ?? "")
      const applyUrl = extractXmlTag(inner, "apply_url") ?? extractXmlTag(inner, "url") ?? extractXmlTag(inner, "link")
      items.push({
        externalRef: extractXmlTag(inner, "external_ref") ?? extractXmlTag(inner, "id") ?? extractXmlTag(inner, "referencia"),
        title: extractXmlTag(inner, "title") ?? extractXmlTag(inner, "titulo") ?? extractXmlTag(inner, "cargo"),
        description: extractXmlTag(inner, "description") ?? extractXmlTag(inner, "descripcion"),
        comuna: extractXmlTag(inner, "comuna") ?? extractXmlTag(inner, "city"),
        region: extractXmlTag(inner, "region"),
        modality: extractXmlTag(inner, "modality") ?? extractXmlTag(inner, "modalidad"),
        schedule: extractXmlTag(inner, "schedule") ?? extractXmlTag(inner, "jornada"),
        contract: extractXmlTag(inner, "contract") ?? extractXmlTag(inner, "contrato"),
        salaryMin: Number.isFinite(sMin) && sMin > 0 ? sMin : undefined,
        salaryMax: Number.isFinite(sMax) && sMax > 0 ? sMax : undefined,
        applyMode: applyUrl ? "external" : "internal",
        applyUrl,
      })
    }
    return items
  }

  const parsed = JSON.parse(trimmed) as unknown
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object"
      ? ((parsed as { jobs?: unknown[]; offers?: unknown[]; items?: unknown[] }).jobs ??
        (parsed as { offers?: unknown[] }).offers ??
        (parsed as { items?: unknown[] }).items ??
        [])
      : []

  if (!Array.isArray(arr)) return []
  return arr.slice(0, 500).map((entry) => {
    const obj = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>
    const sMin = Number(obj.salaryMin ?? obj.salary_min ?? obj.sueldo_min)
    const sMax = Number(obj.salaryMax ?? obj.salary_max ?? obj.sueldo_max)
    const applyUrl = typeof (obj.applyUrl ?? obj.apply_url ?? obj.url) === "string"
      ? String(obj.applyUrl ?? obj.apply_url ?? obj.url)
      : undefined
    return {
      externalRef: typeof (obj.externalRef ?? obj.external_ref ?? obj.id) === "string"
        ? String(obj.externalRef ?? obj.external_ref ?? obj.id)
        : undefined,
      title: typeof (obj.title ?? obj.titulo) === "string" ? String(obj.title ?? obj.titulo) : undefined,
      description: typeof (obj.description ?? obj.descripcion) === "string"
        ? String(obj.description ?? obj.descripcion)
        : undefined,
      comuna: typeof (obj.comuna ?? obj.city) === "string" ? String(obj.comuna ?? obj.city) : undefined,
      region: typeof obj.region === "string" ? obj.region : undefined,
      modality: typeof (obj.modality ?? obj.modalidad) === "string" ? String(obj.modality ?? obj.modalidad) : undefined,
      schedule: typeof (obj.schedule ?? obj.jornada) === "string" ? String(obj.schedule ?? obj.jornada) : undefined,
      contract: typeof (obj.contract ?? obj.contrato) === "string" ? String(obj.contract ?? obj.contrato) : undefined,
      salaryMin: Number.isFinite(sMin) && sMin > 0 ? sMin : undefined,
      salaryMax: Number.isFinite(sMax) && sMax > 0 ? sMax : undefined,
      applyMode: applyUrl ? "external" : "internal",
      applyUrl,
    }
  })
}

export async function syncEmployerFeed(params: {
  feed: EmployerFeedRow
  employer: EmployerRecord
  actorEmail?: string
}): Promise<{ ok: boolean; syncedCount: number; closedCount: number; message: string }> {
  const db = getSupabaseAdminConfig()
  if (!db) return { ok: false, syncedCount: 0, closedCount: 0, message: "Base de datos no configurada." }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
  }

  try {
    const fetched = await safeFetchPublicHttps(params.feed.feed_url)
    const items = parseFeedItems(fetched.text, params.feed.format)
    const limits = getEmployerConfigLimits()
    const today = new Date().toISOString().slice(0, 10)
    const validThrough = new Date(Date.now() + limits.offerTtlDays * 86_400_000).toISOString().slice(0, 10)
    const autoApproved =
      params.employer.status === "verified" || params.employer.status === "trusted" || params.employer.trust_tier === "trusted"

    const activeRefs = new Set<string>()
    let syncedCount = 0

    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (!item.title || !item.description) continue
      const validation = validateDirectOfferPayload({
        title: item.title,
        company: params.employer.name,
        description: item.description,
        comuna: item.comuna,
        regionSlug: item.region,
        modality: item.modality,
        schedule: item.schedule,
        contract: item.contract,
        salaryMin: item.salaryMin,
        salaryMax: item.salaryMax,
        applyMode: item.applyMode,
        applyUrl: item.applyUrl,
        employerRut: params.employer.rut,
        emailDomain: params.employer.primary_domain,
        website: params.employer.website,
      })
      if (!validation.ok) continue

      const d = validation.data
      const extRef = (item.externalRef || d.dedupFingerprint).slice(0, 120)
      activeRefs.add(extRef)

      const existingRes = await fetch(
        `${db.url}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(params.employer.id)}&external_ref=eq.${encodeURIComponent(extRef)}&select=id&limit=1`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      ).catch(() => null)
      const existing = existingRes && existingRes.ok ? ((await existingRes.json()) as Array<{ id: string }>) : []

      if (existing[0]?.id) {
        const patchRes = await fetch(`${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(existing[0].id)}`, {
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
            apply_mode: d.applyMode,
            url: d.applyMode === "external" && d.applyUrl ? d.applyUrl : `${siteConfig.url}/empleos/aviso/${existing[0].id}`,
            cargo_slug: d.cargoSlug,
            ciuo_code: d.ciuoCode,
            dedup_fingerprint: d.dedupFingerprint,
            feed_id: params.feed.id,
            missed_feed_syncs: 0,
            valid_through: validThrough,
            workflow_status: autoApproved ? "published" : "pending_review",
            moderation_status: autoApproved ? "approved" : "pending_review",
            availability: autoApproved ? "active" : "closed",
            ...(autoApproved ? { verified_employer: true } : {}),
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        })
        if (autoApproved && patchRes.ok) {
          await notifyGoogleIndexing(canonicalOfferUrl(existing[0].id, siteConfig.url), "URL_UPDATED").catch(() => undefined)
        }
      } else {
        const id = `feed_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`
        const insertRes = await fetch(`${db.url}/rest/v1/miapoyo_curated_offers`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            id,
            employer_id: params.employer.id,
            feed_id: params.feed.id,
            missed_feed_syncs: 0,
            source_id: "publicacion-directa",
            source_name: params.employer.name,
            title: d.title,
            company: params.employer.name,
            region_slug: d.regionSlug,
            comuna: d.comuna,
            modality: d.modality,
            schedule: d.schedule,
            contract: d.contract,
            salary: d.salary,
            apply_mode: d.applyMode,
            external_ref: extRef,
            dedup_fingerprint: d.dedupFingerprint,
            cargo_slug: d.cargoSlug,
            ciuo_code: d.ciuoCode,
            description: d.description,
            url: d.applyMode === "external" && d.applyUrl ? d.applyUrl : `${siteConfig.url}/empleos/aviso/${id}`,
            date_posted: today,
            valid_through: validThrough,
            workflow_status: autoApproved ? "published" : "pending_review",
            moderation_status: autoApproved ? "approved" : "pending_review",
            availability: autoApproved ? "active" : "closed",
            ...(autoApproved ? { verified_employer: true } : {}),
            employer_rut: params.employer.rut,
            employer_email_domain: params.employer.primary_domain,
            employer_website: params.employer.website,
            corporate_domain_match: Boolean(params.employer.primary_domain),
            rut_valid: Boolean(params.employer.rut),
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        })
        if (autoApproved && insertRes.ok) {
          await notifyGoogleIndexing(canonicalOfferUrl(id, siteConfig.url), "URL_UPDATED").catch(() => undefined)
        }
      }
      syncedCount++
    }

    // Marcar ausencias: cerrar tras 2 sincronizaciones consecutivas ausente
    let closedCount = 0
    const prevRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?feed_id=eq.${encodeURIComponent(params.feed.id)}&availability=eq.active&select=id,external_ref,missed_feed_syncs`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    const prevRows = prevRes && prevRes.ok
      ? ((await prevRes.json()) as Array<{ id: string; external_ref: string | null; missed_feed_syncs: number }>)
      : []

    for (const row of prevRows) {
      if (row.external_ref && activeRefs.has(row.external_ref)) continue
      const nextMissing = (row.missed_feed_syncs ?? 0) + 1
      const shouldClose = nextMissing >= 2
      await fetch(`${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          missed_feed_syncs: nextMissing,
          ...(shouldClose ? { workflow_status: "closed", availability: "closed", closed_reason: "feed_missing_2x" } : {}),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }).catch(() => undefined)
      if (shouldClose) {
        closedCount++
        await notifyGoogleIndexing(canonicalOfferUrl(row.id, siteConfig.url), "URL_DELETED").catch(() => undefined)
      }
    }

    await fetch(`${db.url}/rest/v1/miapoyo_employer_feeds?id=eq.${encodeURIComponent(params.feed.id)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        last_synced_at: new Date().toISOString(),
        last_result: "ok",
        last_error: null,
        offers_active_count: syncedCount,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    }).catch(() => undefined)

    clearCatalogCache()
    revalidatePath("/empleos")

    if (params.actorEmail) {
      await recordAuditLog({
        employerId: params.employer.id,
        actorEmail: params.actorEmail,
        action: "feed_synced",
        targetType: "feed",
        targetId: params.feed.id,
        metadata: { syncedCount, closedCount },
      })
    }

    return { ok: true, syncedCount, closedCount, message: `Feed sincronizado: ${syncedCount} avisos vigentes.` }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error al sincronizar el feed."
    await fetch(`${db.url}/rest/v1/miapoyo_employer_feeds?id=eq.${encodeURIComponent(params.feed.id)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        last_synced_at: new Date().toISOString(),
        last_result: "error",
        last_error: msg.slice(0, 400),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    }).catch(() => undefined)
    return { ok: false, syncedCount: 0, closedCount: 0, message: msg }
  }
}

export async function syncAllActiveEmployerFeeds(): Promise<{ feeds: number; synced: number }> {
  const db = getSupabaseAdminConfig()
  if (!db) return { feeds: 0, synced: 0 }

  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}` }
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_employer_feeds?status=eq.active&select=id,employer_id,feed_url,format,status,rights_accepted,rights_version,last_synced_at,last_result,last_error,offers_active_count&limit=100`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
  ).catch(() => null)
  if (!res || !res.ok) return { feeds: 0, synced: 0 }
  const feeds = (await res.json()) as EmployerFeedRow[]
  let synced = 0

  for (const feed of feeds) {
    const empRes = await fetch(
      `${db.url}/rest/v1/miapoyo_employers?id=eq.${encodeURIComponent(feed.employer_id)}&status=neq.suspended&select=*&limit=1`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    const emp = empRes && empRes.ok ? ((await empRes.json()) as EmployerRecord[])[0] : null
    if (!emp) continue
    const out = await syncEmployerFeed({ feed, employer: emp })
    if (out.ok) synced += out.syncedCount
  }

  return { feeds: feeds.length, synced }
}

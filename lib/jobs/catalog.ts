import "server-only"

import fs from "node:fs/promises"
import path from "node:path"
import { connection } from "next/server"
import { salaryCells } from "@/lib/data/views"
import { deduplicate, plainText, publishDay, slugifyCompany } from "./catalog-normalize"
import { catalogConnectors, isProhibitedDomain, type CatalogConnector } from "./connectors"
import type { CatalogOffer, SearchCatalog } from "./catalog-model"
import { getCatalogMaxAgeDays, getCatalogMaxRunAgeHours, isOfferVisibleByPresence } from "./freshness"
import { applyScamFilterToOffer } from "./scam-filter"
import { clearCompanyLogoCache, resolveCompanyLogoDirectory, resolveCompanyLogoForOffer } from "./company-logos"

const freshness = 15 * 60_000
const unavailableDelay = 5 * 60_000
const cache = new Map<string, { offers: CatalogOffer[]; freshUntil: number; staleUntil: number; ok: boolean }>()
const loading = new Map<string, Promise<{ offers: CatalogOffer[]; ok: boolean }>>()

interface ExclusionRules {
  optoutDomains: Set<string>
  removedUrls: Set<string>
  removedDomains: Set<string>
}

let exclusionCache: { rules: ExclusionRules; freshUntil: number } | null = null

export function clearCatalogCache() {
  cache.clear()
  loading.clear()
  exclusionCache = null
  clearCompanyLogoCache()
}

function normalizeHost(raw: string): string {
  return raw.trim().toLowerCase().replace(/^www\./, "").replace(/\.$/, "")
}

async function loadExclusionRules(): Promise<ExclusionRules> {
  const now = Date.now()
  if (exclusionCache && exclusionCache.freshUntil > now) {
    return exclusionCache.rules
  }

  const optoutDomains = new Set<string>()
  const removedUrls = new Set<string>()
  const removedDomains = new Set<string>()

  // 1) Archivo local data/config/removed-urls.json
  try {
    const raw = await fs.readFile(path.join(process.cwd(), "data/config/removed-urls.json"), "utf8")
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (typeof entry === "string") {
          const clean = entry.trim()
          if (!clean) continue
          if (clean.startsWith("http://") || clean.startsWith("https://")) {
            removedUrls.add(clean.replace(/\/$/, "").toLowerCase())
          } else {
            removedDomains.add(normalizeHost(clean))
          }
        } else if (entry && typeof entry === "object") {
          const obj = entry as { url?: unknown; domain?: unknown }
          if (typeof obj.url === "string" && obj.url.trim()) {
            removedUrls.add(obj.url.trim().replace(/\/$/, "").toLowerCase())
          }
          if (typeof obj.domain === "string" && obj.domain.trim()) {
            removedDomains.add(normalizeHost(obj.domain))
          }
        }
      }
    }
  } catch {
    // Archivo ausente o inválido: continúa sin bloquear.
  }

  // 2) Tabla miapoyo_source_optouts (status in ('pending', 'confirmed'))
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()

  if (supabaseUrl && serviceKey) {
    try {
      const fetchOptouts = async (withScope: boolean) => {
        const endpoint = new URL(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_source_optouts`)
        endpoint.searchParams.set("select", withScope ? "domain,status,expires_at,scope" : "domain,status,expires_at")
        endpoint.searchParams.set("status", "in.(pending,confirmed)")
        endpoint.searchParams.set("limit", "1000")
        return fetch(endpoint, {
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(3500),
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            Accept: "application/json",
          },
        })
      }

      let response = await fetchOptouts(true)
      if (!response.ok) {
        response = await fetchOptouts(false)
      }
      if (response.ok && response.headers.get("content-type")?.includes("json")) {
        const rows: unknown = await response.json()
        if (Array.isArray(rows)) {
          for (const item of rows) {
            if (!item || typeof item !== "object") continue
            const row = item as { domain?: unknown; status?: unknown; expires_at?: unknown; scope?: unknown }
            if (typeof row.domain !== "string" || !row.domain.trim()) continue
            if (row.scope === "logo") continue
            if (row.status === "pending" && typeof row.expires_at === "string") {
              const exp = Date.parse(row.expires_at)
              if (Number.isFinite(exp) && exp <= now) continue
            }
            optoutDomains.add(normalizeHost(row.domain))
          }
        }
      }
    } catch {
      // Si falla la consulta, no interrumpe el catálogo base.
    }
  }

  const rules: ExclusionRules = { optoutDomains, removedUrls, removedDomains }
  exclusionCache = { rules, freshUntil: now + 5 * 60_000 }
  return rules
}

function isExcludedOffer(offerUrl: string, rules: ExclusionRules): boolean {
  if (isProhibitedDomain(offerUrl)) return true
  const cleanUrl = offerUrl.trim().replace(/\/$/, "").toLowerCase()
  if (rules.removedUrls.has(cleanUrl)) return true
  try {
    const host = normalizeHost(new URL(offerUrl).hostname)
    for (const domain of rules.optoutDomains) {
      if (host === domain || host.endsWith("." + domain)) return true
    }
    for (const domain of rules.removedDomains) {
      if (host === domain || host.endsWith("." + domain)) return true
    }
  } catch {
    return true
  }
  return false
}

function applyPermissionAndAging(
  offer: CatalogOffer,
  sixtyDaysAgo: string,
): CatalogOffer & { agedOver60d?: boolean; permissionLevel?: "publico" | "autorizado" | "directo" } {
  const isDirect =
    offer.source.id === "publicacion-directa" ||
    offer.source.id === "miapoyo" ||
    offer.id.startsWith("publicacion-directa:")
  const isGetOnBoard = offer.source.id === "getonboard"
  const isPublicAts = offer.source.id === "ats-publicos"

  const permissionLevel: "publico" | "autorizado" | "directo" = isDirect
    ? "directo"
    : !isGetOnBoard && !isPublicAts && (offer.verifiedEmployer || offer.source.id === "ats-autorizados" || offer.source.id.startsWith("ats-"))
      ? "autorizado"
      : "publico"

  const allowFull =
    !isGetOnBoard &&
    !isPublicAts &&
    permissionLevel === "directo" &&
    offer.fullDescriptionAllowed !== false

  const agedOver60d = offer.datePosted < sixtyDaysAgo

  return {
    ...offer,
    fullDescriptionAllowed: allowFull,
    description: allowFull ? offer.description : plainText(offer.description).slice(0, 280),
    ...(agedOver60d ? { agedOver60d: true } : {}),
    permissionLevel,
  }
}

function fromConnector(connector: CatalogConnector) {
  const { id } = connector.source
  const now = Date.now()
  const cached = cache.get(id)
  if (cached && cached.freshUntil > now) return Promise.resolve({ offers: cached.staleUntil > now ? cached.offers : [], ok: cached.ok })
  const pending = loading.get(id)
  if (pending) return pending
  const request = connector.load().then((offers) => {
    const checked = Date.now()
    cache.set(id, { offers, freshUntil: checked + freshness, staleUntil: checked + 2 * freshness, ok: true })
    return { offers, ok: true }
  }).catch(() => {
    const checked = Date.now()
    const offers = cached && cached.staleUntil > checked ? cached.offers : []
    cache.set(id, { offers, freshUntil: checked + unavailableDelay, staleUntil: cached?.staleUntil ?? checked, ok: false })
    return { offers, ok: false }
  }).finally(() => {
    loading.delete(id)
  })
  loading.set(id, request)
  return request
}

export async function loadSearchCatalogWithoutConnection(options?: {
  includeInternational?: boolean
}): Promise<SearchCatalog> {
  const now = new Date()
  const maxAgeDays = getCatalogMaxAgeDays()
  const maxRunAgeHours = getCatalogMaxRunAgeHours()
  const sixtyDaysAgoDate = new Date(now.getTime() - 60 * 86_400_000)
  const sixtyDaysAgo = publishDay(sixtyDaysAgoDate.toISOString()) ?? sixtyDaysAgoDate.toISOString().slice(0, 10)

  const connectors = catalogConnectors(options)
  const [results, rules, logoDirectory] = await Promise.all([
    Promise.all(connectors.map(fromConnector)),
    loadExclusionRules(),
    resolveCompanyLogoDirectory(),
  ])

  const current: CatalogOffer[] = []
  for (const { offers } of results) {
    for (const offer of offers) {
      const isDirectOffer =
        offer.source.id === "publicacion-directa" ||
        offer.source.id === "miapoyo" ||
        offer.id.startsWith("publicacion-directa:")
      if (
        !isOfferVisibleByPresence(
          {
            id: offer.id,
            sourceId: offer.source.id,
            availability: offer.availability,
            datePosted: offer.datePosted,
            firstSeenAt: offer.firstSeenAt,
            validThrough: offer.validThrough,
            lastVerifiedAt: offer.lastVerifiedAt,
          },
          { now, maxAgeDays, maxRunAgeHours, isDirectOffer },
        )
      ) {
        continue
      }
      if (isExcludedOffer(offer.url, rules)) continue

      const p90 = offer.ciuoCode
        ? salaryCells(offer.ciuoCode, offer.regionSlug || "nacional")?.p90 ??
          salaryCells(offer.ciuoCode, "nacional")?.p90 ??
          null
        : null

      const safeOffer = applyScamFilterToOffer(offer, { referenceP90: p90, now })
      if (safeOffer) {
        current.push(applyPermissionAndAging(safeOffer, sixtyDaysAgo))
      }
    }
  }

  const offers = deduplicate(current)
    .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id))
    .map((offer) => {
      const logo = resolveCompanyLogoForOffer(offer, logoDirectory)
      return {
        ...offer,
        companyLogoUrl: logo?.url96,
        companyLogoUrl192: logo?.url192,
      }
    })

  return {
    offers,
    sources: connectors.map(({ source }, index) => ({ id: source.id, name: source.name, terms: source.terms, state: results[index].ok ? "ok" : "error" })),
    checkedAt: now.toISOString(),
  }
}

export async function getSearchCatalog(options?: { includeInternational?: boolean }): Promise<SearchCatalog> {
  await connection()
  return loadSearchCatalogWithoutConnection(options)
}

export async function getOfferById(id: string): Promise<CatalogOffer | null> {
  const catalog = await getSearchCatalog()
  return catalog.offers.find((offer) => offer.id === id) ?? null
}

/**
 * Busca un aviso incluso si ya venció o se cerró recientemente, para poder renderizar
 * la vista de aviso cerrado (sin JobPosting y en noindex) durante su ventana de gracia.
 */
export async function getOfferByIdIncludingClosed(id: string): Promise<CatalogOffer | null> {
  const active = await getOfferById(id)
  if (active) return active

  const [results, logoDirectory] = await Promise.all([
    Promise.all(catalogConnectors().map(fromConnector)),
    resolveCompanyLogoDirectory(),
  ])
  for (const { offers } of results) {
    const found = offers.find((o) => o.id === id)
    if (found) {
      const logo = resolveCompanyLogoForOffer(found, logoDirectory)
      return {
        ...found,
        companyLogoUrl: logo?.url96,
        companyLogoUrl192: logo?.url192,
      }
    }
  }
  return null
}

export async function getOffersByCompanySlug(slug: string): Promise<CatalogOffer[]> {
  const catalog = await getSearchCatalog()
  return catalog.offers.filter(
    (offer) => (offer.employerSlug ?? (offer.company ? slugifyCompany(offer.company) : undefined)) === slug,
  )
}

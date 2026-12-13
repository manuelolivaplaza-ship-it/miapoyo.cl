import "server-only"

import fs from "node:fs/promises"
import path from "node:path"
import { isOwnLogoUrl } from "./company-logo"
import type { CatalogOffer } from "./catalog-model"
import { slugifyCompany } from "./catalog-normalize"

export interface ResolvedCompanyLogo {
  url96: string
  url192: string
  source: "panel" | "ats-api" | "ats-career-page" | "official-site"
}

export interface CompanyLogoDirectory {
  logosBySlug: Map<string, ResolvedCompanyLogo>
  excludedSlugs: Set<string>
  excludedDomains: Set<string>
}

interface SnapshotLogosShape {
  companyLogos?: Record<
    string,
    {
      url96?: string
      url192?: string
      source?: "panel" | "ats-api" | "ats-career-page" | "official-site"
    }
  >
  excludedLogoDomains?: string[]
}

const CACHE_TTL_MS = 5 * 60_000
let directoryCache: { data: CompanyLogoDirectory; freshUntil: number } | null = null
let pendingLoad: Promise<CompanyLogoDirectory> | null = null

export function clearCompanyLogoCache(): void {
  directoryCache = null
  pendingLoad = null
}

function normalizeHost(raw: string | null | undefined): string {
  if (!raw) return ""
  let host = raw.trim().toLowerCase()
  if (!host) return ""
  if (host.includes("://")) {
    try {
      host = new URL(host).hostname.toLowerCase()
    } catch {
      return ""
    }
  } else {
    host = host.split("/")[0]?.split(":")[0] ?? ""
  }
  return host.replace(/^www\./, "").replace(/\.$/, "")
}

function matchesDomain(hostOrUrl: string | undefined, excludedDomains: Set<string>): boolean {
  if (!hostOrUrl || excludedDomains.size === 0) return false
  const host = normalizeHost(hostOrUrl)
  if (!host) return false
  for (const dom of excludedDomains) {
    if (host === dom || host.endsWith(`.${dom}`)) return true
  }
  return false
}

async function readSnapshotLogos(): Promise<SnapshotLogosShape> {
  try {
    const raw = await fs.readFile(path.join(process.cwd(), "data/generated/jobs-snapshot.json"), "utf8")
    return JSON.parse(raw) as SnapshotLogosShape
  } catch {
    return {}
  }
}

async function loadFromSupabase(
  logosBySlug: Map<string, ResolvedCompanyLogo>,
  excludedSlugs: Set<string>,
  excludedDomains: Set<string>,
): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()?.replace(/\/+$/, "")
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !key) return

  const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" }

  // 1. Registry público de logos (miapoyo_company_logos)
  try {
    const res = await fetch(
      `${url}/rest/v1/miapoyo_company_logos?select=company_slug,logo_url_96,logo_url_192,source,domain,excluded&limit=2000`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
    )
    if (res.ok && res.headers.get("content-type")?.includes("json")) {
      const rows = (await res.json()) as Array<{
        company_slug?: string
        logo_url_96?: string | null
        logo_url_192?: string | null
        source?: string
        domain?: string | null
        excluded?: boolean
      }>
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (!row.company_slug) continue
          if (row.excluded) {
            excludedSlugs.add(row.company_slug)
            const dom = normalizeHost(row.domain)
            if (dom) excludedDomains.add(dom)
            logosBySlug.delete(row.company_slug)
            continue
          }
          if (isOwnLogoUrl(row.logo_url_96)) {
            const validSource =
              row.source === "panel" ||
              row.source === "ats-api" ||
              row.source === "ats-career-page" ||
              row.source === "official-site"
                ? row.source
                : "official-site"
            const existing = logosBySlug.get(row.company_slug)
            if (!existing || validSource === "panel") {
              logosBySlug.set(row.company_slug, {
                url96: row.logo_url_96,
                url192: isOwnLogoUrl(row.logo_url_192) ? row.logo_url_192 : row.logo_url_96,
                source: validSource,
              })
            }
          }
        }
      }
    }
  } catch {
    // tabla opcional si migración no aplicada aún
  }

  // 2. Prioridad 1 directa desde miapoyo_employers (si hay service_role)
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const res = await fetch(
        `${url}/rest/v1/miapoyo_employers?status=in.(verified,trusted)&logo_url=not.is.null&select=slug,logo_url,logo_url_192&limit=500`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
      )
      if (res.ok && res.headers.get("content-type")?.includes("json")) {
        const rows = (await res.json()) as Array<{
          slug?: string
          logo_url?: string | null
          logo_url_192?: string | null
        }>
        if (Array.isArray(rows)) {
          for (const row of rows) {
            if (!row.slug || excludedSlugs.has(row.slug) || !isOwnLogoUrl(row.logo_url)) continue
            logosBySlug.set(row.slug, {
              url96: row.logo_url,
              url192: isOwnLogoUrl(row.logo_url_192) ? row.logo_url_192 : row.logo_url,
              source: "panel",
            })
          }
        }
      }
    } catch {
      // columnas opcionales si migración no aplicada aún
    }
  }

  // 3. Opt-outs de logo en miapoyo_source_optouts (scope in ('all','logo'))
  try {
    const res = await fetch(
      `${url}/rest/v1/miapoyo_source_optouts?status=in.(pending,confirmed)&select=domain,scope,expires_at&limit=1000`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
    )
    if (res.ok && res.headers.get("content-type")?.includes("json")) {
      const rows = (await res.json()) as Array<{
        domain?: string
        scope?: string
        expires_at?: string | null
      }>
      const now = Date.now()
      if (Array.isArray(rows)) {
        for (const r of rows) {
          if (!r.domain) continue
          if (r.expires_at) {
            const exp = Date.parse(r.expires_at)
            if (Number.isFinite(exp) && exp <= now) continue
          }
          const dom = normalizeHost(r.domain)
          if (dom && (r.scope === "logo" || r.scope === "all" || !r.scope)) {
            excludedDomains.add(dom)
          }
        }
      }
    }
  } catch {
    // degradación silenciosa si columna scope no existe aún
  }
}

export async function resolveCompanyLogoDirectory(): Promise<CompanyLogoDirectory> {
  if (directoryCache && directoryCache.freshUntil > Date.now()) {
    return directoryCache.data
  }
  if (pendingLoad) return pendingLoad

  pendingLoad = (async () => {
    const logosBySlug = new Map<string, ResolvedCompanyLogo>()
    const excludedSlugs = new Set<string>()
    const excludedDomains = new Set<string>()

    const snap = await readSnapshotLogos()
    for (const d of snap.excludedLogoDomains ?? []) {
      const norm = normalizeHost(d)
      if (norm) excludedDomains.add(norm)
    }

    for (const [slug, entry] of Object.entries(snap.companyLogos ?? {})) {
      if (!entry || !isOwnLogoUrl(entry.url96)) continue
      logosBySlug.set(slug, {
        url96: entry.url96,
        url192: isOwnLogoUrl(entry.url192) ? entry.url192 : entry.url96,
        source: entry.source ?? "official-site",
      })
    }

    await loadFromSupabase(logosBySlug, excludedSlugs, excludedDomains)

    const data: CompanyLogoDirectory = { logosBySlug, excludedSlugs, excludedDomains }
    directoryCache = { data, freshUntil: Date.now() + CACHE_TTL_MS }
    return data
  })().finally(() => {
    pendingLoad = null
  })

  return pendingLoad
}

export function resolveCompanyLogoForOffer(
  offer: Pick<CatalogOffer, "company" | "employerSlug" | "url" | "source">,
  directory: CompanyLogoDirectory,
): ResolvedCompanyLogo | null {
  if (offer.source.id === "remoteok") return null
  if (matchesDomain(offer.url, directory.excludedDomains)) return null

  const slug = offer.employerSlug || (offer.company ? slugifyCompany(offer.company) : undefined)
  if (!slug || slug === "get-on-board") return null
  if (directory.excludedSlugs.has(slug)) return null

  return directory.logosBySlug.get(slug) ?? null
}

export async function resolveCompanyLogoBySlug(slug: string): Promise<ResolvedCompanyLogo | null> {
  if (!slug || slug === "get-on-board") return null
  const dir = await resolveCompanyLogoDirectory()
  if (dir.excludedSlugs.has(slug)) return null
  return dir.logosBySlug.get(slug) ?? null
}

import "server-only"

import { loadSearchCatalogWithoutConnection } from "@/lib/jobs/catalog"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { isEligibleCompanyProfileOffer } from "@/lib/jobs/company-eligibility"
import { snapshotConnector } from "@/lib/jobs/connectors"
import type { AtsProviderId } from "@/lib/jobs/ats-connections"
import { KNOWN_COMPANY_DOMAINS } from "@/lib/jobs/seed-sources"

export type AtsProvider = AtsProviderId

export interface ClaimPreloadData {
  name: string
  website: string | null
  atsProvider: AtsProviderId | null
  atsSlug: string | null
  activeCount: number
}

const VALID_ATS_PROVIDERS = new Set<AtsProviderId>([
  "greenhouse",
  "lever",
  "ashby",
  "workable",
  "smartrecruiters",
  "teamtailor",
  "bamboohr",
  "buk",
])

export function detectAtsFromSourceId(sourceId: string): { provider: AtsProviderId; slug: string } | null {
  const raw = sourceId.trim().toLowerCase()
  if (!raw) return null

  if (raw.startsWith("ats-")) {
    const rest = raw.slice(4)
    const dashIndex = rest.indexOf("-")
    if (dashIndex > 0) {
      const provider = rest.slice(0, dashIndex) as AtsProviderId
      const slug = rest.slice(dashIndex + 1)
      if (VALID_ATS_PROVIDERS.has(provider) && slug.length >= 2) {
        return { provider, slug }
      }
    }
    return null
  }

  for (const provider of VALID_ATS_PROVIDERS) {
    const prefix = `${provider}-`
    if (raw.startsWith(prefix)) {
      const slug = raw.slice(prefix.length)
      if (slug.length >= 2) {
        return { provider, slug }
      }
    }
  }

  return null
}

function toWebsiteUrl(domainOrUrl: string | null | undefined): string | null {
  const clean = domainOrUrl?.trim()
  if (!clean) return null
  if (/^https?:\/\//i.test(clean)) return clean
  return `https://${clean.replace(/^\/+/, "")}`
}

async function fetchJobSourceMatch(params: {
  slug: string
  atsProvider: AtsProviderId | null
  atsSlug: string | null
}): Promise<{
  nombre?: string | null
  ats?: string | null
  slug?: string | null
  dominio_empresa?: string | null
  avisos_vigentes_chile?: number | null
} | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !key) return null

  try {
    const endpoint = new URL(`${url.replace(/\/+$/, "")}/rest/v1/miapoyo_job_sources`)
    endpoint.searchParams.set("select", "id,nombre,ats,slug,dominio_empresa,avisos_vigentes_chile")
    endpoint.searchParams.set("limit", "1")
    if (params.atsProvider && params.atsSlug) {
      endpoint.searchParams.set(
        "or",
        `(id.eq.${params.atsProvider}-${params.atsSlug},slug.eq.${params.atsSlug},slug.eq.${params.slug})`,
      )
    } else {
      endpoint.searchParams.set("slug", `eq.${params.slug}`)
    }

    const res = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
    })
    if (!res.ok) return null
    const rows = (await res.json()) as Array<{
      nombre?: string | null
      ats?: string | null
      slug?: string | null
      dominio_empresa?: string | null
      avisos_vigentes_chile?: number | null
    }>
    return Array.isArray(rows) && rows[0] ? rows[0] : null
  } catch {
    return null
  }
}

export async function getClaimPreload(slug: string): Promise<ClaimPreloadData | null> {
  const cleanSlug = slug.trim().toLowerCase()
  if (!cleanSlug) return null

  const catalog = await loadSearchCatalogWithoutConnection({ includeInternational: false })
  let offers = catalog.offers.filter(
    (offer) =>
      (offer.employerSlug ?? (offer.company ? slugifyCompany(offer.company) : undefined)) === cleanSlug &&
      isEligibleCompanyProfileOffer(offer),
  )

  if (offers.length === 0) {
    const snapOffers = await snapshotConnector.load()
    offers = snapOffers.filter(
      (offer) =>
        (offer.employerSlug ?? (offer.company ? slugifyCompany(offer.company) : undefined)) === cleanSlug &&
        isEligibleCompanyProfileOffer(offer),
    )
  }

  let atsProvider: AtsProviderId | null = null
  let atsSlug: string | null = null
  for (const offer of offers) {
    const detected = detectAtsFromSourceId(offer.source.id)
    if (detected) {
      atsProvider = detected.provider
      atsSlug = detected.slug
      break
    }
  }

  const sourceMatch = await fetchJobSourceMatch({
    slug: cleanSlug,
    atsProvider,
    atsSlug,
  })

  if (!atsProvider && sourceMatch?.ats && VALID_ATS_PROVIDERS.has(sourceMatch.ats as AtsProviderId)) {
    atsProvider = sourceMatch.ats as AtsProviderId
    atsSlug = sourceMatch.slug?.trim().toLowerCase() || cleanSlug
  }

  if (offers.length === 0 && !sourceMatch) {
    return null
  }

  const knownDomain =
    (atsProvider && atsSlug ? KNOWN_COMPANY_DOMAINS[`${atsProvider}:${atsSlug}`] : undefined) ??
    (atsProvider ? KNOWN_COMPANY_DOMAINS[`${atsProvider}:${cleanSlug}`] : undefined)

  const name = offers[0]?.company?.trim() || sourceMatch?.nombre?.trim() || cleanSlug
  const website = toWebsiteUrl(knownDomain) ?? toWebsiteUrl(sourceMatch?.dominio_empresa)
  const activeCount = offers.length > 0 ? offers.length : (sourceMatch?.avisos_vigentes_chile ?? 0)

  return {
    name,
    website,
    atsProvider,
    atsSlug,
    activeCount,
  }
}

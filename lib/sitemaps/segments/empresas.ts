import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { isEligibleCompanyProfileOffer, resolveCompanyProfileSlug } from "@/lib/jobs/company-eligibility"
import { isFacetIndexableSync } from "@/lib/seo/indexing"
import { loadHysteresisMap, type HysteresisRecord } from "@/lib/seo/hysteresis-store"
import type { SitemapUrl } from "../types"

export function empresas(): SitemapUrl[] {
  return []
}

/**
 * «sitemap-empresas.xml»: perfiles públicos de empresas elegibles con >= 3 avisos visibles
 * (con histéresis) o empresas verificadas con >= 1 aviso directo vigente (v9 §4.3).
 */
export async function empresasFromOffers(
  offers: CatalogOffer[] = [],
  hysteresisMap?: Map<string, HysteresisRecord>,
): Promise<SitemapUrl[]> {
  if (offers.length === 0) return []

  const groups = new Map<
    string,
    {
      name: string
      offers: CatalogOffer[]
      verifiedDirect: boolean
      lastmod: string
    }
  >()

  for (const offer of offers) {
    if (!isEligibleCompanyProfileOffer(offer)) continue
    const slug = resolveCompanyProfileSlug(offer)
    const name = offer.company?.trim()
    if (!slug || !name) continue

    const isDirectVerified =
      Boolean(offer.verifiedEmployer) &&
      (offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo")

    const current = groups.get(slug)
    const lastmod = current && current.lastmod > offer.datePosted ? current.lastmod : offer.datePosted
    if (current) {
      current.offers.push(offer)
      if (isDirectVerified) current.verifiedDirect = true
      current.lastmod = lastmod
    } else {
      groups.set(slug, {
        name,
        offers: [offer],
        verifiedDirect: isDirectVerified,
        lastmod,
      })
    }
  }

  const urls: SitemapUrl[] = []

  for (const [slug, group] of groups) {
    const path = `/empresas/${slug}`
    const prev = hysteresisMap?.get(path)
    if (
      isFacetIndexableSync("company", group.offers.length, {
        forceIndex: group.verifiedDirect && group.offers.length >= 1,
        previouslyIndexed: prev?.currently_indexed,
        lastMetThresholdAt: prev?.last_above_threshold_at,
      })
    ) {
      urls.push({ path, lastmod: group.lastmod })
    }
  }

  return urls
}

export async function empresasFromOffersWithHysteresis(offers: CatalogOffer[] = []): Promise<SitemapUrl[]> {
  if (offers.length === 0) return []
  const hysteresisMap = await loadHysteresisMap()
  return empresasFromOffers(offers, hysteresisMap)
}

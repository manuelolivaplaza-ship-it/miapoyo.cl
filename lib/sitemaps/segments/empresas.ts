import indexacion from "@/data/config/indexacion.json"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { isEligibleCompanyProfileOffer, resolveCompanyProfileSlug } from "@/lib/jobs/company-eligibility"
import { computeCompanyMetrics } from "@/lib/jobs/company-metrics"
import type { SitemapUrl } from "../types"

export function empresas(): SitemapUrl[] {
  return []
}

/**
 * «sitemap-empresas.xml»: perfiles públicos de empresas elegibles que superan
 * el umbral mínimo de avisos vigentes y métricas, o están verificadas.
 */
export async function empresasFromOffers(offers: CatalogOffer[] = []): Promise<SitemapUrl[]> {
  if (offers.length === 0) return []

  const groups = new Map<
    string,
    {
      name: string
      offers: CatalogOffer[]
      verified: boolean
      lastmod: string
    }
  >()

  for (const offer of offers) {
    if (!isEligibleCompanyProfileOffer(offer)) continue
    const slug = resolveCompanyProfileSlug(offer)
    const name = offer.company?.trim()
    if (!slug || !name) continue

    const current = groups.get(slug)
    const lastmod = current && current.lastmod > offer.datePosted ? current.lastmod : offer.datePosted
    if (current) {
      current.offers.push(offer)
      if (offer.verifiedEmployer) current.verified = true
      current.lastmod = lastmod
    } else {
      groups.set(slug, {
        name,
        offers: [offer],
        verified: Boolean(offer.verifiedEmployer),
        lastmod,
      })
    }
  }

  const minActive = indexacion.minCompanyActiveOffers ?? 3
  const urls: SitemapUrl[] = []

  for (const [slug, group] of groups) {
    if (group.verified) {
      urls.push({ path: `/empresas/${slug}`, lastmod: group.lastmod })
      continue
    }
    if (group.offers.length < minActive) continue
    const metrics = await computeCompanyMetrics(slug, group.name, group.offers)
    if (metrics.hasAnyMetricAboveThreshold) {
      urls.push({ path: `/empresas/${slug}`, lastmod: group.lastmod })
    }
  }

  return urls
}

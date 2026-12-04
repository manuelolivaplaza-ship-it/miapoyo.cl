import { getSearchCatalog } from "@/lib/jobs/catalog"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { isFacetIndexableSync } from "@/lib/seo/indexing"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { empleosFacetas } from "@/lib/sitemaps/segments/empleos-facetas"
import type { SitemapUrl } from "@/lib/sitemaps/types"

type FacetCounter = { count: number; lastmod: string }

function bump(map: Map<string, FacetCounter>, key: string, datePosted: string) {
  const prev = map.get(key)
  const lastmod = prev && prev.lastmod > datePosted ? prev.lastmod : datePosted
  map.set(key, { count: (prev?.count ?? 0) + 1, lastmod })
}

export async function GET() {
  const { offers } = await getSearchCatalog()

  const byRegion = new Map<string, FacetCounter>()
  const byCargo = new Map<string, FacetCounter>()
  const byCargoRegion = new Map<string, FacetCounter>()
  const byComuna = new Map<string, FacetCounter>()

  for (const offer of offers) {
    if (offer.availability === "closed") continue
    if (offer.source.id === "jobicy" || offer.isInternationalRemote) continue

    if (offer.regionSlug) {
      bump(byRegion, offer.regionSlug, offer.datePosted)
    }
    if (offer.cargoSlug) {
      bump(byCargo, offer.cargoSlug, offer.datePosted)
    }
    if (offer.cargoSlug && offer.regionSlug) {
      bump(byCargoRegion, `${offer.cargoSlug}/${offer.regionSlug}`, offer.datePosted)
      const comunaSlug = offer.comuna ? slugifyCompany(offer.comuna) : undefined
      if (comunaSlug) {
        bump(byComuna, `${offer.cargoSlug}/${offer.regionSlug}/${comunaSlug}`, offer.datePosted)
      }
    }
  }

  const urls: SitemapUrl[] = []

  for (const [region, info] of byRegion) {
    if (isFacetIndexableSync("region", info.count)) {
      urls.push({ path: `/empleos/region/${region}`, lastmod: info.lastmod })
    }
  }
  for (const [cargo, info] of byCargo) {
    if (isFacetIndexableSync("cargo", info.count)) {
      urls.push({ path: `/empleos/${cargo}`, lastmod: info.lastmod })
    }
  }
  for (const [key, info] of byCargoRegion) {
    if (isFacetIndexableSync("cargo_region", info.count)) {
      urls.push({ path: `/empleos/${key}`, lastmod: info.lastmod })
    }
  }
  for (const [key, info] of byComuna) {
    if (isFacetIndexableSync("comuna", info.count)) {
      urls.push({ path: `/empleos/${key}`, lastmod: info.lastmod })
    }
  }

  urls.push(...empleosFacetas(offers))

  return xmlResponse(urlsetXml(urls))
}

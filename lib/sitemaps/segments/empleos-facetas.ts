import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { evaluateHysteresisIndexing, isFacetIndexableSync } from "@/lib/seo/indexing"
import type { SitemapUrl } from "../types"

const HIGH_INTENT_THRESHOLD = 20

type FacetCounter = { count: number; lastmod: string }

function bump(map: Map<string, FacetCounter>, key: string, datePosted: string) {
  const prev = map.get(key)
  const lastmod = prev && prev.lastmod > datePosted ? prev.lastmod : datePosted
  map.set(key, { count: (prev?.count ?? 0) + 1, lastmod })
}

function meetsThreshold(count: number): boolean {
  return evaluateHysteresisIndexing({ activeCount: count, threshold: HIGH_INTENT_THRESHOLD }).indexable
}

/**
 * «sitemap-empleos-facetas.xml»: incluye facetas de alta intención
 * (/empleos/sin-experiencia, /empleos/part-time, /empleos/practica-profesional,
 * /empleos/remoto, /empleos/comuna/[comuna], /empleos/region/[region],
 * /empleos/[cargo] y /empleos/[cargo]/[region]) cuando superan su umbral.
 */
export function empleosFacetas(offers: CatalogOffer[] = []): SitemapUrl[] {
  if (offers.length === 0) return []

  const staticFacets = new Map<string, FacetCounter>()
  const byComuna = new Map<string, FacetCounter>()
  const byRegion = new Map<string, FacetCounter>()
  const byCargo = new Map<string, FacetCounter>()
  const byCargoRegion = new Map<string, FacetCounter>()
  const byCargoRegionComuna = new Map<string, FacetCounter>()

  for (const offer of offers) {
    if (offer.availability === "closed") continue
    if (offer.source.id === "jobicy" || offer.isInternationalRemote) continue

    if (offer.noExperience || offer.firstJob || offer.minYears === 0 || offer.seniority === "inicial") {
      bump(staticFacets, "/empleos/sin-experiencia", offer.datePosted)
    }
    if (offer.schedule === "parcial") {
      bump(staticFacets, "/empleos/part-time", offer.datePosted)
    }
    if (offer.schedule === "practica" || offer.contract === "practica") {
      bump(staticFacets, "/empleos/practica-profesional", offer.datePosted)
    }
    if (offer.modality === "remoto") {
      bump(staticFacets, "/empleos/remoto", offer.datePosted)
    }
    if (offer.comuna) {
      const comunaSlug = slugifyCompany(offer.comuna)
      if (comunaSlug) {
        bump(byComuna, comunaSlug, offer.datePosted)
      }
    }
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
        bump(byCargoRegionComuna, `${offer.cargoSlug}/${offer.regionSlug}/${comunaSlug}`, offer.datePosted)
      }
    }
  }

  const urls: SitemapUrl[] = []
  const seen = new Set<string>()
  const pushUnique = (path: string, lastmod: string) => {
    if (seen.has(path)) return
    seen.add(path)
    urls.push({ path, lastmod })
  }

  for (const [region, info] of byRegion) {
    if (isFacetIndexableSync("region", info.count)) {
      pushUnique(`/empleos/region/${region}`, info.lastmod)
    }
  }
  for (const [cargo, info] of byCargo) {
    if (isFacetIndexableSync("cargo", info.count)) {
      pushUnique(`/empleos/${cargo}`, info.lastmod)
    }
  }
  for (const [key, info] of byCargoRegion) {
    if (isFacetIndexableSync("cargo_region", info.count)) {
      pushUnique(`/empleos/${key}`, info.lastmod)
    }
  }
  for (const [key, info] of byCargoRegionComuna) {
    if (isFacetIndexableSync("comuna", info.count)) {
      pushUnique(`/empleos/${key}`, info.lastmod)
    }
  }
  for (const [path, info] of staticFacets) {
    if (meetsThreshold(info.count)) {
      pushUnique(path, info.lastmod)
    }
  }
  for (const [comunaSlug, info] of byComuna) {
    if (meetsThreshold(info.count)) {
      pushUnique(`/empleos/comuna/${encodeURIComponent(comunaSlug)}`, info.lastmod)
    }
  }

  return urls
}

import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { isFacetIndexableSync } from "@/lib/seo/indexing"
import { loadHysteresisMap, type HysteresisRecord } from "@/lib/seo/hysteresis-store"
import type { SitemapUrl } from "../types"

type FacetCounter = { count: number; lastmod: string }

function bump(map: Map<string, FacetCounter>, key: string, datePosted: string) {
  const prev = map.get(key)
  const lastmod = prev && prev.lastmod > datePosted ? prev.lastmod : datePosted
  map.set(key, { count: (prev?.count ?? 0) + 1, lastmod })
}

function meetsThreshold(count: number, path: string, hysteresisMap?: Map<string, HysteresisRecord>): boolean {
  if (count === 0) return false
  const prev = hysteresisMap?.get(path)
  return isFacetIndexableSync("cargo", count, {
    previouslyIndexed: prev?.currently_indexed,
    lastMetThresholdAt: prev?.last_above_threshold_at,
  })
}

/**
 * «sitemap-empleos-facetas.xml»: incluye facetas de alta intención
 * (/empleos/sin-experiencia, /empleos/part-time, /empleos/practica-profesional,
 * /empleos/remoto, /empleos/comuna/[comuna], /empleos/region/[region],
 * /empleos/[cargo] y /empleos/[cargo]/[region]) cuando superan su umbral con histéresis (v8 §6.2).
 */
export function empleosFacetas(
  offers: CatalogOffer[] = [],
  hysteresisMap?: Map<string, HysteresisRecord>,
): SitemapUrl[] {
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
    if (info.count === 0) continue
    const path = `/empleos/region/${region}`
    const prev = hysteresisMap?.get(path)
    if (
      isFacetIndexableSync("region", info.count, {
        previouslyIndexed: prev?.currently_indexed,
        lastMetThresholdAt: prev?.last_above_threshold_at,
      })
    ) {
      pushUnique(path, info.lastmod)
    }
  }
  for (const [cargo, info] of byCargo) {
    if (info.count === 0) continue
    const path = `/empleos/${cargo}`
    const prev = hysteresisMap?.get(path)
    if (
      isFacetIndexableSync("cargo", info.count, {
        previouslyIndexed: prev?.currently_indexed,
        lastMetThresholdAt: prev?.last_above_threshold_at,
      })
    ) {
      pushUnique(path, info.lastmod)
    }
  }
  for (const [key, info] of byCargoRegion) {
    if (info.count === 0) continue
    const path = `/empleos/${key}`
    const prev = hysteresisMap?.get(path)
    if (
      isFacetIndexableSync("cargo_region", info.count, {
        previouslyIndexed: prev?.currently_indexed,
        lastMetThresholdAt: prev?.last_above_threshold_at,
      })
    ) {
      pushUnique(path, info.lastmod)
    }
  }
  for (const [key, info] of byCargoRegionComuna) {
    if (info.count === 0) continue
    const path = `/empleos/${key}`
    const prev = hysteresisMap?.get(path)
    if (
      isFacetIndexableSync("comuna", info.count, {
        previouslyIndexed: prev?.currently_indexed,
        lastMetThresholdAt: prev?.last_above_threshold_at,
      })
    ) {
      pushUnique(path, info.lastmod)
    }
  }
  for (const [path, info] of staticFacets) {
    if (info.count === 0) continue
    const prev = hysteresisMap?.get(path)
    if (
      isFacetIndexableSync("region", info.count, {
        previouslyIndexed: prev?.currently_indexed,
        lastMetThresholdAt: prev?.last_above_threshold_at,
      })
    ) {
      pushUnique(path, info.lastmod)
    }
  }
  for (const [comunaSlug, info] of byComuna) {
    const path = `/empleos/comuna/${encodeURIComponent(comunaSlug)}`
    if (meetsThreshold(info.count, path, hysteresisMap)) {
      pushUnique(path, info.lastmod)
    }
  }

  return urls
}

export async function empleosFacetasWithHysteresis(offers: CatalogOffer[] = []): Promise<SitemapUrl[]> {
  if (offers.length === 0) return []
  const hysteresisMap = await loadHysteresisMap()
  return empleosFacetas(offers, hysteresisMap)
}

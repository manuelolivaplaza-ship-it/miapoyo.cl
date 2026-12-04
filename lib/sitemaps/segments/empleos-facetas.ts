import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { evaluateHysteresisIndexing } from "@/lib/seo/indexing"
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
 * «sitemap-empleos-facetas.xml»: incluye las 5 rutas de facetas de alta intención
 * (/empleos/sin-experiencia, /empleos/part-time, /empleos/practica-profesional,
 * /empleos/remoto y /empleos/comuna/[comuna]) SOLO cuando superan el umbral (>= 20 ofertas activas en Chile).
 */
export function empleosFacetas(offers: CatalogOffer[] = []): SitemapUrl[] {
  if (offers.length === 0) return []

  const staticFacets = new Map<string, FacetCounter>()
  const byComuna = new Map<string, FacetCounter>()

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
  }

  const urls: SitemapUrl[] = []
  for (const [path, info] of staticFacets) {
    if (meetsThreshold(info.count)) {
      urls.push({ path, lastmod: info.lastmod })
    }
  }
  for (const [comunaSlug, info] of byComuna) {
    if (meetsThreshold(info.count)) {
      urls.push({ path: `/empleos/comuna/${encodeURIComponent(comunaSlug)}`, lastmod: info.lastmod })
    }
  }

  return urls
}

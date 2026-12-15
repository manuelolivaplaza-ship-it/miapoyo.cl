import indexacion from "@/data/config/indexacion.json"
import { isIndexable } from "@/lib/data/official"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import type { HysteresisRecord } from "@/lib/seo/hysteresis-store"
import {
  getCompetitorsDate,
  getLatestGuideDate,
  getOfficialDataDate,
  getParamsRevisedDate,
  getSnapshotGeneratedDate,
} from "../dates"
import type { SitemapUrl } from "../types"
import { empresasFromOffers, empresasFromOffersWithHysteresis } from "./empresas"

// «sitemap-hubs.xml»: hubs de datos y herramientas indexables (una URL canónica por intención).
export function hubs(): SitemapUrl[] {
  const dataDate = getOfficialDataDate(["/sueldos"])
  const paramsDate = getParamsRevisedDate()
  const snapshotDate = getSnapshotGeneratedDate()
  const guideDate = getLatestGuideDate()
  const empresaDate = getCompetitorsDate()

  const candidates: SitemapUrl[] = [
    { path: "/sueldos", lastmod: dataDate },
    { path: "/datos/desempleo", lastmod: dataDate },
  ]
  const tools: SitemapUrl[] = [
    { path: "/curriculum", lastmod: guideDate },
    { path: "/asistente", lastmod: guideDate },
    { path: "/alertas", lastmod: snapshotDate },
    { path: "/herramientas", lastmod: paramsDate },
    { path: "/ruta-salarial", lastmod: dataDate },
    { path: "/empresas/publicar", lastmod: empresaDate },
  ]
  return [...candidates.filter((u) => isIndexable(u.path)), ...tools]
}

export async function hubsFromOffers(
  offers: CatalogOffer[] = [],
  hysteresisMap?: Map<string, HysteresisRecord>,
): Promise<SitemapUrl[]> {
  const base = hubs()
  if (offers.length === 0) return base
  const minHub = indexacion.minCompaniesForHub ?? 10
  const empresasList = hysteresisMap
    ? await empresasFromOffers(offers, hysteresisMap)
    : await empresasFromOffersWithHysteresis(offers)
  if (empresasList.length >= minHub) {
    return [...base, { path: "/empresas", lastmod: getSnapshotGeneratedDate() }]
  }
  return base
}

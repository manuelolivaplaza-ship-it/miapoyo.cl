import { isIndexable } from "@/lib/data/official"
import {
  getCompetitorsDate,
  getLatestGuideDate,
  getOfficialDataDate,
  getParamsRevisedDate,
  getSnapshotGeneratedDate,
} from "../dates"
import type { SitemapUrl } from "../types"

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

import { lastUpdated, regions } from "@/lib/data/official"
import { regionHubIndexable } from "@/lib/seo/publicacion"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-sueldos-regiones.xml»: hubs regionales indexables (≥ minCargosRegionHub cargos publicables).
export function sueldosRegiones(): SitemapUrl[] {
  const lastmod = lastUpdated(["/sueldos"])
  if (!lastmod) return []
  return regions.filter((r) => regionHubIndexable(r.slug)).map((r) => ({ path: `/sueldos/region/${r.slug}`, lastmod }))
}

import { cargos, lastUpdated } from "@/lib/data/official"
import { cargoIndexable, cargoRegionalIndexable, regionalPairs } from "@/lib/seo/publicacion"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-sueldos-cargos.xml»: fichas nacionales indexables (con perfil único por cargo)
// y subfichas regionales que cumplen criterio de dato propio.
export function sueldosCargos(): SitemapUrl[] {
  const lastmod = lastUpdated(["/sueldos"])
  if (!lastmod) return []
  const nacionales = cargos.filter((c) => cargoIndexable(c.slug)).map((c) => ({ path: `/sueldos/${c.slug}`, lastmod }))
  const regionales = regionalPairs()
    .filter((p) => cargoRegionalIndexable(p.cargo))
    .map((p) => ({ path: `/sueldos/${p.cargo}/${p.region}`, lastmod }))
  return [...nacionales, ...regionales]
}

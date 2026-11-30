import { cargos, lastUpdated } from "@/lib/data/official"
import { cargoIndexable, regionalPairs } from "@/lib/seo/publicacion"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-sueldos-cargos.xml»: fichas nacionales y regionales indexables.
// Hoy los cargos comparten el dato de su gran grupo, así que quedan fuera hasta tener dato propio
// o estar en forceIndexCargos (data/config/indexacion.json).
export function sueldosCargos(): SitemapUrl[] {
  const lastmod = lastUpdated(["/sueldos"])
  if (!lastmod) return []
  const nacionales = cargos.filter((c) => cargoIndexable(c.slug)).map((c) => ({ path: `/sueldos/${c.slug}`, lastmod }))
  const regionales = regionalPairs()
    .filter((p) => cargoIndexable(p.cargo))
    .map((p) => ({ path: `/sueldos/${p.cargo}/${p.region}`, lastmod }))
  return [...nacionales, ...regionales]
}

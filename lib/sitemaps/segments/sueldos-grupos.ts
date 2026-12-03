import { isIndexable, lastUpdated } from "@/lib/data/official"
import { GROUP_CODES } from "@/lib/seo/publicacion"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-sueldos-grupos.xml»: fichas canónicas por gran grupo CIUO-08.CL (1 dígito).
export function sueldosGrupos(): SitemapUrl[] {
  const lastmod = lastUpdated(["/sueldos"])
  if (!lastmod) return []
  return GROUP_CODES
    .map((code) => `/sueldos/grupo/${code}`)
    .filter((path) => isIndexable(path))
    .map((path) => ({ path, lastmod }))
}

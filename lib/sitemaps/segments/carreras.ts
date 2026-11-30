import { careers, isIndexable, lastUpdated } from "@/lib/data/official"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-carreras.xml»: solo fichas de carrera publicables (≥ 2 cargos con dato publicable).
export function carreras(): SitemapUrl[] {
  const lastmod = lastUpdated(["/carreras"])
  if (!lastmod) return []
  return careers
    .map((c) => `/carreras/${c.slug}`)
    .filter((path) => isIndexable(path))
    .map((path) => ({ path, lastmod }))
}

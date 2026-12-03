import { authors } from "@/content/autores"
import { publishedGuides, visibleGuides } from "@/content/guias"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-guias.xml». Solo URLs indexables (200, canonical propio) con lastmod real.
// Las guías en «revision» y los borradores quedan fuera; una guía entra solo si es «publicada» y tiene autor real.
const POLICY_LASTMOD = "2026-11-29"

export function guias(): SitemapUrl[] {
  const visible = visibleGuides()
  const hubLastmod = visible.map((g) => g.dateModified).sort().at(-1) ?? POLICY_LASTMOD
  const authorUrls: SitemapUrl[] =
    authors.length > 0
      ? [
          { path: "/autores", lastmod: hubLastmod },
          ...authors.map((a) => ({ path: `/autores/${a.slug}`, lastmod: hubLastmod })),
        ]
      : []
  return [
    { path: "/guias", lastmod: hubLastmod },
    { path: "/politica-editorial", lastmod: POLICY_LASTMOD },
    ...publishedGuides().map((g) => ({ path: `/guias/${g.slug}`, lastmod: g.dateModified })),
    ...authorUrls,
  ]
}

import { getSnapshotGeneratedDate } from "../dates"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-empleos.xml»: el hub /empleos.
// Las ofertas directas verificadas y los agregados regionales se agregan en app/sitemap-empleos.xml/route.ts.
export function empleos(): SitemapUrl[] {
  return [{ path: "/empleos", lastmod: getSnapshotGeneratedDate() }]
}

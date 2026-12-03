import type { SitemapUrl } from "../types"

// Segmento «sitemap-empleos.xml»: el hub /empleos.
// Las ofertas activas con permiso de descripción completa y los agregados regionales
// se agregan dinámicamente en app/sitemap-empleos.xml/route.ts.
// Los listados filtrados (?q=...) son noindex y no entran.
export function empleos(): SitemapUrl[] {
  return [{ path: "/empleos", lastmod: "2026-11-29" }]
}

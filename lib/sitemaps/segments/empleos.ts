import type { SitemapUrl } from "../types"

// Segmento «sitemap-empleos.xml»: el hub /empleos y la landing /alertas.
// No hay URLs de ofertas: ninguna fuente tiene permiso y no existen páginas de oferta.
// Los listados filtrados (?q=...) son noindex y no entran.
export function empleos(): SitemapUrl[] {
  return [
    { path: "/empleos", lastmod: "2026-11-29" },
    { path: "/alertas", lastmod: "2026-11-29" },
  ]
}

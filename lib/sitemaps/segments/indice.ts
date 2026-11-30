import { edicionPath, ediciones } from "@/content/indice/ediciones"
import type { SitemapUrl } from "../types"

// Segmento «sitemap-indice.xml»: hub del índice y una URL por edición (cada una conserva su dirección).
export function indice(): SitemapUrl[] {
  return [
    { path: "/indice", lastmod: ediciones[0].publishedAt },
    ...ediciones.map((e) => ({ path: edicionPath(e.slug), lastmod: e.publishedAt })),
  ]
}

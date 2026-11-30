import { isIndexable, lastUpdated } from "@/lib/data/official"
import type { SitemapUrl } from "../types"

// «sitemap-hubs.xml»: hubs de datos y herramientas indexables.
// Cada sección agrega aquí su hub solo si es indexable.
export function hubs(): SitemapUrl[] {
  const dataDate = lastUpdated(["/sueldos", "/datos/desempleo", "/carreras"]) ?? "2026-11-29"
  const candidates: SitemapUrl[] = [
    { path: "/sueldos", lastmod: dataDate },
    { path: "/carreras", lastmod: dataDate },
    { path: "/datos/desempleo", lastmod: lastUpdated(["/datos/desempleo"]) ?? dataDate },
  ]
  // Herramientas con landing indexable (P5). lastmod = fecha del último cambio de su contenido.
  const tools: SitemapUrl[] = [
    { path: "/curriculum", lastmod: "2026-11-30" },
    { path: "/cv/crear", lastmod: "2026-11-30" },
    { path: "/crear-curriculum", lastmod: "2026-11-29" },
    { path: "/asistente", lastmod: "2026-11-29" },
  ]
  return [...candidates.filter((u) => isIndexable(u.path)), ...tools]
}

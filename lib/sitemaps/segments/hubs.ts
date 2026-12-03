import { isIndexable, lastUpdated } from "@/lib/data/official"
import type { SitemapUrl } from "../types"

// «sitemap-hubs.xml»: hubs de datos y herramientas indexables (una URL canónica por intención).
export function hubs(): SitemapUrl[] {
  const dataDate = lastUpdated(["/sueldos", "/datos/desempleo"]) ?? "2026-11-29"
  const candidates: SitemapUrl[] = [
    { path: "/sueldos", lastmod: dataDate },
    { path: "/datos/desempleo", lastmod: lastUpdated(["/datos/desempleo"]) ?? dataDate },
  ]
  const tools: SitemapUrl[] = [
    { path: "/curriculum", lastmod: "2026-12-01" },
    { path: "/asistente", lastmod: "2026-11-30" },
    { path: "/alertas", lastmod: "2026-12-03" },
    { path: "/herramientas/calculadora-sueldo-liquido", lastmod: "2026-12-03" },
    { path: "/herramientas/calculadora-finiquito", lastmod: "2026-12-03" },
  ]
  return [...candidates.filter((u) => isIndexable(u.path)), ...tools]
}

import { isIndexable, lastUpdated } from "@/lib/data/official"
import type { SitemapUrl } from "../types"

// «sitemap-hubs.xml»: hubs de datos y herramientas indexables (una URL canónica por intención).
export function hubs(): SitemapUrl[] {
  const dataDate = lastUpdated(["/sueldos"]) ?? "2026-11-29"
  const candidates: SitemapUrl[] = [
    { path: "/sueldos", lastmod: dataDate },
    { path: "/datos/desempleo", lastmod: dataDate },
  ]
  const tools: SitemapUrl[] = [
    { path: "/curriculum", lastmod: "2026-12-01" },
    { path: "/asistente", lastmod: "2026-11-30" },
    { path: "/alertas", lastmod: "2026-12-03" },
    { path: "/herramientas", lastmod: "2026-12-03" },
    { path: "/ruta-salarial", lastmod: "2026-12-03" },
    { path: "/empresas/publicar", lastmod: "2026-12-03" },
  ]
  return [...candidates.filter((u) => isIndexable(u.path)), ...tools]
}

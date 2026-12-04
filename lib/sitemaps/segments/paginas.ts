import { lastUpdated } from "@/lib/data/official"
import type { SitemapUrl } from "../types"

// «sitemap-paginas.xml»: home, institucionales y legales.
// lastmod: fecha real del último cambio de contenido de cada página.
const CONTENT_DATES: Record<string, string> = {
  "/": "2026-11-29",
  "/quienes-somos": "2026-11-29",
  "/privacidad": "2026-11-29",
  "/terminos": "2026-11-29",
  "/prensa": "2026-12-03",
  "/nuestra-promesa": "2026-12-03",
  "/indice/metodologia": "2026-12-03",
  "/bot": "2026-12-03",
  "/empresas/retirar": "2026-12-03",
}

export function paginas(): SitemapUrl[] {
  const dataDate = lastUpdated(["/metodologia", "/datos/descargas"]) ?? "2026-11-29"
  return [
    ...Object.entries(CONTENT_DATES).map(([path, lastmod]) => ({ path, lastmod })),
    { path: "/metodologia", lastmod: dataDate },
    { path: "/fuentes", lastmod: dataDate },
    { path: "/datos/descargas", lastmod: dataDate },
  ]
}

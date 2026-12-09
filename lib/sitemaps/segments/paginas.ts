import { getOfficialDataDate, getParamsRevisedDate, getSnapshotGeneratedDate } from "../dates"
import type { SitemapUrl } from "../types"

// «sitemap-paginas.xml»: home, institucionales y legales con fecha real de datos o revisión.
export function paginas(): SitemapUrl[] {
  const dataDate = getOfficialDataDate(["/metodologia", "/datos/descargas"])
  const paramsDate = getParamsRevisedDate()
  const snapshotDate = getSnapshotGeneratedDate()

  return [
    { path: "/", lastmod: snapshotDate },
    { path: "/quienes-somos", lastmod: paramsDate },
    { path: "/privacidad", lastmod: paramsDate },
    { path: "/terminos", lastmod: paramsDate },
    { path: "/prensa", lastmod: dataDate },
    { path: "/nuestra-promesa", lastmod: paramsDate },
    { path: "/indice/metodologia", lastmod: dataDate },
    { path: "/bot", lastmod: snapshotDate },
    { path: "/empresas/retirar", lastmod: snapshotDate },
    { path: "/metodologia", lastmod: dataDate },
    { path: "/fuentes", lastmod: snapshotDate },
    { path: "/datos/descargas", lastmod: dataDate },
  ]
}

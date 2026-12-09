import { EMPRESA_GUIAS } from "@/content/empresas-guias"
import {
  getEmployerCompetitor,
  getLatestCompetitorsVerifiedDate,
  isCompetitorComparisonIndexable,
} from "@/lib/empresas/competitors"
import type { SitemapUrl } from "../types"

const COMPARISON_SLUGS = [
  { id: "laborum", path: "/empresas/alternativa-a-laborum" },
  { id: "computrabajo", path: "/empresas/alternativa-a-computrabajo" },
  { id: "trabajando", path: "/empresas/alternativa-a-trabajando" },
  { id: "chiletrabajos", path: "/empresas/alternativa-a-chiletrabajos" },
] as const

export function empresasGuias(): SitemapUrl[] {
  const latestCompetitorDate = getLatestCompetitorsVerifiedDate()
  const urls: SitemapUrl[] = [
    { path: "/empresas/precios", lastmod: latestCompetitorDate },
    { path: "/empresas/portales-de-empleo-chile", lastmod: latestCompetitorDate },
  ]

  for (const item of COMPARISON_SLUGS) {
    const portal = getEmployerCompetitor(item.id)
    if (portal && isCompetitorComparisonIndexable(portal)) {
      const lastmod = portal.hechos[0]?.verificadoEl ?? latestCompetitorDate
      urls.push({ path: item.path, lastmod })
    }
  }

  for (const guia of EMPRESA_GUIAS) {
    urls.push({ path: `/empresas/guias/${guia.slug}`, lastmod: guia.dateModified })
  }

  return urls
}

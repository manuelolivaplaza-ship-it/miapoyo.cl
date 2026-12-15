import "server-only"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { siteConfig } from "@/lib/site"
import { carreras } from "./segments/carreras"
import { empleos } from "./segments/empleos"
import { empleosFacetas } from "./segments/empleos-facetas"
import { empresas, empresasFromOffers } from "./segments/empresas"
import { empresasGuias } from "./segments/empresas-guias"
import { guias } from "./segments/guias"
import { habilidades } from "./segments/habilidades"
import { herramientas } from "./segments/herramientas"
import { hubs, hubsFromOffers } from "./segments/hubs"
import { loadHysteresisMap } from "@/lib/seo/hysteresis-store"
import { indice } from "./segments/indice"
import { paginas } from "./segments/paginas"
import { sueldosCargos } from "./segments/sueldos-cargos"
import { sueldosGrupos } from "./segments/sueldos-grupos"
import { sueldosRegiones } from "./segments/sueldos-regiones"
import type { SitemapSegment, SitemapUrl } from "./types"

// Registro de sitemaps segmentados (P3, P4, P6, P7). Cada segmento vive en su archivo.
export const segments: Record<string, SitemapSegment> = {
  paginas,
  hubs,
  herramientas,
  "sueldos-grupos": sueldosGrupos,
  "sueldos-cargos": sueldosCargos,
  "sueldos-regiones": sueldosRegiones,
  habilidades,
  carreras,
  guias,
  empleos,
  "empleos-facetas": empleosFacetas,
  empresas,
  "empresas-guias": empresasGuias,
  indice,
}

const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const abs = (path: string) => `${siteConfig.url}${path === "/" ? "" : path}`

export function urlsetXml(urls: SitemapUrl[]) {
  const body = urls
    .map((u) => `  <url><loc>${xmlEscape(abs(u.path))}</loc><lastmod>${u.lastmod}</lastmod></url>`)
    .join("\n")
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

export async function buildSitemapIndexXmlFromOffers(offers: CatalogOffer[]) {
  const chileOffers = offers.filter(
    (o) => o.availability !== "closed" && o.source.id !== "jobicy" && !o.isInternationalRemote,
  )

  const hysteresisMap = await loadHysteresisMap()

  const dynamicResolvers: Record<string, () => Promise<SitemapUrl[]> | SitemapUrl[]> = {
    hubs: () => hubsFromOffers(chileOffers, hysteresisMap),
    "empleos-facetas": () => empleosFacetas(chileOffers, hysteresisMap),
    empresas: () => empresasFromOffers(chileOffers, hysteresisMap),
  }

  const resolved = await Promise.all(
    Object.entries(segments).map(async ([name, fn]) => {
      const resolver = dynamicResolvers[name]
      const urls = resolver ? await resolver() : fn()
      return { name, urls }
    }),
  )

  const entries = resolved
    .filter((s) => s.urls.length > 0)
    .map((s) => {
      const lastmod = s.urls.map((u) => u.lastmod).sort().at(-1)
      return `  <sitemap><loc>${abs(`/sitemap-${s.name}.xml`)}</loc><lastmod>${lastmod}</lastmod></sitemap>`
    })
    .join("\n")
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`
}

export async function sitemapIndexXml() {
  const { offers } = await getSearchCatalog({ includeInternational: false })
  return buildSitemapIndexXmlFromOffers(offers)
}

export function xmlResponse(xml: string) {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}

/** Todas las URLs indexables del sitio (para controles de huérfanas y de 200). */
export function allIndexableUrls(): SitemapUrl[] {
  return Object.values(segments).flatMap((fn) => fn())
}

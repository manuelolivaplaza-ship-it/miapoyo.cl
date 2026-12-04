import type { SitemapUrl } from "../types"

// «sitemap-herramientas.xml»: calculadoras y comparadores laborales indexables.
// El hub /herramientas vive en hubs.ts para evitar duplicados entre sitemaps.
export const HERRAMIENTA_PATHS: SitemapUrl[] = [
  { path: "/herramientas/calculadora-sueldo-liquido", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-sueldo-bruto", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-finiquito", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-indemnizacion-anos-de-servicio", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-vacaciones-proporcionales", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-horas-extra", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-gratificacion", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-seguro-de-cesantia", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-jornada-ley-40-horas", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-sueldo-minimo", lastmod: "2026-12-03" },
  { path: "/herramientas/comparador-ofertas-de-trabajo", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-costo-empleador", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-licencia-medica", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-impuesto-aguinaldo-bonos", lastmod: "2026-12-03" },
  { path: "/herramientas/calculadora-reajuste-sueldo", lastmod: "2026-12-03" },
]

export function herramientas(): SitemapUrl[] {
  return HERRAMIENTA_PATHS
}

import { getParamsRevisedDate } from "../dates"
import type { SitemapUrl } from "../types"

const TOOL_SLUGS = [
  "/herramientas/calculadora-sueldo-liquido",
  "/herramientas/calculadora-sueldo-bruto",
  "/herramientas/calculadora-finiquito",
  "/herramientas/calculadora-indemnizacion-anos-de-servicio",
  "/herramientas/calculadora-vacaciones-proporcionales",
  "/herramientas/calculadora-horas-extra",
  "/herramientas/calculadora-gratificacion",
  "/herramientas/calculadora-seguro-de-cesantia",
  "/herramientas/calculadora-jornada-ley-40-horas",
  "/herramientas/calculadora-sueldo-minimo",
  "/herramientas/comparador-ofertas-de-trabajo",
  "/herramientas/calculadora-costo-empleador",
  "/herramientas/calculadora-licencia-medica",
  "/herramientas/calculadora-impuesto-aguinaldo-bonos",
  "/herramientas/calculadora-reajuste-sueldo",
  "/herramientas/generador-descripcion-cargo",
  "/herramientas/plantilla-aviso-empleo",
  "/herramientas/cuanto-ofrecer-sueldo",
]

const paramsDate = getParamsRevisedDate()

// «sitemap-herramientas.xml»: calculadoras y comparadores laborales indexables.
// El hub /herramientas vive en hubs.ts para evitar duplicados entre sitemaps.
export const HERRAMIENTA_PATHS: SitemapUrl[] = TOOL_SLUGS.map((path) => ({
  path,
  lastmod: paramsDate,
}))

export function herramientas(): SitemapUrl[] {
  return HERRAMIENTA_PATHS
}

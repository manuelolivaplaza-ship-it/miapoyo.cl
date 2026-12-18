import "server-only"
import { z } from "zod"
import cambiosJson from "@/data/official/cambios.json"
import cargosJson from "@/data/official/cargos.json"
import carrerasJson from "@/data/official/carreras.json"
import datasetsJson from "@/data/official/datasets.json"
import desempleoJson from "@/data/official/desempleo.json"
import fuentesJson from "@/data/official/fuentes.json"
import informalidadJson from "@/data/official/informalidad.json"
import ipcJson from "@/data/official/ipc.json"
import ocupadosJson from "@/data/official/ocupados.json"
import publicacionJson from "@/data/official/publicacion.json"
import regionesJson from "@/data/official/regiones.json"
import siesCarrerasJson from "@/data/official/sies-carreras.json"
import sueldosJson from "@/data/official/sueldos.json"
import indexacionJson from "@/data/config/indexacion.json"
import umbralesJson from "@/data/config/umbrales.json"
import { majorGroups } from "@/scripts/data/taxonomy/cargos.source"
import {
  cargoSchema,
  careerSchema,
  changelogSchema,
  datasetFileSchema,
  employedSchema,
  indexingConfigSchema,
  informalitySchema,
  ipcSchema,
  publicationSchema,
  regionSchema,
  salaryEstimateSchema,
  siesDatasetSchema,
  sourceSchema,
  thresholdsSchema,
  unemploymentSchema,
  type Provenance,
  type Quality,
  type SalaryEstimate,
  type SourceId,
} from "./schema"

// Se valida al importar: si un archivo no cumple el esquema (por ejemplo, una cifra
// sin fuente o sin fecha), `next build` falla aquí.
export const sources = z.array(sourceSchema).parse(fuentesJson)
export const regions = z.array(regionSchema).parse(regionesJson)
export const cargos = z.array(cargoSchema).parse(cargosJson)
export const careers = z.array(careerSchema).parse(carrerasJson)
export const salaries = z.array(salaryEstimateSchema).parse(sueldosJson)
export const unemployment = z.array(unemploymentSchema).parse(desempleoJson)
export const informality = z.array(informalitySchema).parse(informalidadJson)
export const employed = z.array(employedSchema).parse(ocupadosJson)
export const ipc = z.array(ipcSchema).parse(ipcJson)
export const publication = z.array(publicationSchema).parse(publicacionJson)
export const thresholds = thresholdsSchema.parse(umbralesJson)
export const indexingConfig = indexingConfigSchema.parse(indexacionJson)
export const siesDataset = siesDatasetSchema.parse(siesCarrerasJson)
export const changelog = z.array(changelogSchema).parse(cambiosJson)
export const datasets = z.array(datasetFileSchema).parse(datasetsJson)

export { majorGroups }

/** Calidades que se muestran como cifra. El resto se muestra como «sin dato suficiente». */
export const isPublishable = (q: Quality) => thresholds.publishQualities.includes(q)

export const getSource = (id: SourceId) => {
  const s = sources.find((x) => x.id === id)
  if (!s) throw new Error(`Fuente desconocida: ${id}`)
  return s
}
export const getCargo = (slug: string) => cargos.find((c) => c.slug === slug)
export const getCareer = (slug: string) => careers.find((c) => c.slug === slug)
export const getSiesCareer = (slug: string) => siesDataset.careers.find((c) => c.slug === slug)
export const getCareerSies = (career: { siesSlug?: string | null; slug: string }) =>
  getSiesCareer(career.siesSlug ?? career.slug)
export const getRegion = (slug: string) => regions.find((r) => r.slug === slug)
export const regionName = (slug: string) => (slug === "nacional" ? "Chile" : (getRegion(slug)?.name ?? slug))
export const groupName = (code: string) => (code === "total" ? "Total de personas ocupadas" : (majorGroups[code] ?? code))

export const getSalary = (ciuoCode: string, region = "nacional"): SalaryEstimate | undefined =>
  salaries.find((s) => s.ciuoCode === ciuoCode && s.region === region)

export const getPublication = (path: string) => publication.find((p) => p.path === path)
export const isIndexable = (path: string) => getPublication(path)?.publicable ?? false

/** Mes de los pesos reales, por ejemplo "octubre de 2026". */
export function pricesMonthLabel(month: string) {
  const [y, m] = month.split("-").map(Number)
  const name = new Intl.DateTimeFormat("es-CL", { month: "long" }).format(new Date(Date.UTC(y, m - 1, 15)))
  return `${name} de ${y}`
}

/** "2026-08/2026-10" → "agosto-octubre 2026". */
export function rollingQuarterLabel(period: string) {
  const [a, b] = period.split("/")
  const fmt = (s: string) => {
    const [y, m] = s.split("-").map(Number)
    return new Intl.DateTimeFormat("es-CL", { month: "long" }).format(new Date(Date.UTC(y, m - 1, 15)))
  }
  return `${fmt(a)}-${fmt(b)} ${b.slice(0, 4)}`
}

/** Fecha ISO → "29 de noviembre de 2026". */
export function longDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

/** Datos para el componente «Fuente y fecha». */
export interface SourceNote {
  sourceName: string
  sourceUrl: string
  series: string
  period: string
  downloadedAt: string
  method: string
  n?: number
  methodAnchor: string
}

export function sourceNote(p: Provenance, method: string, n?: number): SourceNote {
  const s = getSource(p.sourceId)
  return {
    sourceName: `${s.publisher.replace(/ \(.+\)$/, "")}, ${s.name}`,
    sourceUrl: s.url,
    series: p.series,
    period: p.referencePeriod,
    downloadedAt: p.downloadedAt,
    method,
    n,
    methodAnchor: p.methodAnchor,
  }
}

/** Última fecha en que cambiaron los datos de una sección (para dateModified y la fecha visible). */
export function lastUpdated(paths: string[]) {
  const dates = changelog.filter((c) => c.affectedPaths.some((p) => paths.includes(p))).map((c) => c.date)
  return dates.sort().at(-1) ?? null
}

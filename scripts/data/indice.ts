/**
 * CSV de una edición del Índice MiApoyo a partir de data/official.
 *
 *   npx tsx scripts/data/indice.ts [AAAA-MM]     (por defecto, la edición más reciente)
 *
 * Escribe public/datos/indice/miapoyo-indice-{edicion}-{parte}.csv. Cada edición queda congelada
 * con los datos vigentes al generarla; no se vuelve a correr para ediciones antiguas.
 * Solo se incluyen estimaciones publicables según el estándar del INE.
 */
import fs from "node:fs"
import path from "node:path"
import { z } from "zod"
import { edicionCsvFile, ediciones } from "../../content/indice/ediciones"
import {
  employedSchema,
  regionSchema,
  salaryEstimateSchema,
  thresholdsSchema,
  unemploymentSchema,
} from "../../lib/data/schema"
import { majorGroups } from "./taxonomy/cargos.source"

const ROOT = process.cwd()
const readJson = <T>(file: string, schema: z.ZodType<T>): T =>
  schema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")))

const thresholds = readJson("data/config/umbrales.json", thresholdsSchema)
const regions = readJson("data/official/regiones.json", z.array(regionSchema))
const salaries = readJson("data/official/sueldos.json", z.array(salaryEstimateSchema))
const unemployment = readJson("data/official/desempleo.json", z.array(unemploymentSchema))
const employed = readJson("data/official/ocupados.json", z.array(employedSchema))

const slug = process.argv[2] ?? ediciones[0].slug
if (!ediciones.some((e) => e.slug === slug)) throw new Error(`Edición desconocida: ${slug}`)

const LICENSE = "CC BY-SA 4.0"
const publishable = (q: string) => (thresholds.publishQualities as string[]).includes(q)
const csvCell = (v: string | number | null | undefined) => {
  if (v === null || v === undefined) return ""
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const toCsv = (header: string[], rows: (string | number | null | undefined)[][]) =>
  [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n"

const attribution = (sources: string) =>
  `Fuente: MiApoyo.cl (https://miapoyo.cl/indice/${slug}), a partir de ${sources}.`

const outDir = path.join(ROOT, "public/datos/indice")
fs.mkdirSync(outDir, { recursive: true })
const write = (part: string, content: string) => {
  const file = path.join(outDir, edicionCsvFile(slug, part))
  fs.writeFileSync(file, content)
  console.log(`${path.relative(ROOT, file)}`)
}

// 1. Sueldo mediano por región (todas las personas ocupadas)
const salaryRows = regions
  .flatMap((r) => {
    const s = salaries.find((x) => x.ciuoCode === "total" && x.region === r.slug)
    return s && publishable(s.stats.p50.quality) ? [{ r, s }] : []
  })
  .sort((a, b) => b.s.stats.p50.value - a.s.stats.p50.value)
write(
  "sueldos-region",
  toCsv(
    ["puesto", "region_codigo_ine", "region", "mediana_liquida_clp", "pesos_de", "n", "calidad", "fuente", "licencia"],
    salaryRows.map(({ r, s }, i) => [
      i + 1,
      r.ineCode,
      r.name,
      Math.round(s.stats.p50.value),
      `pesos de ${s.pricesMonth}`,
      s.n,
      s.stats.p50.quality,
      attribution("INE, Encuesta Suplementaria de Ingresos 2025 e IPC"),
      LICENSE,
    ]),
  ),
)

// 2. Desempleo por región
const unemploymentRows = [{ r: { ineCode: "", name: "Nacional", slug: "nacional" }, u: unemployment.find((x) => x.region === "nacional") }, ...regions.map((r) => ({ r, u: unemployment.find((x) => x.region === r.slug) }))].filter(
  (x) => x.u && publishable(x.u.quality),
)
write(
  "desempleo-region",
  toCsv(
    ["region_codigo_ine", "region", "trimestre_movil", "tasa_desocupacion_pct", "variacion_12m_pp", "calidad", "fuente", "licencia"],
    unemploymentRows.map(({ r, u }) => [
      r.ineCode,
      r.name,
      u!.period,
      u!.rate,
      u!.yearChangePp,
      u!.quality,
      attribution("INE, Encuesta Nacional de Empleo"),
      LICENSE,
    ]),
  ),
)

// 3. Ocupados por gran grupo (nacional)
const employedRows = Object.keys(majorGroups)
  .flatMap((code) => {
    const e = employed.find((x) => x.ciuoCode === code && x.region === "nacional")
    return e && publishable(e.employed.quality) ? [{ code, e }] : []
  })
  .sort((a, b) => a.code.localeCompare(b.code, "es", { numeric: true }))
write(
  "ocupados-grupo",
  toCsv(
    ["grupo_ciuo08cl", "grupo_nombre", "trimestre_movil", "ocupados", "variacion_12m_personas", "variacion_12m_pct", "calidad", "fuente", "licencia"],
    employedRows.map(({ code, e }) => [
      code,
      majorGroups[code],
      e.period,
      e.employed.value,
      e.yearChange,
      e.yearChangePct,
      e.employed.quality,
      attribution("INE, Encuesta Nacional de Empleo"),
      LICENSE,
    ]),
  ),
)

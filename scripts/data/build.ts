/**
 * Arma los datos publicables de MiApoyo a partir de las estimaciones oficiales.
 *
 *   npx tsx scripts/data/esi.ts     → data/official/generated/esi-2025-estimates.json
 *   npx tsx scripts/data/ene.ts     → data/official/generated/ene-estimates.json
 *   npx tsx scripts/data/build.ts   → data/official/*.json, public/datos/*.csv
 *
 * No calcula estadísticas nuevas: deflacta, aplica los umbrales del INE, arma la
 * taxonomía, los metadatos de publicación y los CSV abiertos. Todo se valida con zod;
 * un registro sin fuente o sin fecha detiene el proceso.
 */
import fs from "node:fs"
import path from "node:path"
import { z } from "zod"
import {
  buildCarrerasPublicationEntries,
  filterActiveChileSnapshotOffers,
  matchCareerToSies,
  summarizeCareerSies,
} from "../../lib/data/carreras-sies"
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
  type DatasetFile,
  type Publication,
  type Quality,
  type SalaryEstimate,
} from "../../lib/data/schema"
import { buildCargos, majorGroups } from "./taxonomy/cargos.source"
import { careerSources } from "./taxonomy/carreras.source"

const ROOT = process.cwd()
const OFFICIAL = path.join(ROOT, "data/official")
const PUBLIC_DATA = path.join(ROOT, "public/datos")
const SITE = "https://miapoyo.cl"
const LICENSE = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/deed.es" }

const readJson = <T>(file: string, schema: z.ZodType<T>): T => schema.parse(JSON.parse(fs.readFileSync(file, "utf8")))
const writeJson = (file: string, data: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n")
}

// ---------- Entradas ----------
const thresholds = readJson(path.join(ROOT, "data/config/umbrales.json"), thresholdsSchema)
const indexingConfig = readJson(path.join(ROOT, "data/config/indexacion.json"), indexingConfigSchema)
const regions = readJson(path.join(OFFICIAL, "regiones.json"), z.array(regionSchema))
const ipc = readJson(path.join(OFFICIAL, "ipc.json"), z.array(ipcSchema))
const sources = readJson(path.join(OFFICIAL, "fuentes.json"), z.array(sourceSchema))
const siesDataset = readJson(path.join(OFFICIAL, "sies-carreras.json"), siesDatasetSchema)
const careerTexts = z.record(z.string(), z.string()).parse(
  JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/data/taxonomy/carreras-textos.json"), "utf8")),
)
const jobsSnapshotRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "data/generated/jobs-snapshot.json"), "utf8"))
const activeChileOffers = filterActiveChileSnapshotOffers(jobsSnapshotRaw)
const publicacionFile = path.join(OFFICIAL, "publicacion.json")
const previousPublicacion: Publication[] = fs.existsSync(publicacionFile)
  ? z.array(publicationSchema).safeParse(JSON.parse(fs.readFileSync(publicacionFile, "utf8"))).data ?? []
  : []

const esi = JSON.parse(fs.readFileSync(path.join(OFFICIAL, "generated/esi-2025-estimates.json"), "utf8"))
const ene = JSON.parse(fs.readFileSync(path.join(OFFICIAL, "generated/ene-estimates.json"), "utf8"))

const DOWNLOAD_DATE = "2026-11-29"
const regionSlug = (code: number | string) =>
  code === "nacional" ? "nacional" : (regions.find((r) => r.ineCode === Number(code))?.slug ?? `region-${code}`)

// ---------- Calidad (estándar INE) ----------
function qualityFromCv(n: number, gdl: number, cv: number | null): Quality {
  if (n < thresholds.minN || gdl < thresholds.minGdl || cv === null) return "no fiable"
  if (cv <= thresholds.maxCvReliable) return "fiable"
  if (cv <= thresholds.maxCvLowReliability) return "poco fiable"
  return "no fiable"
}

// ---------- Deflactor ----------
const ipcBase = ipc.find((i) => i.month === "2025-10")
const ipcTarget = ipc.find((i) => i.month === "2026-10")
if (!ipcBase || !ipcTarget) throw new Error("Faltan los índices IPC de octubre 2025 y octubre 2026")
const deflator = ipcTarget.index / ipcBase.index
const PRICES_MONTH = ipcTarget.month

// ---------- Sueldos (ESI) ----------
const esiProvenance = {
  sourceId: "ine-esi" as const,
  series: "ESI 2025, base de personas (esi_2025_personas.csv), deflactada con IPC oct 2025 → oct 2026",
  referencePeriod: "2025 (octubre a diciembre)",
  downloadedAt: DOWNLOAD_DATE,
  methodAnchor: "sueldos",
  nivel: "grupo-ciuo1" as const,
}

type RawStat = { value: number; se: number | null; cv: number | null }
const sueldos: SalaryEstimate[] = esi.estimates.map((e: Record<string, unknown>) => {
  const n = e.rnp as number
  const gdl = e.gdl as number
  const stat = (raw: RawStat) => ({
    value: Math.round(raw.value * deflator),
    valueNominal: raw.value,
    se: raw.se,
    cv: raw.cv,
    quality: qualityFromCv(n, gdl, raw.cv),
  })
  return salaryEstimateSchema.parse({
    ciuoCode: e.ciuo1 as string,
    ciuoLevel: 1,
    region: regionSlug(e.region as number | string),
    n,
    gdl,
    population: Math.round(e.population as number),
    basis: "liquido",
    prices: "real",
    pricesMonth: PRICES_MONTH,
    stats: {
      p10: stat(e.p10 as RawStat),
      p25: stat(e.p25 as RawStat),
      p50: stat(e.p50 as RawStat),
      p75: stat(e.p75 as RawStat),
      p90: stat(e.p90 as RawStat),
      media: stat(e.mean as RawStat),
    },
    provenance: esiProvenance,
  })
})

const casenFile = path.join(OFFICIAL, "generated/casen-estimates.json")
if (fs.existsSync(casenFile)) {
  const rawCasen = z.array(salaryEstimateSchema).parse(JSON.parse(fs.readFileSync(casenFile, "utf8")))
  const validCasen = rawCasen.filter(
    (est) =>
      est.ciuoLevel === 4 &&
      /^\d{4}$/.test(est.ciuoCode) &&
      est.n >= thresholds.minN &&
      est.gdl >= thresholds.minGdl &&
      thresholds.publishQualities.includes(est.stats.p50.quality),
  )
  sueldos.push(...validCasen)
}

// ---------- ENE ----------
const eneProvenance = {
  sourceId: "ine-ene" as const,
  series: "ENE, bases trimestrales ago-oct 2026 (ene-2026-09-aso.csv) y ago-oct 2025 (ene-2025-09-aso.csv)",
  referencePeriod: ene.periods.current as string,
  downloadedAt: DOWNLOAD_DATE,
  methodAnchor: "desempleo",
  nivel: "grupo-ciuo1" as const,
}
const eneCurrent = ene.periods.current as string

const desempleo = (ene.unemployment as Record<string, unknown>[])
  .filter((u) => u.period === eneCurrent)
  .map((u) =>
    unemploymentSchema.parse({
      region: regionSlug(u.region as number | string),
      period: u.period,
      rate: u.rate,
      se: u.se,
      n: u.rnp,
      gdl: u.gdl,
      quality: u.quality,
      yearChangePp: u.yearChangePp ?? null,
      bySex: u.bySex ?? undefined,
      searchDuration: u.searchDuration ?? undefined,
      provenance: eneProvenance,
    }),
  )

const informalidad = (ene.informality as Record<string, unknown>[])
  .filter((u) => u.period === eneCurrent)
  .map((u) =>
    informalitySchema.parse({
      region: regionSlug(u.region as number | string),
      period: u.period,
      rate: u.rate,
      se: u.se,
      quality: u.quality,
      yearChangePp: u.yearChangePp ?? null,
      provenance: { ...eneProvenance, methodAnchor: "informalidad" },
    }),
  )

const ocupados = (ene.employed as Record<string, unknown>[])
  .filter((u) => u.period === eneCurrent && u.ciuo1 !== "999")
  .map((u) =>
    employedSchema.parse({
      ciuoCode: u.ciuo1,
      region: regionSlug(u.region as number | string),
      period: u.period,
      employed: { value: u.value, se: u.se, cv: u.cv, quality: u.quality },
      n: u.rnp,
      gdl: u.gdl,
      yearChange: u.yearChange ?? null,
      yearChangePct: u.yearChangePct ?? null,
      informality:
        u.informalityRate == null
          ? null
          : {
              value: u.informalityRate,
              se: u.informalitySe ?? null,
              cv:
                u.informalityRate && u.informalitySe != null
                  ? Math.round(((u.informalitySe as number) / (u.informalityRate as number)) * 10000) / 100
                  : null,
              quality: u.informalityQuality,
            },
      provenance: { ...eneProvenance, methodAnchor: "ocupados" },
    }),
  )

// ---------- Taxonomía ----------
const rawCargos = buildCargos().map((k) => {
  const mapped = careerSources.filter((c) => c.cargoSlugs.includes(k.slug)).map((c) => c.slug)
  return { ...k, relatedCareers: [...new Set([...k.relatedCareers, ...mapped])] }
})
const cargos = z.array(cargoSchema).parse(rawCargos)
const siesProvenanceBase = {
  sourceId: "mifuturo-sies" as const,
  series: `Buscadores SIES ${siesDataset.edition} (mifuturo.cl), pesos de ${siesDataset.pricesMonthLabel}`,
  referencePeriod: siesDataset.edition,
  downloadedAt: siesDataset.downloadedAt,
  methodAnchor: "carreras",
  nivel: "grupo-ciuo1" as const,
}
const carreras = z.array(careerSchema).parse(
  careerSources.map((c) => {
    const text = careerTexts[c.slug]
    if (!text) throw new Error(`Falta texto interpretativo para carrera ${c.slug} en carreras-textos.json`)
    const siesMatch = matchCareerToSies(c, siesDataset)
    const summary = summarizeCareerSies(siesMatch)
    const indicators = []
    if (summary?.employability1yPct != null) {
      indicators.push({
        indicator: "empleabilidad_1er_anio" as const,
        value: summary.employability1yPct,
        unit: "%",
        provenance: siesProvenanceBase,
      })
    }
    if (summary?.income4yClp != null) {
      indicators.push({
        indicator: "ingreso_4to_anio" as const,
        value: summary.income4yClp,
        unit: "CLP",
        provenance: siesProvenanceBase,
      })
    }
    return {
      ...c,
      indicators,
      analysisText: text,
    }
  }),
)

for (const c of carreras) {
  for (const s of c.cargoSlugs) if (!cargos.some((k) => k.slug === s)) throw new Error(`Carrera ${c.slug}: cargo ${s} no existe`)
}
for (const k of cargos) {
  for (const s of k.relatedCareers) if (!carreras.some((c) => c.slug === s)) throw new Error(`Cargo ${k.slug}: carrera ${s} no existe`)
}

// ---------- Publicación ----------
const isPublishable = (q: Quality) => thresholds.publishQualities.includes(q)
const salaryAt = (code: string, region: string) => sueldos.find((s) => s.ciuoCode === code && s.region === region)
const thresholdText = `n ≥ ${thresholds.minN}, gdl ≥ ${thresholds.minGdl}, CV ≤ ${thresholds.maxCvReliable} % (estándar INE)`

const publicacion: Publication[] = []
const pub = (p: Omit<Publication, "updatedAt" | "threshold"> & { threshold?: string }) =>
  publicacion.push(publicationSchema.parse({ threshold: thresholdText, updatedAt: DOWNLOAD_DATE, ...p }))

for (const p of ["/metodologia", "/fuentes", "/datos/descargas", "/quienes-somos"]) {
  pub({ path: p, publicable: true, reason: "Página institucional o de metodología.", threshold: "No aplica", warnings: [] })
}

const desempleoOk = desempleo.filter((d) => isPublishable(d.quality))
pub({
  path: "/datos/desempleo",
  publicable: desempleoOk.length >= 17,
  reason: `${desempleoOk.length} de 17 estimaciones de desempleo (nacional y regiones) son fiables.`,
  warnings: [],
})

const groupMembers = (code: string) => cargos.filter((c) => c.dataGroup.code === code).map((c) => c.slug)

for (const cargo of cargos) {
  const national = salaryAt(cargo.dataGroup.code, "nacional")
  const ok = national ? isPublishable(national.stats.p50.quality) : false
  const shared = groupMembers(cargo.dataGroup.code).filter((s) => s !== cargo.slug)
  const warnings = [
    `Sueldo del gran grupo CIUO ${cargo.dataGroup.code} (${cargo.dataGroup.name}); la ESI pública no trae el código de 4 dígitos ${cargo.ciuo.code}.`,
    `Comparte cifras de sueldo con ${shared.length} cargos del piloto: ${shared.join(", ")}.`,
    "Habilidades (SENCE SABE): sin dato hasta tener permiso de reutilización.",
  ]
  pub({
    path: `/sueldos/${cargo.slug}`,
    publicable: ok,
    reason: ok
      ? `Mediana nacional del grupo ${cargo.dataGroup.code} fiable (n = ${national?.n}, CV ${national?.stats.p50.cv} %).`
      : "La mediana nacional del grupo no cumple el estándar.",
    warnings,
  })
  for (const r of regions) {
    const cell = salaryAt(cargo.dataGroup.code, r.slug)
    const okCell = cell ? isPublishable(cell.stats.p50.quality) : false
    pub({
      path: `/sueldos/${cargo.slug}/${r.slug}`,
      publicable: okCell,
      reason: cell
        ? `Mediana del grupo ${cargo.dataGroup.code} en ${r.name}: ${cell.stats.p50.quality} (n = ${cell.n}, gdl = ${cell.gdl}, CV ${cell.stats.p50.cv} %).`
        : `Sin registros del grupo ${cargo.dataGroup.code} en ${r.name}.`,
      warnings: okCell ? [warnings[0]] : [],
    })
  }
}

pub({ path: "/sueldos", publicable: true, reason: "Hub con sueldos fiables por gran grupo ocupacional.", warnings: [] })
for (const code of ["1", "2", "3", "4", "5", "6", "7", "8", "9"]) {
  const groupSalary = salaryAt(code, "nacional")
  const groupOk = groupSalary ? isPublishable(groupSalary.stats.p50.quality) : false
  pub({
    path: `/sueldos/grupo/${code}`,
    publicable: groupOk,
    reason: groupOk
      ? `Hogar canónico del gran grupo CIUO ${code} (${majorGroups[code] ?? code}) con mediana fiable (n = ${groupSalary?.n}, CV ${groupSalary?.stats.p50.cv} %).`
      : `La mediana nacional del gran grupo CIUO ${code} no cumple el estándar.`,
    warnings: [],
  })
}
const carrerasPub = buildCarrerasPublicationEntries(carreras, {
  siesDataset,
  cargos,
  employed: ocupados,
  activeChileOffers,
  thresholds,
  indexingConfig,
  previousPublicacion,
  updatedAt: siesDataset.downloadedAt,
})
publicacion.push(...carrerasPub.entries)

// ---------- Fuentes: estado tras esta actualización ----------
const updatedSources = sources.map((s) => {
  if (s.id === "ine-esi") return { ...s, status: "activa" as const, lastDownload: DOWNLOAD_DATE, latestPeriod: "ESI 2025 (oct-dic 2025)", notes: "Microdatos públicos con ocupación solo a 1 dígito CIUO (gran grupo)." }
  if (s.id === "ine-ene") return { ...s, status: "activa" as const, lastDownload: DOWNLOAD_DATE, latestPeriod: eneCurrent, notes: "Microdatos trimestrales en CSV. Ocupación a 1 dígito CIUO." }
  if (s.id === "ine-ipc") return { ...s, status: "activa" as const, lastDownload: DOWNLOAD_DATE, latestPeriod: "2026-10", notes: "Índices tomados de los boletines estadísticos nº 324 y nº 336." }
  return s
})

// ---------- CSV abiertos ----------
const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return ""
  const s = String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const toCsv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n"
const regionCode = (slug: string) => (slug === "nacional" ? "" : regions.find((r) => r.slug === slug)?.ineCode ?? "")
const regionLabel = (slug: string) => (slug === "nacional" ? "Nacional" : regions.find((r) => r.slug === slug)?.name ?? slug)
const groupLabel = (code: string) => (code === "total" ? "Total ocupados" : majorGroups[code] ?? code)

const datasets: DatasetFile[] = []

{
  const file = "miapoyo-sueldos-grupo-ocupacional-region-esi-2025.csv"
  const attribution = `Fuente: MiApoyo.cl (${SITE}/datos/descargas), a partir de INE, Encuesta Suplementaria de Ingresos 2025 e IPC.`
  const rows: unknown[][] = []
  for (const s of sueldos) {
    for (const key of ["p10", "p25", "p50", "p75", "p90", "media"] as const) {
      const st = s.stats[key]
      if (!isPublishable(st.quality)) continue
      rows.push([s.ciuoCode, groupLabel(s.ciuoCode), regionCode(s.region), regionLabel(s.region), key, st.value, `pesos de ${PRICES_MONTH}`, st.valueNominal, st.se, st.cv, s.n, s.gdl, st.quality, "liquido", attribution, LICENSE.name])
    }
  }
  const header = ["grupo_ciuo08cl", "grupo_nombre", "region_codigo_ine", "region", "estadistico", "valor_real_clp", "pesos_de", "valor_nominal_clp", "error_estandar_nominal", "cv_pct", "n", "gdl", "calidad", "tipo_ingreso", "fuente", "licencia"]
  fs.mkdirSync(PUBLIC_DATA, { recursive: true })
  fs.writeFileSync(path.join(PUBLIC_DATA, file), toCsv(header, rows))
  datasets.push(
    datasetFileSchema.parse({
      file,
      title: "Sueldos por gran grupo ocupacional y región (ESI 2025)",
      description: "Ingreso líquido mensual de la ocupación principal: percentiles 10, 25, 50, 75 y 90 y promedio, por gran grupo CIUO-08.CL y región, en pesos reales. Solo estimaciones fiables según el estándar INE.",
      rows: rows.length,
      sourceIds: ["ine-esi", "ine-ipc"],
      license: LICENSE.name,
      licenseUrl: LICENSE.url,
      attribution,
      temporalCoverage: "2025-10/2025-12",
      updatedAt: DOWNLOAD_DATE,
      methodAnchor: "sueldos",
    }),
  )
}

{
  const file = "miapoyo-desempleo-region-ene-2026-ago-oct.csv"
  const attribution = `Fuente: MiApoyo.cl (${SITE}/datos/descargas), a partir de INE, Encuesta Nacional de Empleo.`
  const rows = desempleo
    .filter((d) => isPublishable(d.quality))
    .map((d) => [regionCode(d.region), regionLabel(d.region), d.period, d.rate, d.se, d.n, d.gdl, d.quality, d.yearChangePp, attribution, LICENSE.name])
  fs.writeFileSync(
    path.join(PUBLIC_DATA, file),
    toCsv(["region_codigo_ine", "region", "trimestre_movil", "tasa_desocupacion_pct", "error_estandar_pp", "n", "gdl", "calidad", "variacion_12m_pp", "fuente", "licencia"], rows),
  )
  datasets.push(
    datasetFileSchema.parse({
      file,
      title: "Tasa de desocupación por región (ENE, agosto-octubre 2026)",
      description: "Tasa de desocupación nacional y de las 16 regiones, con error estándar, calidad de la estimación y variación en doce meses.",
      rows: rows.length,
      sourceIds: ["ine-ene"],
      license: LICENSE.name,
      licenseUrl: LICENSE.url,
      attribution,
      temporalCoverage: "2026-08/2026-10",
      updatedAt: DOWNLOAD_DATE,
      methodAnchor: "desempleo",
    }),
  )
}

{
  const file = "miapoyo-ocupados-informalidad-grupo-region-ene-2026-ago-oct.csv"
  const attribution = `Fuente: MiApoyo.cl (${SITE}/datos/descargas), a partir de INE, Encuesta Nacional de Empleo.`
  const rows = ocupados
    .filter((o) => isPublishable(o.employed.quality))
    .map((o) => {
      const inf = o.informality && isPublishable(o.informality.quality) ? o.informality : null
      return [o.ciuoCode, groupLabel(o.ciuoCode), regionCode(o.region), regionLabel(o.region), o.period, o.employed.value, o.employed.cv, o.employed.quality, o.yearChange, o.yearChangePct, inf?.value ?? "", inf?.quality ?? "sin dato suficiente", o.n, o.gdl, attribution, LICENSE.name]
    })
  fs.writeFileSync(
    path.join(PUBLIC_DATA, file),
    toCsv(["grupo_ciuo08cl", "grupo_nombre", "region_codigo_ine", "region", "trimestre_movil", "ocupados", "cv_pct", "calidad", "variacion_12m_personas", "variacion_12m_pct", "tasa_informalidad_pct", "calidad_informalidad", "n", "gdl", "fuente", "licencia"], rows),
  )
  datasets.push(
    datasetFileSchema.parse({
      file,
      title: "Ocupados e informalidad por gran grupo ocupacional y región (ENE, agosto-octubre 2026)",
      description: "Personas ocupadas y tasa de ocupación informal por gran grupo CIUO-08.CL y región, con variación en doce meses. Solo estimaciones fiables.",
      rows: rows.length,
      sourceIds: ["ine-ene"],
      license: LICENSE.name,
      licenseUrl: LICENSE.url,
      attribution,
      temporalCoverage: "2026-08/2026-10",
      updatedAt: DOWNLOAD_DATE,
      methodAnchor: "ocupados",
    }),
  )
}

fs.writeFileSync(
  path.join(PUBLIC_DATA, "LEEME.txt"),
  [
    "Datos abiertos de MiApoyo.cl",
    "",
    `Licencia: ${LICENSE.name} (${LICENSE.url}).`,
    "Se usa CompartirIgual porque los datos de base del INE se publican bajo CC BY-SA 4.0 y esa licencia exige lo mismo para las obras derivadas.",
    "",
    "Cómo citar:",
    `«Fuente: MiApoyo.cl (${SITE}), a partir de INE, Encuesta Suplementaria de Ingresos 2025» o «a partir de INE, Encuesta Nacional de Empleo», según el archivo.`,
    "Enlaza a la página de origen o a https://miapoyo.cl e indica si modificaste los datos. El INE no respalda este análisis.",
    "",
    "Archivos:",
    ...datasets.map((d) => `- ${d.file}: ${d.title}. ${d.rows} filas.`),
    "",
    `Método, umbrales de calidad y limitaciones: ${SITE}/metodologia`,
    `Actualizado: ${DOWNLOAD_DATE}`,
    "",
  ].join("\n"),
)

// ---------- Registro de cambios ----------
const changelog = z.array(changelogSchema).parse([
  {
    date: DOWNLOAD_DATE,
    sourceIds: ["ine-esi", "ine-ene", "ine-ipc"],
    summary:
      "Primera carga de datos oficiales: sueldos ESI 2025 por gran grupo ocupacional y región (pesos de octubre 2026), desempleo, ocupados e informalidad ENE agosto-octubre 2026.",
    affectedPaths: ["/sueldos", "/datos/desempleo", "/carreras", "/datos/descargas", "/metodologia"],
  },
  {
    date: siesDataset.downloadedAt,
    sourceIds: ["mifuturo-sies"],
    summary:
      `Integración SIES ${siesDataset.edition} (mifuturo.cl): 189 carreras genéricas, expansión del catálogo a ${carreras.length} carreras mapeadas a cargos CIUO, evaluación A4 con histéresis y 5 rankings A5.`,
    affectedPaths: ["/carreras", "/carreras/rankings", "/fuentes", "/metodologia"],
  },
])

// ---------- Escritura ----------
writeJson(path.join(OFFICIAL, "sueldos.json"), sueldos)
writeJson(path.join(OFFICIAL, "desempleo.json"), desempleo)
writeJson(path.join(OFFICIAL, "informalidad.json"), informalidad)
writeJson(path.join(OFFICIAL, "ocupados.json"), ocupados)
writeJson(path.join(OFFICIAL, "cargos.json"), cargos)
writeJson(path.join(OFFICIAL, "carreras.json"), carreras)
writeJson(path.join(OFFICIAL, "publicacion.json"), publicacion)
writeJson(path.join(OFFICIAL, "fuentes.json"), updatedSources)
writeJson(path.join(OFFICIAL, "cambios.json"), changelog)
writeJson(path.join(OFFICIAL, "datasets.json"), datasets)

// ---------- Informe ----------
const cargoPages = publicacion.filter((p) => /^\/sueldos\/[^/]+$/.test(p.path) && p.path !== "/sueldos")
const regionPages = publicacion.filter((p) => /^\/sueldos\/[^/]+\/[^/]+$/.test(p.path))
console.log(`Deflactor IPC ${ipcBase.month} → ${ipcTarget.month}: ${deflator.toFixed(5)}`)
console.log(`Sueldos: ${sueldos.length} dominios`)
console.log(`Cargos publicables: ${cargoPages.filter((p) => p.publicable).length}/${cargoPages.length}`)
console.log(`Cargo × región publicables: ${regionPages.filter((p) => p.publicable).length}/${regionPages.length}`)
console.log(`Carreras publicables: ${carrerasPub.evaluations.filter((e) => e.indexable).length}/${carreras.length} (hub /carreras: ${carrerasPub.hubIndexable ? "indexable" : "noindex"})`)
console.log(`Rankings A5 indexables: ${carrerasPub.rankings.filter((r) => r.indexable).length}/${carrerasPub.rankings.length}`)
console.log(`Desempleo fiable: ${desempleoOk.length}/17`)
for (const d of datasets) console.log(`CSV ${d.file}: ${d.rows} filas`)

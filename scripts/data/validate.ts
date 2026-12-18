/**
 * Valida todos los archivos de data/official contra el esquema. Corre antes de
 * `next build` (script prebuild): un dato sin fuente, periodo o fecha rompe el build.
 */
import fs from "node:fs"
import path from "node:path"
import { z } from "zod"
import {
  CAREER_RANKING_SLUGS,
  computeSiesFreshness,
  countAnalysisWords,
  jaccardSimilarity,
  shingleSet,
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
  laborParamsSchema,
  publicationSchema,
  regionSchema,
  salaryEstimateSchema,
  siesDatasetSchema,
  sourceSchema,
  thresholdsSchema,
  unemploymentSchema,
} from "../../lib/data/schema"

const dir = path.join(process.cwd(), "data/official")
const files: [string, z.ZodType][] = [
  ["fuentes.json", z.array(sourceSchema)],
  ["regiones.json", z.array(regionSchema)],
  ["cargos.json", z.array(cargoSchema)],
  ["carreras.json", z.array(careerSchema)],
  ["sies-carreras.json", siesDatasetSchema],
  ["sueldos.json", z.array(salaryEstimateSchema)],
  ["desempleo.json", z.array(unemploymentSchema)],
  ["informalidad.json", z.array(informalitySchema)],
  ["ocupados.json", z.array(employedSchema)],
  ["ipc.json", z.array(ipcSchema)],
  ["publicacion.json", z.array(publicationSchema)],
  ["cambios.json", z.array(changelogSchema)],
  ["datasets.json", z.array(datasetFileSchema)],
]

let failed = false
for (const [file, schema] of files) {
  const result = schema.safeParse(JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")))
  if (result.success) {
    console.log(`ok  ${file}`)
  } else {
    failed = true
    console.error(`ERROR ${file}\n${z.prettifyError(result.error)}`)
  }
}
const thresholds = thresholdsSchema.parse(
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/config/umbrales.json"), "utf8")),
)
const indexingConfigParsed = indexingConfigSchema.safeParse(
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/config/indexacion.json"), "utf8")),
)
if (indexingConfigParsed.success) {
  console.log("ok  data/config/indexacion.json")
} else {
  failed = true
  console.error(`ERROR data/config/indexacion.json\n${z.prettifyError(indexingConfigParsed.error)}`)
}

// Validar parametros-laborales.json y verificar antigüedad de revisadoEl / consultadoEl.
const rawLaborParams = JSON.parse(fs.readFileSync(path.join(dir, "parametros-laborales.json"), "utf8"))
const laborParamsParsed = laborParamsSchema.safeParse(rawLaborParams)
if (laborParamsParsed.success) {
  console.log("ok  parametros-laborales.json")
  const nowMs = Date.now()
  const dayMs = 86_400_000
  const checkDateAge = (label: string, iso: string) => {
    const parsedMs = Date.parse(`${iso}T00:00:00Z`)
    if (Number.isNaN(parsedMs)) return
    const ageDays = Math.floor((nowMs - parsedMs) / dayMs)
    if (ageDays > thresholds.paramsFailAgeDays) {
      failed = true
      console.error(
        `ERROR parametros-laborales.json: ${label} (${iso}) tiene ${ageDays} días (máximo permitido: ${thresholds.paramsFailAgeDays}).`,
      )
    } else if (ageDays > thresholds.paramsWarnAgeDays) {
      console.warn(
        `ADVERTENCIA parametros-laborales.json: ${label} (${iso}) tiene ${ageDays} días (umbral de aviso: ${thresholds.paramsWarnAgeDays}).`,
      )
    }
  }
  checkDateAge("revisadoEl", laborParamsParsed.data.revisadoEl)
  for (const [key, detail] of Object.entries(laborParamsParsed.data.parametrosDetalle)) {
    checkDateAge(`parametrosDetalle.${key}.consultadoEl`, detail.consultadoEl)
  }
} else {
  failed = true
  console.error(`ERROR parametros-laborales.json\n${z.prettifyError(laborParamsParsed.error)}`)
}

// Toda fuente usada en una cifra tiene que estar activa y con permiso de reutilización.
const sources = z.array(sourceSchema).parse(JSON.parse(fs.readFileSync(path.join(dir, "fuentes.json"), "utf8")))
const used = new Set<string>()
for (const file of ["sueldos.json", "desempleo.json", "informalidad.json", "ocupados.json", "ipc.json"]) {
  for (const row of JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"))) used.add(row.provenance.sourceId)
}
const carrerasParsed = z.array(careerSchema).safeParse(JSON.parse(fs.readFileSync(path.join(dir, "carreras.json"), "utf8")))
if (carrerasParsed.success) {
  for (const c of carrerasParsed.data) {
    for (const ind of c.indicators) used.add(ind.provenance.sourceId)
  }
}
const siesParsed = siesDatasetSchema.safeParse(JSON.parse(fs.readFileSync(path.join(dir, "sies-carreras.json"), "utf8")))
if (siesParsed.success) {
  used.add(siesParsed.data.sourceId)
  const freshness = computeSiesFreshness(siesParsed.data.downloadedAt, thresholds)
  if (freshness.isFail) {
    failed = true
    console.error(
      `ERROR sies-carreras.json: downloadedAt (${siesParsed.data.downloadedAt}) tiene ${freshness.ageDays} días (máximo permitido: ${freshness.failAgeDays}).`,
    )
  } else if (freshness.isWarning) {
    console.warn(
      `ADVERTENCIA sies-carreras.json: downloadedAt (${siesParsed.data.downloadedAt}) tiene ${freshness.ageDays} días (umbral de aviso: ${freshness.warnAgeDays}).`,
    )
  }
}

// Validar carreras expandidas, textos A4 (>=300 palabras en indexables), guiones y similitud Jaccard <= 0.30.
const pubParsed = z.array(publicationSchema).safeParse(JSON.parse(fs.readFileSync(path.join(dir, "publicacion.json"), "utf8")))
const cargosParsed = z.array(cargoSchema).safeParse(JSON.parse(fs.readFileSync(path.join(dir, "cargos.json"), "utf8")))
if (carrerasParsed.success && siesParsed.success && pubParsed.success && cargosParsed.success && indexingConfigParsed.success) {
  const siesSlugs = new Set(siesParsed.data.careers.map((c) => c.slug))
  const cargoSlugsSet = new Set(cargosParsed.data.map((c) => c.slug))
  const pubMap = new Map(pubParsed.data.map((p) => [p.path, p]))
  const cfg = indexingConfigParsed.data

  if (!pubMap.has("/carreras")) {
    failed = true
    console.error("ERROR publicacion.json: falta entrada para /carreras")
  }
  for (const rSlug of CAREER_RANKING_SLUGS) {
    if (!pubMap.has(`/carreras/rankings/${rSlug}`)) {
      failed = true
      console.error(`ERROR publicacion.json: falta entrada para /carreras/rankings/${rSlug}`)
    }
  }

  const indexableShingles: { slug: string; set: Set<string> }[] = []
  for (const c of carrerasParsed.data) {
    if (c.siesSlug && !siesSlugs.has(c.siesSlug)) {
      failed = true
      console.error(`ERROR carreras.json (${c.slug}): siesSlug "${c.siesSlug}" no existe en sies-carreras.json`)
    }
    for (const cs of c.cargoSlugs) {
      if (!cargoSlugsSet.has(cs)) {
        failed = true
        console.error(`ERROR carreras.json (${c.slug}): cargoSlug "${cs}" no existe en cargos.json`)
      }
    }
    if (/[—–]/.test(c.analysisText)) {
      failed = true
      console.error(`ERROR carreras.json (${c.slug}): analysisText contiene guion largo/medio (— o –).`)
    }

    const pubEntry = pubMap.get(`/carreras/${c.slug}`)
    if (!pubEntry) {
      failed = true
      console.error(`ERROR publicacion.json: falta entrada para /carreras/${c.slug}`)
      continue
    }
    if (pubEntry.publicable) {
      const words = countAnalysisWords(c.analysisText)
      if (words < cfg.minAnalysisWords) {
        failed = true
        console.error(`ERROR carreras.json (${c.slug}): indexable con ${words} palabras (mínimo ${cfg.minAnalysisWords}).`)
      }
      indexableShingles.push({ slug: c.slug, set: shingleSet(c.analysisText, 5) })
    }
  }

  const SIMILARITY_MAX = 0.3
  let maxPair = { a: "", b: "", score: 0 }
  for (let i = 0; i < indexableShingles.length; i++) {
    for (let j = i + 1; j < indexableShingles.length; j++) {
      const score = jaccardSimilarity(indexableShingles[i].set, indexableShingles[j].set)
      if (score > maxPair.score) {
        maxPair = { a: indexableShingles[i].slug, b: indexableShingles[j].slug, score }
      }
      if (score > SIMILARITY_MAX) {
        failed = true
        console.error(
          `ERROR similitud de texto entre carreras indexables ${indexableShingles[i].slug} y ${indexableShingles[j].slug}: ${score.toFixed(3)} (> ${SIMILARITY_MAX})`,
        )
      }
    }
  }
  console.log(
    `ok  similitud carreras indexables (${indexableShingles.length}): máx Jaccard 5-shingle = ${maxPair.score.toFixed(3)} (${maxPair.a} vs ${maxPair.b})`,
  )
}
for (const id of used) {
  const s = sources.find((x) => x.id === id)
  if (!s || s.status !== "activa" || !s.license.reuseAllowed) {
    failed = true
    console.error(`ERROR la fuente ${id} se usa en datos publicados pero no está activa o no permite reutilización`)
  }
}

// Cada CSV declarado existe.
const datasets = JSON.parse(fs.readFileSync(path.join(dir, "datasets.json"), "utf8")) as { file: string }[]
for (const d of datasets) {
  if (!fs.existsSync(path.join(process.cwd(), "public/datos", d.file))) {
    failed = true
    console.error(`ERROR falta public/datos/${d.file}`)
  }
}

if (failed) process.exit(1)

const isProdOrIndexing = process.env.NODE_ENV === "production" || process.env.MIAPOYO_INDEXING === "on"
if (isProdOrIndexing) {
  const missingLegalVars: string[] = []
  if (!process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim()) missingLegalVars.push("NEXT_PUBLIC_CONTACT_EMAIL")
  if (!process.env.NEXT_PUBLIC_LEGAL_ENTITY?.trim()) missingLegalVars.push("NEXT_PUBLIC_LEGAL_ENTITY")
  if (missingLegalVars.length > 0) {
    console.warn(
      `ADVERTENCIA: faltan variables legales recomendadas para producción/indexación (${missingLegalVars.join(", ")}). Se mostrará texto de respaldo en /privacidad.`,
    )
  }
}

console.log("Datos oficiales válidos.")

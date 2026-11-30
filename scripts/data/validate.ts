/**
 * Valida todos los archivos de data/official contra el esquema. Corre antes de
 * `next build` (script prebuild): un dato sin fuente, periodo o fecha rompe el build.
 */
import fs from "node:fs"
import path from "node:path"
import { z } from "zod"
import {
  cargoSchema,
  careerSchema,
  changelogSchema,
  datasetFileSchema,
  employedSchema,
  informalitySchema,
  ipcSchema,
  publicationSchema,
  regionSchema,
  salaryEstimateSchema,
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
thresholdsSchema.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/config/umbrales.json"), "utf8")))

// Toda fuente usada en una cifra tiene que estar activa y con permiso de reutilización.
const sources = z.array(sourceSchema).parse(JSON.parse(fs.readFileSync(path.join(dir, "fuentes.json"), "utf8")))
const used = new Set<string>()
for (const file of ["sueldos.json", "desempleo.json", "informalidad.json", "ocupados.json", "ipc.json"]) {
  for (const row of JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"))) used.add(row.provenance.sourceId)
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
console.log("Datos oficiales válidos.")

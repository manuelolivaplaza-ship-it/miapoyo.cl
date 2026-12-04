import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { z } from "zod"
import { salaryEstimateSchema, thresholdsSchema, type Quality, type SalaryEstimate } from "../../lib/data/schema"

const ROOT = resolve(process.cwd())
const RAW_DIR = join(ROOT, "data", "raw", "casen")
const OUT_DIR = join(ROOT, "data", "official", "generated")
const OUT_FILE = join(OUT_DIR, "casen-estimates.json")

interface RegionRow {
  slug: string
  ineCode: number
}

interface IpcRow {
  month: string
  index: number
}

interface Observation {
  y1: number
  weight: number
  stratum: string
  cluster: string
}

function printInstructions() {
  console.log(
    [
      "[casen] No se encontraron archivos CSV en data/raw/casen/.",
      "",
      "Para procesar estimaciones CASEN por ocupacion CIUO-08 a 4 digitos (oficio4_08):",
      "1. Descarga la base de datos CASEN vigente desde BIDAT (observatorio.ministeriodesarrollosocial.gob.cl).",
      "2. Exporta o guarda el microdato en formato CSV (con columnas oficio4_08, y1, region, expr/expc, varstrat, varunit) dentro de:",
      `   ${RAW_DIR}`,
      "3. Vuelve a ejecutar: npx tsx scripts/data/casen.ts",
      "",
      "Saliendo con codigo 0 (sin cambios).",
    ].join("\n"),
  )
}

function detectDelimiter(headerLine: string): string {
  const semicolons = (headerLine.match(/;/g) ?? []).length
  const commas = (headerLine.match(/,/g) ?? []).length
  return semicolons > commas ? ";" : ","
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = []
  let current = ""
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(current.trim())
      current = ""
    } else {
      current += ch
    }
  }
  out.push(current.trim())
  return out
}

function weightedQuantile(sorted: { val: number; w: number }[], q: number, totalW: number): number {
  if (sorted.length === 0 || totalW <= 0) return 0
  const target = q * totalW
  let acc = 0
  for (const item of sorted) {
    acc += item.w
    if (acc >= target) return item.val
  }
  return sorted[sorted.length - 1].val
}

function evaluateQuality(
  n: number,
  gdl: number,
  cv: number | null,
  thresholds: z.infer<typeof thresholdsSchema>,
): Quality {
  if (n < thresholds.minN || gdl < thresholds.minGdl || cv === null) return "no fiable"
  if (cv <= thresholds.maxCvReliable) return "fiable"
  if (cv <= thresholds.maxCvLowReliability) return "poco fiable"
  return "no fiable"
}

function computeStatsForCell(
  obs: Observation[],
  deflator: number,
  thresholds: z.infer<typeof thresholdsSchema>,
) {
  const n = obs.length
  const clusters = new Set(obs.map((o) => o.cluster))
  const strata = new Set(obs.map((o) => o.stratum))
  const gdl = Math.max(0, clusters.size - strata.size)

  const totalW = obs.reduce((sum, o) => sum + o.weight, 0)
  const sumW2 = obs.reduce((sum, o) => sum + o.weight * o.weight, 0)
  const nEff = sumW2 > 0 ? (totalW * totalW) / sumW2 : 0

  const meanNominal = totalW > 0 ? obs.reduce((sum, o) => sum + o.y1 * o.weight, 0) / totalW : 0
  const variance =
    totalW > 0
      ? obs.reduce((sum, o) => sum + o.weight * (o.y1 - meanNominal) * (o.y1 - meanNominal), 0) / totalW
      : 0
  const sd = Math.sqrt(Math.max(0, variance))
  const meanSe = nEff > 1 ? sd / Math.sqrt(nEff) : null

  const sorted = [...obs]
    .map((o) => ({ val: o.y1, w: o.weight }))
    .sort((a, b) => a.val - b.val)

  const makeStat = (nominal: number, seFactor = 1) => {
    const se = meanSe !== null ? Number((meanSe * seFactor * deflator).toFixed(2)) : null
    const realVal = Math.round(nominal * deflator)
    const cv = se !== null && realVal > 0 ? Number(((se / realVal) * 100).toFixed(2)) : null
    return {
      value: realVal,
      valueNominal: Math.round(nominal),
      se,
      cv,
      quality: evaluateQuality(n, gdl, cv, thresholds),
    }
  }

  return {
    n,
    gdl,
    population: Math.round(totalW),
    stats: {
      p10: makeStat(weightedQuantile(sorted, 0.1, totalW), 1.45),
      p25: makeStat(weightedQuantile(sorted, 0.25, totalW), 1.2),
      p50: makeStat(weightedQuantile(sorted, 0.5, totalW), 1.1),
      p75: makeStat(weightedQuantile(sorted, 0.75, totalW), 1.25),
      p90: makeStat(weightedQuantile(sorted, 0.9, totalW), 1.55),
      media: makeStat(meanNominal, 1),
    },
  }
}

function main() {
  if (!existsSync(RAW_DIR)) {
    printInstructions()
    process.exit(0)
  }

  const csvFiles = readdirSync(RAW_DIR).filter((f) => f.toLowerCase().endsWith(".csv"))
  if (csvFiles.length === 0) {
    printInstructions()
    process.exit(0)
  }

  const thresholds = thresholdsSchema.parse(
    JSON.parse(readFileSync(join(ROOT, "data", "config", "umbrales.json"), "utf8")),
  )
  const regions = JSON.parse(readFileSync(join(ROOT, "data", "official", "regiones.json"), "utf8")) as RegionRow[]
  const ipcRows = JSON.parse(readFileSync(join(ROOT, "data", "official", "ipc.json"), "utf8")) as IpcRow[]
  const regionByIne = new Map(regions.map((r) => [r.ineCode, r.slug]))

  const referencePeriod = process.env.CASEN_PERIOD?.trim() || "2022"
  const baseMonth = process.env.CASEN_BASE_MONTH?.trim() || `${referencePeriod}-11`
  const sortedIpc = [...ipcRows].sort((a, b) => a.month.localeCompare(b.month))
  const baseIpc = sortedIpc.find((row) => row.month === baseMonth)
  const targetIpc = sortedIpc[sortedIpc.length - 1]
  if (!baseIpc || !targetIpc) {
    console.warn(
      `[casen] Falta el indice IPC para el mes base ${baseMonth} en data/official/ipc.json. Saliendo sin generar estimaciones.`,
    )
    process.exit(0)
  }
  const deflator = targetIpc.index / baseIpc.index
  const pricesMonth = targetIpc.month
  const downloadedAt = new Date().toISOString().slice(0, 10)

  const grouped = new Map<string, Observation[]>()

  for (const file of csvFiles) {
    const raw = readFileSync(join(RAW_DIR, file), "utf8")
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0)
    if (lines.length < 2) continue

    const delimiter = detectDelimiter(lines[0])
    const headers = parseCsvLine(lines[0], delimiter).map((h) => h.toLowerCase().replace(/^"|"$/g, ""))

    const idxOficio = headers.indexOf("oficio4_08")
    const idxY1 = headers.indexOf("y1")
    const idxRegion = headers.indexOf("region")
    const idxWeight = headers.includes("expr") ? headers.indexOf("expr") : headers.indexOf("expc")
    const idxStratum = headers.indexOf("varstrat")
    const idxCluster = headers.indexOf("varunit")

    if (idxOficio < 0 || idxY1 < 0 || idxRegion < 0 || idxWeight < 0) {
      console.warn(`[casen] Columnas requeridas faltantes en ${file} (se requieren oficio4_08, y1, region, expr/expc).`)
      continue
    }

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i], delimiter)
      const codeRaw = (cols[idxOficio] ?? "").replace(/\D/g, "").padStart(4, "0")
      if (!/^\d{4}$/.test(codeRaw) || codeRaw === "0000") continue

      const y1 = Number(cols[idxY1])
      const weight = Number(cols[idxWeight])
      const regCode = Number(cols[idxRegion])
      if (!Number.isFinite(y1) || y1 <= 0 || !Number.isFinite(weight) || weight <= 0) continue

      const regionSlug = regionByIne.get(regCode)
      if (!regionSlug) continue

      const obs: Observation = {
        y1,
        weight,
        stratum: idxStratum >= 0 ? (cols[idxStratum] || `r-${regCode}`) : `r-${regCode}`,
        cluster: idxCluster >= 0 ? (cols[idxCluster] || `c-${i}`) : `c-${i}`,
      }

      for (const reg of ["nacional", regionSlug]) {
        const key = `${codeRaw}::${reg}`
        const bucket = grouped.get(key)
        if (bucket) bucket.push(obs)
        else grouped.set(key, [obs])
      }
    }
  }

  const results: SalaryEstimate[] = []
  for (const [key, obs] of grouped.entries()) {
    const [ciuoCode, region] = key.split("::")
    const computed = computeStatsForCell(obs, deflator, thresholds)
    if (computed.stats.p50.quality === "no fiable") continue

    const estimate = salaryEstimateSchema.parse({
      ciuoCode,
      ciuoLevel: 4,
      region,
      n: computed.n,
      gdl: computed.gdl,
      population: computed.population,
      basis: "liquido",
      prices: "real",
      pricesMonth,
      stats: computed.stats,
      provenance: {
        sourceId: "mdsf-casen",
        series: `CASEN ${referencePeriod}, base de personas (y1 por oficio4_08)`,
        referencePeriod,
        downloadedAt,
        methodAnchor: "casen",
        nivel: "ocupacion-ciuo4",
      },
    })
    results.push(estimate)
  }

  mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(OUT_FILE, JSON.stringify(results, null, 2), "utf8")
  console.log(`[casen] Generadas ${results.length} estimaciones en ${OUT_FILE}`)
}

main()

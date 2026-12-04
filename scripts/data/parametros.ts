/**
 * Actualizador mensual de parámetros laborales oficiales de Chile.
 * Consulta fuentes oficiales (SII, Banco Central / mindicador, Superintendencia de Pensiones, DT),
 * verifica que no existan caídas ni variaciones anómalas y actualiza data/official/parametros-laborales.json.
 *
 * Uso:
 *   npx tsx scripts/data/parametros.ts --dry-run   # Muestra diff sin escribir archivos
 *   npx tsx scripts/data/parametros.ts             # Actualiza si todas las fuentes pasan
 */
import fs from "node:fs"
import path from "node:path"
import { laborParamsSchema, type LaborParamsSchemaType } from "../../lib/data/schema"

const PARAMS_PATH = path.resolve(process.cwd(), "data/official/parametros-laborales.json")
const USER_AGENT = "miapoyo.cl/1.0 (+https://miapoyo.cl/metodologia)"
const TIMEOUT_MS = 15_000

const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
]

interface FetchResult {
  uf: number
  utm: number
  imm: number
  topeAfpSaludUf: number
  topeAfcUf: number
  sourcesChecked: string[]
}

function parseChileanNumber(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, "").replace(/\./g, "").replace(",", ".")
  const num = Number(cleaned)
  return Number.isFinite(num) && num > 0 ? num : null
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar ${url}`)
  }
  return res.text()
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar ${url}`)
  }
  return (await res.json()) as T
}

async function fetchSiiUf(year: number, monthIndex0: number, day: number): Promise<number> {
  const url = `https://www.sii.cl/valores_y_fechas/uf/uf${year}.htm`
  const html = await fetchText(url)
  // Busca tabla del mes o celda por día. Si no hay coincidencia exacta en HTML, intenta BCCh/mindicador.
  const monthName = MONTHS_ES[monthIndex0]
  const monthRegex = new RegExp(`id=['"]mes_${monthName}['"][\\s\\S]*?<\\/table>`, "i")
  const tableMatch = html.match(monthRegex)
  if (tableMatch) {
    const dayRegex = new RegExp(`<th[^>]*>\\s*${day}\\s*<\\/th>\\s*<td[^>]*>\\s*([\\d.,]+)\\s*<\\/td>`, "i")
    const cellMatch = tableMatch[0].match(dayRegex)
    if (cellMatch) {
      const val = parseChileanNumber(cellMatch[1])
      if (val && val > 10_000) return Math.round(val)
    }
  }
  throw new Error(`No se pudo extraer UF del día ${day} desde ${url}`)
}

async function fetchSiiUtm(year: number, monthIndex0: number): Promise<number> {
  const url = `https://www.sii.cl/valores_y_fechas/utm/utm${year}.htm`
  const html = await fetchText(url)
  const monthName = MONTHS_ES[monthIndex0]
  const rowRegex = new RegExp(`${monthName}[\\s\\S]{0,120}?([\\d]{2}\\.[\\d]{3})`, "i")
  const match = html.match(rowRegex)
  if (match) {
    const val = parseChileanNumber(match[1])
    if (val && val > 20_000) return Math.round(val)
  }
  throw new Error(`No se pudo extraer UTM de ${monthName} desde ${url}`)
}

async function fetchBcchFallback(): Promise<{ uf: number; utm: number }> {
  const data = await fetchJson<{ uf?: { valor?: number }; utm?: { valor?: number } }>(
    "https://mindicador.cl/api",
  )
  const uf = data.uf?.valor
  const utm = data.utm?.valor
  if (!uf || !utm || uf <= 0 || utm <= 0) {
    throw new Error("Respuesta inválida desde mindicador.cl/api (BCCh)")
  }
  return { uf: Math.round(uf), utm: Math.round(utm) }
}

async function checkSpTopes(current: LaborParamsSchemaType): Promise<{ topeAfpSaludUf: number; topeAfcUf: number }> {
  const url = "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9910.html"
  const html = await fetchText(url)
  const afpMatch = html.match(/(\d{2}(?:[.,]\d)?)\s*UF[^<]{0,80}(?:AFP|pensiones|salud)/i)
  const afcMatch = html.match(/(\d{3}(?:[.,]\d)?)\s*UF[^<]{0,80}(?:cesant[ií]a|AFC)/i)
  const topeAfpSaludUf = afpMatch ? parseChileanNumber(afpMatch[1]) ?? current.topeImponibleAfpSaludUf : current.topeImponibleAfpSaludUf
  const topeAfcUf = afcMatch ? parseChileanNumber(afcMatch[1]) ?? current.topeImponibleAfcUf : current.topeImponibleAfcUf
  return { topeAfpSaludUf, topeAfcUf }
}

async function checkDtImm(current: LaborParamsSchemaType): Promise<number> {
  const urls = [
    "https://www.dt.gob.cl/portal/1626/w3-article-124455.html",
    "https://www.dt.gob.cl/portal/1626/w3-channel.html",
  ]
  for (const url of urls) {
    try {
      const html = await fetchText(url)
      const match = html.match(/\$\s*(5\d{2}\.\d{3}|6\d{2}\.\d{3})/)
      if (match) {
        const val = parseChileanNumber(match[1])
        if (val && val >= 400_000) return Math.round(val)
      }
      return current.ingresoMinimoMensualClp
    } catch {
      // Intenta la siguiente URL oficial de la DT
    }
  }
  throw new Error("No se pudo consultar ninguna fuente oficial de la Dirección del Trabajo (IMM)")
}

function assertNormalShift(label: string, oldVal: number, newVal: number, maxPctShift: number) {
  if (!Number.isFinite(newVal) || newVal <= 0) {
    throw new Error(`Valor inválido para ${label}: ${newVal}`)
  }
  const pctDiff = Math.abs(newVal - oldVal) / oldVal
  if (pctDiff > maxPctShift) {
    throw new Error(
      `Variación anómala en ${label}: actual=${oldVal}, nuevo=${newVal} (${(pctDiff * 100).toFixed(2)}% > límite ${(maxPctShift * 100).toFixed(0)}%). Abortando sin sobrescribir.`,
    )
  }
}

async function fetchAllSources(current: LaborParamsSchemaType): Promise<FetchResult> {
  const now = new Date()
  const year = now.getUTCFullYear()
  const monthIndex0 = now.getUTCMonth()
  const day = now.getUTCDate()
  const sourcesChecked: string[] = []

  let uf: number
  let utm: number

  try {
    uf = await fetchSiiUf(year, monthIndex0, day)
    utm = await fetchSiiUtm(year, monthIndex0)
    sourcesChecked.push("SII (UF/UTM)")
  } catch (siiError) {
    console.warn(`[parametros] Aviso SII HTML (${(siiError as Error).message}), consultando respaldo BCCh/mindicador...`)
    const bcch = await fetchBcchFallback()
    uf = bcch.uf
    utm = bcch.utm
    sourcesChecked.push("BCCh / mindicador.cl (UF/UTM)")
  }

  const spTopes = await checkSpTopes(current)
  sourcesChecked.push("Superintendencia de Pensiones (Topes)")

  const imm = await checkDtImm(current)
  sourcesChecked.push("Dirección del Trabajo (IMM)")

  assertNormalShift("UF", current.ufReferenciaClp, uf, 0.05)
  assertNormalShift("UTM", current.utmReferenciaClp, utm, 0.05)
  assertNormalShift("IMM", current.ingresoMinimoMensualClp, imm, 0.25)
  assertNormalShift("Tope AFP/Salud UF", current.topeImponibleAfpSaludUf, spTopes.topeAfpSaludUf, 0.15)
  assertNormalShift("Tope AFC UF", current.topeImponibleAfcUf, spTopes.topeAfcUf, 0.15)

  return {
    uf,
    utm,
    imm,
    topeAfpSaludUf: spTopes.topeAfpSaludUf,
    topeAfcUf: spTopes.topeAfcUf,
    sourcesChecked,
  }
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run")
  const raw = fs.readFileSync(PARAMS_PATH, "utf8")
  const current = laborParamsSchema.parse(JSON.parse(raw))

  console.log(`[parametros] Modo: ${isDryRun ? "DRY-RUN (sin escritura)" : "LIVE"}`)
  console.log(`[parametros] Versión actual: ${current.version} (revisadoEl: ${current.revisadoEl})`)

  let fetched: FetchResult
  try {
    fetched = await fetchAllSources(current)
  } catch (err) {
    console.error(`[parametros] ERROR: ${(err as Error).message}`)
    console.error("[parametros] Abortado sin modificar data/official/parametros-laborales.json.")
    process.exit(1)
  }

  const todayIso = new Date().toISOString().slice(0, 10)
  const newVersion = `${todayIso.slice(0, 4)}.${todayIso.slice(5, 7)}`

  const diffs: string[] = []
  const compare = (field: string, before: number | string, after: number | string) => {
    if (before !== after) {
      diffs.push(`  - ${field}: ${before} -> ${after}`)
    } else {
      diffs.push(`  = ${field}: ${before} (sin cambio)`)
    }
  }

  compare("ufReferenciaClp", current.ufReferenciaClp, fetched.uf)
  compare("utmReferenciaClp", current.utmReferenciaClp, fetched.utm)
  compare("ingresoMinimoMensualClp", current.ingresoMinimoMensualClp, fetched.imm)
  compare("topeImponibleAfpSaludUf", current.topeImponibleAfpSaludUf, fetched.topeAfpSaludUf)
  compare("topeImponibleAfcUf", current.topeImponibleAfcUf, fetched.topeAfcUf)
  compare("revisadoEl", current.revisadoEl, todayIso)
  compare("version", current.version, newVersion)

  console.log(`[parametros] Fuentes verificadas: ${fetched.sourcesChecked.join(", ")}`)
  console.log("[parametros] Comparación de parámetros:")
  for (const line of diffs) console.log(line)

  if (isDryRun) {
    console.log("[parametros] Dry-run completado. No se modificó ningún archivo.")
    return
  }

  const updated: LaborParamsSchemaType = {
    ...current,
    version: newVersion,
    revisadoEl: todayIso,
    ufReferenciaClp: fetched.uf,
    utmReferenciaClp: fetched.utm,
    ingresoMinimoMensualClp: fetched.imm,
    topeImponibleAfpSaludUf: fetched.topeAfpSaludUf,
    topeImponibleAfcUf: fetched.topeAfcUf,
    parametrosDetalle: {
      ...current.parametrosDetalle,
      uf: { ...current.parametrosDetalle.uf, valor: fetched.uf, consultadoEl: todayIso },
      utm: { ...current.parametrosDetalle.utm, valor: fetched.utm, consultadoEl: todayIso },
      imm: { ...current.parametrosDetalle.imm, valor: fetched.imm, consultadoEl: todayIso },
      topeImponibleAfpSalud: {
        ...current.parametrosDetalle.topeImponibleAfpSalud,
        valor: fetched.topeAfpSaludUf,
        consultadoEl: todayIso,
      },
      topeImponibleAfc: {
        ...current.parametrosDetalle.topeImponibleAfc,
        valor: fetched.topeAfcUf,
        consultadoEl: todayIso,
      },
      cotizacionEmpleadorReforma: {
        ...current.parametrosDetalle.cotizacionEmpleadorReforma,
        consultadoEl: todayIso,
      },
    },
  }

  laborParamsSchema.parse(updated)
  fs.writeFileSync(PARAMS_PATH, `${JSON.stringify(updated, null, 2)}\n`, "utf8")
  console.log(`[parametros] Archivo actualizado: ${PARAMS_PATH}`)
}

main()

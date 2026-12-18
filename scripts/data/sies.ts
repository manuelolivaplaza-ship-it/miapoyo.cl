/**
 * Ingesta reproducible de planillas oficiales SIES (mifuturo.cl) -> data/official/sies-carreras.json.
 *
 * Lee las URLs y nombres de archivo desde data/config/descargas.json (nunca hardcodea URLs),
 * parsea los XLSX en data/raw/sies/ usando JSZip (sin dependencias nuevas), calcula SHA-256
 * de cada archivo fuente y produce un JSON determinístico e idempotente.
 *
 *   npm run data:download -- --source=mifuturo-sies
 *   npm run data:sies
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import JSZip from "jszip"

export type SiesInstitutionType = "cft" | "ip" | "universidad"

export interface SiesSourceFileMeta {
  key: "empleabilidad_ingresos" | "estadisticas_carreras" | "instituciones" | "buscador_carreras"
  sourceId: "mifuturo-sies"
  file: string
  url: string
  page: string
  edition: string
  sha256: string
  downloadedAt: string
  rowCount: number
  genericCareerCount: number | null
}

export interface SiesTuitionStats {
  edition: "2025-2026"
  year: 2026
  currency: "CLP"
  ufReferenciaClp: number
  ufConvertedCount: number
  sampleCount: number
  medianClp: number | null
  minClp: number | null
  maxClp: number | null
}

export interface SiesIncomeByYear {
  year1: number | null
  year2: number | null
  year3: number | null
  year4: number | null
  year5: number | null
}

export interface SiesIncomePercentiles {
  p10: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  p90: number | null
}

export interface SiesStatRow {
  siesId: number | null
  institutionType: SiesInstitutionType
  institutionTypeLabel: string
  area: string
  incomeAvgGrossMonthlyClp: SiesIncomeByYear
  incomePricesMonth: "2026-09"
  incomeBasis: "bruto"
  incomePercentiles1y: SiesIncomePercentiles
  incomePercentiles5y: SiesIncomePercentiles
  employability1y: number | null
  employability2y: number | null
  graduates2025: { women: number | null; men: number | null; total: number | null }
  formalDurationSemesters: number | null
  realDurationSemesters: number | null
  enrollment1y2026: { women: number | null; men: number | null; total: number | null }
  enrollmentTotal2026: { women: number | null; men: number | null; total: number | null }
  retention1yCohort2024: number | null
  retention2yCohort2024: number | null
  tuition2026: SiesTuitionStats | null
}

export interface SiesIncomeBracket {
  label: string
  minClp: number | null
  maxClp: number | null
  midpointClp: number | null
}

export interface SiesInstitutionDetail {
  institutionCode: string
  institutionType: SiesInstitutionType
  institutionTypeLabel: string
  institutionName: string
  accreditation: string | null
  accreditationYears: number | null
  accreditationStatus: string | null
  autonomy: string | null
  website: string | null
  area: string
  programTitle: string
  continuityOfStudiesPct: number | null
  retention1y: number | null
  realDurationSemesters: number | null
  employability1y: number | null
  employability2y: number | null
  income4yBracket: SiesIncomeBracket | null
  institutionMetrics2026: {
    undergradEnrollment2026: number | null
    retention1yHistorical: number | null
    graduates2025: number | null
    formalDurationSemesters: number | null
    realDurationSemesters: number | null
  } | null
}

export interface SiesGenericCareer {
  slug: string
  name: string
  area: string
  miapoyoSlug: string | null
  edition: "2026-2027"
  pricesMonth: "2026-09"
  byInstitutionType: SiesStatRow[]
  tuition2026: SiesTuitionStats | null
  institutions: SiesInstitutionDetail[]
}

export interface SiesDataset {
  sourceId: "mifuturo-sies"
  edition: "2026-2027"
  tuitionEdition: "2025-2026"
  pricesMonth: "2026-09"
  pricesMonthLabel: "septiembre de 2026"
  downloadedAt: string
  files: SiesSourceFileMeta[]
  summary: {
    genericCareersCount: number
    statRowsCount: number
    institutionDetailRowsCount: number
    institutionsMasterCount: number
    careerOfferingsRowsCount: number
  }
  careers: SiesGenericCareer[]
}

interface DownloadConfig {
  sourceId: string
  file: string
  url: string
  page: string
}

interface ManifestEntry {
  file: string
  sha256: string
  downloadedAt: string
}

const ROOT = process.cwd()
const RAW_SIES_DIR = path.join(ROOT, "data/raw/sies")
const OUTPUT_PATH = path.join(ROOT, "data/official/sies-carreras.json")

const INSTITUTION_ORDER: Record<SiesInstitutionType, number> = {
  cft: 0,
  ip: 1,
  universidad: 2,
}

const INSTITUTION_LABELS: Record<SiesInstitutionType, string> = {
  cft: "Centros de Formación Técnica",
  ip: "Institutos Profesionales",
  universidad: "Universidades",
}

// ---------- XML / XLSX helpers ----------

function decodeXml(s: string): string {
  if (!s.includes("&")) return s
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
}

function colIndex(ref: string): number {
  let n = 0
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i)
    if (c >= 65 && c <= 90) n = n * 26 + (c - 64)
    else break
  }
  return n - 1
}

function parseSharedStrings(xml: string): string[] {
  const shared: string[] = []
  let pos = 0
  while (true) {
    const siStart = xml.indexOf("<si", pos)
    if (siStart === -1) break
    const siEnd = xml.indexOf("</si>", siStart)
    if (siEnd === -1) break
    const block = xml.slice(siStart, siEnd)
    let out = ""
    let tPos = 0
    while (true) {
      const tOpen = block.indexOf("<t", tPos)
      if (tOpen === -1) break
      const gt = block.indexOf(">", tOpen)
      if (gt === -1) break
      if (block[gt - 1] === "/") {
        tPos = gt + 1
        continue
      }
      const tClose = block.indexOf("</t>", gt)
      if (tClose === -1) break
      out += decodeXml(block.slice(gt + 1, tClose))
      tPos = tClose + 4
    }
    shared.push(out)
    pos = siEnd + 5
  }
  return shared
}

function parseSheetRows(xml: string, shared: string[]): string[][] {
  const rows: string[][] = []
  let pos = 0
  while (true) {
    const rStart = xml.indexOf("<row", pos)
    if (rStart === -1) break
    const rOpenEnd = xml.indexOf(">", rStart)
    if (rOpenEnd === -1) break
    if (xml[rOpenEnd - 1] === "/") {
      rows.push([])
      pos = rOpenEnd + 1
      continue
    }
    const rEnd = xml.indexOf("</row>", rOpenEnd)
    if (rEnd === -1) break
    const rowBody = xml.slice(rOpenEnd + 1, rEnd)
    const row: string[] = []
    let cPos = 0
    while (true) {
      const cStart = rowBody.indexOf("<c", cPos)
      if (cStart === -1) break
      const nc = rowBody[cStart + 2]
      if (nc !== " " && nc !== ">") {
        cPos = cStart + 2
        continue
      }
      const cOpenEnd = rowBody.indexOf(">", cStart)
      if (cOpenEnd === -1) break
      const attrs = rowBody.slice(cStart + 2, cOpenEnd)
      const selfClosing = rowBody[cOpenEnd - 1] === "/"
      let cEnd = cOpenEnd + 1
      let cellBody = ""
      if (!selfClosing) {
        const closeIdx = rowBody.indexOf("</c>", cOpenEnd)
        if (closeIdx === -1) break
        cellBody = rowBody.slice(cOpenEnd + 1, closeIdx)
        cEnd = closeIdx + 4
      }
      const rMatch = attrs.match(/r="([A-Z]+\d+)"/)
      const t = attrs.match(/\bt="([^"]+)"/)?.[1]
      let val = ""
      if (!selfClosing) {
        if (t === "s") {
          const vs = cellBody.indexOf("<v>")
          if (vs !== -1) {
            const ve = cellBody.indexOf("</v>", vs + 3)
            if (ve !== -1) val = shared[Number(cellBody.slice(vs + 3, ve))] ?? ""
          }
        } else if (t === "inlineStr") {
          let tp = 0
          while (true) {
            const to = cellBody.indexOf("<t", tp)
            if (to === -1) break
            const gt = cellBody.indexOf(">", to)
            const tc = cellBody.indexOf("</t>", gt)
            if (gt === -1 || tc === -1) break
            val += decodeXml(cellBody.slice(gt + 1, tc))
            tp = tc + 4
          }
        } else {
          const vs = cellBody.indexOf("<v>")
          if (vs !== -1) {
            const ve = cellBody.indexOf("</v>", vs + 3)
            if (ve !== -1) val = decodeXml(cellBody.slice(vs + 3, ve))
          }
        }
      }
      const idx = rMatch ? colIndex(rMatch[1]) : row.length
      row[idx] = val
      cPos = cEnd
    }
    rows.push(row)
    pos = rEnd + 6
  }
  return rows
}

async function readXlsxSheet(filePath: string, expectedSheetName?: string): Promise<string[][]> {
  const buf = fs.readFileSync(filePath)
  const zip = await JSZip.loadAsync(buf)
  const wbXml = await zip.file("xl/workbook.xml")!.async("string")
  const relsXml = await zip.file("xl/_rels/workbook.xml.rels")!.async("string")
  const rels = new Map<string, string>()
  for (const m of relsXml.matchAll(/<Relationship[^>]+Id="([^"]+)"[^>]+Target="([^"]+)"/g)) {
    rels.set(m[1], m[2].replace(/^\/?xl\//, ""))
  }
  const ssFile = zip.file("xl/sharedStrings.xml")
  const shared = ssFile ? parseSharedStrings(await ssFile.async("string")) : []

  for (const sm of wbXml.matchAll(/<sheet\b([^>]+?)\/?>/g)) {
    const attrs = sm[1]
    const name = decodeXml(attrs.match(/name="([^"]+)"/)?.[1] ?? "")
    if (expectedSheetName && name !== expectedSheetName) continue
    const rid = attrs.match(/r:id="([^"]+)"/)?.[1]
    if (!rid) continue
    const target = rels.get(rid)
    if (!target) continue
    const sheetPath = target.startsWith("xl/") ? target : `xl/${target}`
    const sheetFile = zip.file(sheetPath)
    if (!sheetFile) continue
    return parseSheetRows(await sheetFile.async("string"), shared)
  }

  throw new Error(`No se encontró la hoja ${expectedSheetName ?? "(primera)"} en ${filePath}`)
}

// ---------- Normalization & parsing helpers ----------

function cleanText(s: string | undefined): string {
  return (s ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim()
}

function normalizeHeader(s: string | undefined): string {
  return cleanText(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function normalizeCareerKey(name: string): string {
  return cleanText(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function slugify(name: string): string {
  return cleanText(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function normalizeInstitutionType(raw: string | undefined): SiesInstitutionType {
  const norm = normalizeHeader(raw)
  if (norm.includes("centro de formacion tecnica") || norm.includes("centros de formacion tecnica")) return "cft"
  if (norm.includes("instituto profesional") || norm.includes("institutos profesionales")) return "ip"
  if (norm.includes("universidad")) return "universidad"
  throw new Error(`Tipo de institución SIES desconocido: "${raw}"`)
}

function parseNullableNumber(raw: string | undefined): number | null {
  const s = cleanText(raw)
  if (!s || s === "s/i" || s === "n/a" || s === "-" || s === "SD") return null
  const num = Number(s.replace(",", "."))
  return Number.isFinite(num) ? num : null
}

function parseIntRounded(raw: string | undefined): number | null {
  const n = parseNullableNumber(raw)
  return n === null ? null : Math.round(n)
}

function parseRound2(raw: string | undefined): number | null {
  const n = parseNullableNumber(raw)
  return n === null ? null : Math.round(n * 100) / 100
}

function parseProportion(raw: string | undefined): number | null {
  const n = parseNullableNumber(raw)
  if (n === null) return null
  if (n < 0 || n > 1.0001) {
    throw new Error(`Proporción fuera de rango [0, 1]: ${raw}`)
  }
  return Math.round(Math.min(1, n) * 10000) / 10000
}

function parseNullableText(raw: string | undefined): string | null {
  const s = cleanText(raw)
  if (!s || s === "s/i" || s === "n/a" || s === "-") return null
  return s
}

function parseAmountTokenClp(token: string): number {
  const s = cleanText(token).replace(/^\$/, "").trim()
  const mMillion = s.match(/^(\d+)\s+mill(?:o|ó)n(?:es)?(?:\s+(\d+)\s+mil)?$/i)
  if (mMillion) {
    const millones = Number(mMillion[1]) * 1_000_000
    const mil = mMillion[2] ? Number(mMillion[2]) * 1_000 : 0
    return millones + mil
  }
  const mThousand = s.match(/^(\d+)\s+mil$/i)
  if (mThousand) {
    return Number(mThousand[1]) * 1_000
  }
  throw new Error(`No se pudo interpretar monto SIES: "${token}"`)
}

function parseIncomeBracket(raw: string | undefined): SiesIncomeBracket | null {
  const label = cleanText(raw)
  if (!label || label === "s/i" || label === "n/a" || label === "-") return null

  const rangeMatch = label.match(/^(?:De|Desde)\s+(\$[^a]+?)\s+a\s+(\$.+)$/i)
  if (rangeMatch) {
    const minClp = parseAmountTokenClp(rangeMatch[1])
    const maxClp = parseAmountTokenClp(rangeMatch[2])
    return { label, minClp, maxClp, midpointClp: Math.round((minClp + maxClp) / 2) }
  }

  const overMatch = label.match(/^Sobre\s+(\$.+)$/i)
  if (overMatch) {
    const minClp = parseAmountTokenClp(overMatch[1])
    return { label, minClp, maxClp: null, midpointClp: null }
  }

  throw new Error(`Tramo de ingreso SIES no reconocido: "${label}"`)
}

function parseTuitionClp(raw: string | undefined, ufReferenciaClp: number): { clp: number; wasUf: boolean } | null {
  const s = cleanText(raw)
  if (!s || s === "s/i" || s === "n/a" || s === "-") return null

  const dollarMatch = s.match(/^\$\s*([\d.]+)$/)
  if (dollarMatch) {
    const clp = Number(dollarMatch[1].replace(/\./g, ""))
    return Number.isFinite(clp) && clp >= 0 ? { clp, wasUf: false } : null
  }

  const ufMatch = s.match(/^UF\s+([\d.,]+)$/i)
  if (ufMatch) {
    const uf = Number(ufMatch[1].replace(/\./g, "").replace(",", "."))
    if (Number.isFinite(uf) && uf >= 0) {
      return { clp: Math.round(uf * ufReferenciaClp), wasUf: true }
    }
  }

  throw new Error(`Formato de arancel anual SIES no reconocido: "${s}"`)
}

function computeTuitionStats(
  samples: { clp: number; wasUf: boolean }[],
  ufReferenciaClp: number,
): SiesTuitionStats | null {
  if (samples.length === 0) return null
  const sorted = [...samples].map((s) => s.clp).sort((a, b) => a - b)
  const n = sorted.length
  const mid = Math.floor(n / 2)
  const medianClp = n % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
  return {
    edition: "2025-2026",
    year: 2026,
    currency: "CLP",
    ufReferenciaClp,
    ufConvertedCount: samples.filter((s) => s.wasUf).length,
    sampleCount: n,
    medianClp,
    minClp: sorted[0],
    maxClp: sorted[n - 1],
  }
}

function headerIndexMap(headerRow: string[]): Map<string, number> {
  const map = new Map<string, number>()
  headerRow.forEach((cell, idx) => {
    const key = normalizeHeader(cell)
    if (key && !map.has(key)) map.set(key, idx)
  })
  return map
}

function colIdx(map: Map<string, number>, ...candidates: string[]): number {
  for (const c of candidates) {
    const idx = map.get(normalizeHeader(c))
    if (idx !== undefined) return idx
  }
  throw new Error(`No se encontró columna [${candidates.join(" / ")}]. Disponibles: ${[...map.keys()].join(", ")}`)
}

function fileSha256(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex")
}

// ---------- Main pipeline ----------

async function main() {
  const downloads = JSON.parse(
    fs.readFileSync(path.join(ROOT, "data/config/descargas.json"), "utf8"),
  ) as DownloadConfig[]
  const siesDownloads = downloads.filter((d) => d.sourceId === "mifuturo-sies")
  if (siesDownloads.length < 4) {
    throw new Error(`Se esperaban al menos 4 descargas mifuturo-sies en data/config/descargas.json, encontradas: ${siesDownloads.length}`)
  }

  const laborParams = JSON.parse(
    fs.readFileSync(path.join(ROOT, "data/official/parametros-laborales.json"), "utf8"),
  ) as { ufReferenciaClp: number }
  const ufReferenciaClp = laborParams.ufReferenciaClp

  const existingCarreras = JSON.parse(
    fs.readFileSync(path.join(ROOT, "data/official/carreras.json"), "utf8"),
  ) as { slug: string; name: string }[]
  const miapoyoSlugByKey = new Map(existingCarreras.map((c) => [normalizeCareerKey(c.name), c.slug]))

  let manifest: Record<string, ManifestEntry> = {}
  const manifestPath = path.join(RAW_SIES_DIR, "manifest.json")
  if (fs.existsSync(manifestPath)) {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<string, ManifestEntry>
  }

  let existingOutputFiles = new Map<string, { sha256: string; downloadedAt: string }>()
  let existingTopDownloadedAt: string | null = null
  if (fs.existsSync(OUTPUT_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8")) as Partial<SiesDataset>
      if (Array.isArray(prev.files)) {
        existingOutputFiles = new Map(prev.files.map((f) => [f.file, { sha256: f.sha256, downloadedAt: f.downloadedAt }]))
      }
      if (typeof prev.downloadedAt === "string") {
        existingTopDownloadedAt = prev.downloadedAt
      }
    } catch {
      // Ignorar si no es válido aún
    }
  }

  const findDownload = (predicate: (f: string) => boolean, label: string): DownloadConfig => {
    const found = siesDownloads.find((d) => predicate(d.file))
    if (!found) throw new Error(`Falta archivo ${label} en data/config/descargas.json`)
    return found
  }

  const dlEmp = findDownload((f) => /Empleabilidad_Ingresos_2026_2027/i.test(f), "Empleabilidad_Ingresos_2026_2027")
  const dlEst = findDownload((f) => /Estad[ií]sticas_Carreras_2026_2027/i.test(f), "Estadisticas_Carreras_2026_2027")
  const dlIes = findDownload((f) => /Instituciones_2026_2027/i.test(f), "Instituciones_2026_2027")
  const dlCar = findDownload((f) => /Buscador_de_Carreras_2025_2026/i.test(f), "Buscador_de_Carreras_2025_2026")

  const resolveFileInfo = (
    key: SiesSourceFileMeta["key"],
    dl: DownloadConfig,
    edition: string,
    rowCount: number,
    genericCareerCount: number | null,
  ): SiesSourceFileMeta => {
    const fullPath = path.join(RAW_SIES_DIR, dl.file)
    const sha256 = fileSha256(fullPath)
    const prevOut = existingOutputFiles.get(dl.file)
    const man = manifest[dl.file]
    const downloadedAt =
      prevOut && prevOut.sha256 === sha256
        ? prevOut.downloadedAt
        : man && man.sha256 === sha256
          ? man.downloadedAt
          : fs.statSync(fullPath).mtime.toISOString().slice(0, 10)
    return {
      key,
      sourceId: "mifuturo-sies",
      file: dl.file,
      url: dl.url,
      page: dl.page,
      edition,
      sha256,
      downloadedAt,
      rowCount,
      genericCareerCount,
    }
  }

  for (const dl of [dlEmp, dlEst, dlIes, dlCar]) {
    const fullPath = path.join(RAW_SIES_DIR, dl.file)
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Falta archivo descargado: ${fullPath}. Ejecuta primero: npm run data:download -- --source=mifuturo-sies`)
    }
  }

  // 1. Instituciones 2026-2027
  const iesSheet = await readXlsxSheet(path.join(RAW_SIES_DIR, dlIes.file))
  const iesHdr = headerIndexMap(iesSheet[1])
  const iesRows = iesSheet.slice(2).filter((r) => /^\d+$/.test(cleanText(r[colIdx(iesHdr, "Código institución")])))
  const iesMaster = new Map<
    string,
    {
      code: string
      name: string
      autonomy: string | null
      website: string | null
      accreditationStatus: string | null
      accreditationYears: number | null
      undergradEnrollment2026: number | null
      retention1yHistorical: number | null
      graduates2025: number | null
      formalDurationSemesters: number | null
      realDurationSemesters: number | null
    }
  >()

  {
    const cCode = colIdx(iesHdr, "Código institución")
    const cName = colIdx(iesHdr, "Nombre institución")
    const cAuto = colIdx(iesHdr, "Autonomía")
    const cWeb = colIdx(iesHdr, "Página web")
    const cAccStatus = colIdx(iesHdr, "Acreditación (31 de octubre de 2026)")
    const cAccYears = colIdx(iesHdr, "Años acreditación (31 de octubre de 2026)")
    const cMat26 = colIdx(iesHdr, "Matrícula Pregrado 2026")
    const cRet1 = colIdx(iesHdr, "Retención 1er año (acorde a metodología histórica del buscador)")
    const cTit25 = colIdx(iesHdr, "Titulados Pregrado 2025")
    const cDurF = colIdx(iesHdr, "Duración Formal")
    const cDurR = colIdx(iesHdr, "Duración Real")

    for (const r of iesRows) {
      const code = cleanText(r[cCode])
      iesMaster.set(code, {
        code,
        name: cleanText(r[cName]),
        autonomy: parseNullableText(r[cAuto]),
        website: parseNullableText(r[cWeb]),
        accreditationStatus: parseNullableText(r[cAccStatus]),
        accreditationYears: parseIntRounded(r[cAccYears]),
        undergradEnrollment2026: parseIntRounded(r[cMat26]),
        retention1yHistorical: parseProportion(r[cRet1]),
        graduates2025: parseIntRounded(r[cTit25]),
        formalDurationSemesters: parseRound2(r[cDurF]),
        realDurationSemesters: parseRound2(r[cDurR]),
      })
    }
  }

  // 2. Buscador de Carreras 2025-2026 (Arancel Anual 2026)
  const carSheet = await readXlsxSheet(path.join(RAW_SIES_DIR, dlCar.file))
  const carHdr = headerIndexMap(carSheet[1])
  const carRows = carSheet
    .slice(2)
    .filter((r) => {
      const code = cleanText(r[colIdx(carHdr, "Código único de carrera")])
      return code.length > 0 && !code.startsWith("FUENTE:") && cleanText(r[colIdx(carHdr, "Tipo de institución")]).length > 0
    })

  const tuitionByCareer = new Map<string, { clp: number; wasUf: boolean }[]>()
  const tuitionByCareerType = new Map<string, { clp: number; wasUf: boolean }[]>()
  const carGenericNames = new Set<string>()

  {
    const cTipo = colIdx(carHdr, "Tipo de institución")
    const cArancel = colIdx(carHdr, "Arancel Anual 2026")
    const cGen = colIdx(carHdr, "Área Carrera Genérica")
    for (const r of carRows) {
      const genName = cleanText(r[cGen])
      if (!genName) continue
      const key = normalizeCareerKey(genName)
      carGenericNames.add(key)
      const instType = normalizeInstitutionType(r[cTipo])
      const parsedTuition = parseTuitionClp(r[cArancel], ufReferenciaClp)
      if (!parsedTuition) continue

      const arrAll = tuitionByCareer.get(key)
      if (arrAll) arrAll.push(parsedTuition)
      else tuitionByCareer.set(key, [parsedTuition])

      const typeKey = `${key}|${instType}`
      const arrType = tuitionByCareerType.get(typeKey)
      if (arrType) arrType.push(parsedTuition)
      else tuitionByCareerType.set(typeKey, [parsedTuition])
    }
  }

  // 3. Estadísticas Carreras 2026-2027
  const estSheet = await readXlsxSheet(path.join(RAW_SIES_DIR, dlEst.file))
  const estHdr = headerIndexMap(estSheet[1])
  const estRows = estSheet.slice(2).filter((r) => /^\d+$/.test(cleanText(r[colIdx(estHdr, "ID")])))
  const estGenericKeys = new Set<string>()

  interface CareerBucket {
    key: string
    name: string
    area: string
    byType: Map<SiesInstitutionType, SiesStatRow>
    institutions: SiesInstitutionDetail[]
  }
  const careersMap = new Map<string, CareerBucket>()

  const getOrCreateCareer = (rawName: string, area: string): CareerBucket => {
    const key = normalizeCareerKey(rawName)
    let bucket = careersMap.get(key)
    if (!bucket) {
      bucket = {
        key,
        name: cleanText(rawName),
        area: cleanText(area),
        byType: new Map(),
        institutions: [],
      }
      careersMap.set(key, bucket)
    } else if (!bucket.area && area) {
      bucket.area = cleanText(area)
    }
    return bucket
  }

  {
    const cId = colIdx(estHdr, "ID")
    const cArea = colIdx(estHdr, "Área")
    const cTipo = colIdx(estHdr, "Tipo de institución")
    const cGen = colIdx(estHdr, "Carrera genérica")
    const cIng1 = colIdx(estHdr, "1er año")
    const cIng2 = colIdx(estHdr, "2° año")
    const cIng3 = colIdx(estHdr, "3er año")
    const cIng4 = colIdx(estHdr, "4° año")
    const cIng5 = colIdx(estHdr, "5° año")
    const cP10_1 = colIdx(estHdr, "10% inferior 1er año")
    const cP25_1 = colIdx(estHdr, "25% inferior 1er año")
    const cP50_1 = colIdx(estHdr, "Percentil 50 1er año")
    const cP75_1 = colIdx(estHdr, "25% superior 1er año")
    const cP90_1 = colIdx(estHdr, "10% superior 1er año")
    const cP10_5 = colIdx(estHdr, "10% inferior 5° año")
    const cP25_5 = colIdx(estHdr, "25% inferior 5° año")
    const cP50_5 = colIdx(estHdr, "Percentil 50 5° año")
    const cP75_5 = colIdx(estHdr, "25% superior 5° año")
    const cP90_5 = colIdx(estHdr, "10% superior 5° año")
    const cEmp1 = colIdx(estHdr, "Empleabilidad 1er año")
    const cEmp2 = colIdx(estHdr, "Empleabilidad 2° año")
    const cTitW = colIdx(estHdr, "Titulados Mujeres")
    const cTitM = colIdx(estHdr, "Titulados Hombres")
    const cTitT = colIdx(estHdr, "Titulados Total")
    const cDurF = colIdx(estHdr, "Duración Formal")
    const cDurR = colIdx(estHdr, "Duración Real")
    const cMat1W = colIdx(estHdr, "Matrícula 1er año Mujeres")
    const cMat1M = colIdx(estHdr, "Matrícula 1er año Hombres")
    const cMat1T = colIdx(estHdr, "Total Matrícula 1er año")
    const cMatTW = colIdx(estHdr, "Matrícula Total Mujeres")
    const cMatTM = colIdx(estHdr, "Matrícula Total Hombres")
    const cMatTT = colIdx(estHdr, "Matrícula Total")
    const cRet1 = colIdx(estHdr, "Retención 1er año")
    const cRet2 = colIdx(estHdr, "Retención 2° año")

    for (const r of estRows) {
      const rawName = cleanText(r[cGen])
      const area = cleanText(r[cArea])
      const instType = normalizeInstitutionType(r[cTipo])
      const bucket = getOrCreateCareer(rawName, area)
      estGenericKeys.add(bucket.key)

      const tuitionSamples = tuitionByCareerType.get(`${bucket.key}|${instType}`) ?? []
      const row: SiesStatRow = {
        siesId: parseIntRounded(r[cId]),
        institutionType: instType,
        institutionTypeLabel: INSTITUTION_LABELS[instType],
        area,
        incomeAvgGrossMonthlyClp: {
          year1: parseIntRounded(r[cIng1]),
          year2: parseIntRounded(r[cIng2]),
          year3: parseIntRounded(r[cIng3]),
          year4: parseIntRounded(r[cIng4]),
          year5: parseIntRounded(r[cIng5]),
        },
        incomePricesMonth: "2026-09",
        incomeBasis: "bruto",
        incomePercentiles1y: {
          p10: parseIntRounded(r[cP10_1]),
          p25: parseIntRounded(r[cP25_1]),
          p50: parseIntRounded(r[cP50_1]),
          p75: parseIntRounded(r[cP75_1]),
          p90: parseIntRounded(r[cP90_1]),
        },
        incomePercentiles5y: {
          p10: parseIntRounded(r[cP10_5]),
          p25: parseIntRounded(r[cP25_5]),
          p50: parseIntRounded(r[cP50_5]),
          p75: parseIntRounded(r[cP75_5]),
          p90: parseIntRounded(r[cP90_5]),
        },
        employability1y: parseProportion(r[cEmp1]),
        employability2y: parseProportion(r[cEmp2]),
        graduates2025: {
          women: parseIntRounded(r[cTitW]),
          men: parseIntRounded(r[cTitM]),
          total: parseIntRounded(r[cTitT]),
        },
        formalDurationSemesters: parseRound2(r[cDurF]),
        realDurationSemesters: parseRound2(r[cDurR]),
        enrollment1y2026: {
          women: parseIntRounded(r[cMat1W]),
          men: parseIntRounded(r[cMat1M]),
          total: parseIntRounded(r[cMat1T]),
        },
        enrollmentTotal2026: {
          women: parseIntRounded(r[cMatTW]),
          men: parseIntRounded(r[cMatTM]),
          total: parseIntRounded(r[cMatTT]),
        },
        retention1yCohort2024: parseProportion(r[cRet1]),
        retention2yCohort2024: parseProportion(r[cRet2]),
        tuition2026: computeTuitionStats(tuitionSamples, ufReferenciaClp),
      }
      if (bucket.byType.has(instType)) {
        throw new Error(`Fila duplicada en Estadísticas Carreras para "${rawName}" (${instType})`)
      }
      bucket.byType.set(instType, row)
    }
  }

  // 4. Empleabilidad e Ingresos 2026-2027 (hoja "Carreras e IES (2026-2027)")
  const empSheet = await readXlsxSheet(path.join(RAW_SIES_DIR, dlEmp.file), "Carreras e IES (2026-2027)")
  const empHdr = headerIndexMap(empSheet[0])
  const empRows = empSheet.slice(1).filter((r) => /^\d+$/.test(cleanText(r[colIdx(empHdr, "Código Institucional")])))
  const empGenericKeys = new Set<string>()

  {
    const cCode = colIdx(empHdr, "Código Institucional")
    const cTipo = colIdx(empHdr, "Tipo de institución")
    const cInst = colIdx(empHdr, "Nombre de institución")
    const cAcc = colIdx(empHdr, "Acreditación institución (al 31 de octubre 2026)")
    const cArea = colIdx(empHdr, "Área")
    const cGen = colIdx(empHdr, "Nombre carrera genérica")
    const cTit = colIdx(empHdr, "Nombre carrera (del título)")
    const cCont = colIdx(empHdr, "% titulados con continuidad de estudios")
    const cRet1 = colIdx(empHdr, "Retención 1er año")
    const cDurR = colIdx(empHdr, "Duración Real (semestres)")
    const cEmp1 = colIdx(empHdr, "Empleabilidad 1er año")
    const cEmp2 = colIdx(empHdr, "Empleabilidad 2° año")
    const cIng4 = colIdx(empHdr, "Ingreso Promedio al 4° año")

    for (const r of empRows) {
      const genName = cleanText(r[cGen])
      const area = cleanText(r[cArea])
      const bucket = getOrCreateCareer(genName, area)
      empGenericKeys.add(bucket.key)
      // Preferir la ortografía limpia (ej. "Ing. Asociadas") cuando viene de Empleabilidad_Ingresos si difería por coma
      if (bucket.name.includes("Ing, ")) {
        bucket.name = genName
      }

      const institutionCode = cleanText(r[cCode])
      const instType = normalizeInstitutionType(r[cTipo])
      const master = iesMaster.get(institutionCode)

      bucket.institutions.push({
        institutionCode,
        institutionType: instType,
        institutionTypeLabel: INSTITUTION_LABELS[instType],
        institutionName: master?.name ?? cleanText(r[cInst]),
        accreditation: parseNullableText(r[cAcc]),
        accreditationYears: master?.accreditationYears ?? null,
        accreditationStatus: master?.accreditationStatus ?? null,
        autonomy: master?.autonomy ?? null,
        website: master?.website ?? null,
        area,
        programTitle: cleanText(r[cTit]),
        continuityOfStudiesPct: parseProportion(r[cCont]),
        retention1y: parseProportion(r[cRet1]),
        realDurationSemesters: parseRound2(r[cDurR]),
        employability1y: parseProportion(r[cEmp1]),
        employability2y: parseProportion(r[cEmp2]),
        income4yBracket: parseIncomeBracket(r[cIng4]),
        institutionMetrics2026: master
          ? {
              undergradEnrollment2026: master.undergradEnrollment2026,
              retention1yHistorical: master.retention1yHistorical,
              graduates2025: master.graduates2025,
              formalDurationSemesters: master.formalDurationSemesters,
              realDurationSemesters: master.realDurationSemesters,
            }
          : null,
      })
    }
  }

  // 5. Ensamblar y ordenar de forma determinística
  const seenSlugs = new Set<string>()
  const careers: SiesGenericCareer[] = [...careersMap.values()]
    .map((bucket) => {
      const slug = slugify(bucket.name)
      if (seenSlugs.has(slug)) {
        throw new Error(`Colisión de slug en carreras genéricas SIES: "${slug}" (${bucket.name})`)
      }
      seenSlugs.add(slug)

      const byInstitutionType = [...bucket.byType.values()].sort(
        (a, b) => INSTITUTION_ORDER[a.institutionType] - INSTITUTION_ORDER[b.institutionType],
      )

      const institutions = [...bucket.institutions].sort((a, b) => {
        const typeCmp = INSTITUTION_ORDER[a.institutionType] - INSTITUTION_ORDER[b.institutionType]
        if (typeCmp !== 0) return typeCmp
        const nameCmp = a.institutionName.localeCompare(b.institutionName, "es")
        if (nameCmp !== 0) return nameCmp
        const codeCmp = a.institutionCode.localeCompare(b.institutionCode, "en")
        if (codeCmp !== 0) return codeCmp
        return a.programTitle.localeCompare(b.programTitle, "es")
      })

      const tuitionSamples = tuitionByCareer.get(bucket.key) ?? []

      return {
        slug,
        name: bucket.name,
        area: bucket.area,
        miapoyoSlug: miapoyoSlugByKey.get(bucket.key) ?? null,
        edition: "2026-2027" as const,
        pricesMonth: "2026-09" as const,
        byInstitutionType,
        tuition2026: computeTuitionStats(tuitionSamples, ufReferenciaClp),
        institutions,
      }
    })
    .sort((a, b) => a.slug.localeCompare(b.slug, "en"))

  const files: SiesSourceFileMeta[] = [
    resolveFileInfo("empleabilidad_ingresos", dlEmp, "2026-2027", empRows.length, empGenericKeys.size),
    resolveFileInfo("estadisticas_carreras", dlEst, "2026-2027", estRows.length, estGenericKeys.size),
    resolveFileInfo("instituciones", dlIes, "2026-2027", iesRows.length, null),
    resolveFileInfo("buscador_carreras", dlCar, "2025-2026", carRows.length, carGenericNames.size),
  ]

  const allHashesMatchPrev =
    existingTopDownloadedAt !== null &&
    files.every((f) => existingOutputFiles.get(f.file)?.sha256 === f.sha256)
  const downloadedAt = allHashesMatchPrev
    ? existingTopDownloadedAt!
    : files.map((f) => f.downloadedAt).sort().at(-1)!

  const statRowsCount = careers.reduce((sum, c) => sum + c.byInstitutionType.length, 0)
  const institutionDetailRowsCount = careers.reduce((sum, c) => sum + c.institutions.length, 0)

  const dataset: SiesDataset = {
    sourceId: "mifuturo-sies",
    edition: "2026-2027",
    tuitionEdition: "2025-2026",
    pricesMonth: "2026-09",
    pricesMonthLabel: "septiembre de 2026",
    downloadedAt,
    files,
    summary: {
      genericCareersCount: careers.length,
      statRowsCount,
      institutionDetailRowsCount,
      institutionsMasterCount: iesMaster.size,
      careerOfferingsRowsCount: carRows.length,
    },
    careers,
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true })
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(dataset, null, 2) + "\n", "utf8")

  console.log(`[sies] Archivo generado: ${path.relative(ROOT, OUTPUT_PATH)}`)
  console.log(`[sies] Carreras genéricas unificadas: ${careers.length}`)
  console.log(`[sies] Filas Estadísticas Carreras (2026-2027): ${statRowsCount} (${estGenericKeys.size} genéricas)`)
  console.log(`[sies] Filas Empleabilidad e Ingresos (2026-2027): ${institutionDetailRowsCount} (${empGenericKeys.size} genéricas)`)
  console.log(`[sies] Instituciones (2026-2027): ${iesMaster.size}`)
  console.log(`[sies] Ofertas Buscador de Carreras (2025-2026): ${carRows.length} (${carGenericNames.size} genéricas)`)
  const matchedMiApoyo = careers.filter((c) => c.miapoyoSlug !== null).map((c) => c.miapoyoSlug)
  console.log(`[sies] Coincidencias con carreras.json (${matchedMiApoyo.length}/${existingCarreras.length}): ${matchedMiApoyo.join(", ")}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

import "server-only"

import JSZip from "jszip"
import { hasDangerousFormulaPrefix } from "./formula-safe"

const MAX_UNCOMPRESSED_BYTES = 12 * 1024 * 1024
const MAX_ROWS = 2500

function decodeXmlEntities(str: string): string {
  return str
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&")
}

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase()
  let idx = 0
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64)
  }
  return Math.max(0, idx - 1)
}

function indexToColRef(index: number): string {
  let n = index + 1
  let out = ""
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export async function parseXlsxBufferSafe(buffer: Buffer): Promise<{
  headers: string[]
  rows: string[][]
}> {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error("El archivo no es un libro .xlsx válido (firma ZIP inválida).")
  }

  const zip = await JSZip.loadAsync(buffer)
  const fileNames = Object.keys(zip.files)

  // Rechazar macros VBA o binarios incrustados
  if (fileNames.some((n) => /vbaproject\.bin$/i.test(n) || /macrosheets/i.test(n))) {
    throw new Error("No se aceptan archivos con macros (.xlsm / vbaProject.bin).")
  }

  // Protección zip-bomb básica: verificar tamaño descomprimido acumulado
  let totalSize = 0
  for (const name of fileNames) {
    const entry = zip.files[name]
    if (!entry || entry.dir) continue
    const content = await entry.async("uint8array")
    totalSize += content.byteLength
    if (totalSize > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("El archivo .xlsx excede el tamaño descomprimido permitido (12 MB).")
    }
  }

  // Leer sharedStrings.xml si existe
  const sharedStrings: string[] = []
  const ssFile = zip.file("xl/sharedStrings.xml")
  if (ssFile) {
    const ssXml = await ssFile.async("text")
    const siMatches = ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/gi)
    for (const m of siMatches) {
      const inner = m[1] ?? ""
      const textParts: string[] = []
      for (const t of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)) {
        textParts.push(decodeXmlEntities(t[1] ?? ""))
      }
      sharedStrings.push(textParts.join(""))
    }
  }

  // Buscar primera hoja xl/worksheets/sheet1.xml (o la primera disponible)
  const sheetPath =
    fileNames.find((n) => n === "xl/worksheets/sheet1.xml") ||
    fileNames.find((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))

  if (!sheetPath) {
    throw new Error("No se encontró ninguna hoja de cálculo dentro del archivo .xlsx.")
  }

  const sheetXml = await zip.file(sheetPath)!.async("text")

  // Rechazar fórmulas explícitas <f>
  if (/<f(?:\s|>)/i.test(sheetXml)) {
    throw new Error("El archivo .xlsx contiene fórmulas. Por seguridad, exporta o pega solo valores.")
  }

  const parsedRows: string[][] = []
  const rowMatches = sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/gi)

  for (const rMatch of rowMatches) {
    if (parsedRows.length >= MAX_ROWS) break
    const rowXml = rMatch[1] ?? ""
    const rowCells: string[] = []

    const cellMatches = rowXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/gi)
    let fallbackCol = 0
    for (const cMatch of cellMatches) {
      const attrs = cMatch[1] ?? ""
      const inner = cMatch[2] ?? ""
      const refMatch = attrs.match(/\br="([A-Z]+\d+)"/i)
      const colIdx = refMatch ? colRefToIndex(refMatch[1]) : fallbackCol
      fallbackCol = colIdx + 1

      if (/<f(?:\s|>)/i.test(inner)) {
        throw new Error("El archivo .xlsx contiene fórmulas. Por seguridad, usa solo texto o números.")
      }

      const typeMatch = attrs.match(/\bt="([^"]+)"/i)
      const cellType = typeMatch?.[1] ?? ""

      let val = ""
      if (cellType === "inlineStr") {
        const parts: string[] = []
        for (const t of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)) {
          parts.push(decodeXmlEntities(t[1] ?? ""))
        }
        val = parts.join("")
      } else {
        const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)
        const rawV = vMatch ? decodeXmlEntities(vMatch[1] ?? "") : ""
        if (cellType === "s") {
          const idx = Number.parseInt(rawV, 10)
          val = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : ""
        } else if (cellType === "b") {
          val = rawV === "1" ? "true" : "false"
        } else {
          val = rawV
        }
      }

      if (hasDangerousFormulaPrefix(val)) {
        throw new Error(`Una celda comienza con un prefijo de fórmula no permitido (${val.slice(0, 12)}).`)
      }

      while (rowCells.length <= colIdx) rowCells.push("")
      rowCells[colIdx] = val.trim()
    }

    if (rowCells.some((c) => c.length > 0)) {
      parsedRows.push(rowCells)
    }
  }

  if (parsedRows.length === 0) {
    throw new Error("La hoja de cálculo está vacía.")
  }

  const headers = parsedRows[0].map((h) => h.trim())
  const rows = parsedRows.slice(1)
  return { headers, rows }
}

function buildSheetXml(
  rows: string[][],
  validations?: Array<{ sqref: string; values: string[] }>,
): string {
  const rowsXml = rows
    .map((cells, rIdx) => {
      const cellsXml = cells
        .map((val, cIdx) => {
          const ref = `${indexToColRef(cIdx)}${rIdx + 1}`
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`
        })
        .join("")
      return `<row r="${rIdx + 1}">${cellsXml}</row>`
    })
    .join("")

  const dvXml =
    validations && validations.length > 0
      ? `<dataValidations count="${validations.length}">${validations
          .map(
            (v) =>
              `<dataValidation type="list" allowBlank="1" showDropDown="0" sqref="${v.sqref}"><formula1>"${escapeXml(v.values.join(","))}"</formula1></dataValidation>`,
          )
          .join("")}</dataValidations>`
      : ""

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
  ${dvXml}
</worksheet>`
}

export async function buildTemplateXlsxBuffer(params: {
  headers: string[]
  exampleRows: string[][]
  instructionsRows: string[][]
}): Promise<Buffer> {
  const zip = new JSZip()

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
  )

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  )

  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Avisos" sheetId="1" r:id="rId1"/>
    <sheet name="Instrucciones" sheetId="2" r:id="rId2"/>
    <sheet name="Ejemplos" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`,
  )

  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
</Relationships>`,
  )

  // Listas desplegables en hoja Avisos (filas 2..500)
  const modIdx = params.headers.indexOf("modalidad")
  const jorIdx = params.headers.indexOf("jornada")
  const conIdx = params.headers.indexOf("contrato")
  const validations: Array<{ sqref: string; values: string[] }> = []
  if (modIdx >= 0) {
    const col = indexToColRef(modIdx)
    validations.push({ sqref: `${col}2:${col}500`, values: ["presencial", "hibrido", "remoto"] })
  }
  if (jorIdx >= 0) {
    const col = indexToColRef(jorIdx)
    validations.push({ sqref: `${col}2:${col}500`, values: ["completa", "parcial", "turnos", "practica"] })
  }
  if (conIdx >= 0) {
    const col = indexToColRef(conIdx)
    validations.push({ sqref: `${col}2:${col}500`, values: ["indefinido", "plazo-fijo", "honorarios", "proyecto", "practica"] })
  }

  zip.file("xl/worksheets/sheet1.xml", buildSheetXml([params.headers, ...params.exampleRows], validations))
  zip.file("xl/worksheets/sheet2.xml", buildSheetXml(params.instructionsRows))
  zip.file("xl/worksheets/sheet3.xml", buildSheetXml([params.headers, ...params.exampleRows]))

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })
}

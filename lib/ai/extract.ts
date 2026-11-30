import "server-only"

// Extrae texto de un CV en memoria. El archivo nunca se escribe en disco.

export type CvFileKind = "pdf" | "docx" | "txt"

export class ExtractError extends Error {
  constructor(
    public code: "tipo" | "ilegible" | "vacio",
    message: string,
  ) {
    super(message)
    this.name = "ExtractError"
  }
}

export function detectKind(file: File, bytes: Uint8Array): CvFileKind {
  const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase()
  const isPdf = bytes.length > 4 && String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-"
  const isZip = bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b
  if (ext === "pdf" && isPdf) return "pdf"
  if (ext === "docx" && isZip) return "docx"
  if (ext === "txt" && !isPdf && !isZip && !bytes.subarray(0, 2000).includes(0)) return "txt"
  throw new ExtractError("tipo", "El archivo debe ser un PDF, un Word (.docx) o un texto (.txt) válido.")
}

export async function extractText(kind: CvFileKind, bytes: Uint8Array): Promise<{ text: string; pages: number | null }> {
  try {
    if (kind === "txt") return { text: new TextDecoder("utf-8").decode(bytes), pages: null }
    if (kind === "pdf") {
      const { extractText: pdfText, getDocumentProxy } = await import("unpdf")
      const pdf = await getDocumentProxy(new Uint8Array(bytes))
      const { text, totalPages } = await pdfText(pdf, { mergePages: true })
      return { text, pages: totalPages }
    }
    const mammoth = await import("mammoth")
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) })
    return { text: value, pages: null }
  } catch {
    throw new ExtractError("ilegible", "No pudimos leer el archivo. Prueba exportarlo de nuevo o pega el texto.")
  }
}

/** Limpia caracteres de control y espacios repetidos sin tocar los saltos de línea. */
export function cleanText(raw: string) {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/[ \t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

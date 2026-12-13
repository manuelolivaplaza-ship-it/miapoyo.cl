import crypto from "node:crypto"
import sharp, { type Metadata, type Sharp, type Stats } from "sharp"

export const MAX_LOGO_SOURCE_BYTES = 2 * 1024 * 1024
export const MAX_WEBP_96_BYTES = 15 * 1024
export const MAX_WEBP_192_BYTES = 30 * 1024

export type DetectedImageFormat = "png" | "jpeg" | "webp" | "svg" | "gif" | "ico"

export interface NormalizeLogoOptions {
  allowedFormats?: DetectedImageFormat[]
  minSize?: number
  checkPhotoBanner?: boolean
  rejectInvisibleWhiteOnTransparent?: boolean
}

export type NormalizeLogoResult =
  | {
      ok: true
      webp96: Buffer
      webp192: Buffer
      width: number
      height: number
      format: DetectedImageFormat
      sourceHash: string
      bytes96: number
      bytes192: number
    }
  | {
      ok: false
      reason: string
    }

/**
 * Detecta el formato real del archivo mediante magic bytes (ignora extensión y Content-Type).
 */
export function detectRealImageType(buf: Buffer): DetectedImageFormat | null {
  if (!buf || buf.length < 4) return null

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png"
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg"
  }

  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp"
  }

  // GIF: GIF87a / GIF89a
  if (buf.length >= 6) {
    const head = buf.subarray(0, 6).toString("ascii")
    if (head === "GIF87a" || head === "GIF89a") return "gif"
  }

  // ICO: 00 00 01 00
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) {
    return "ico"
  }

  // SVG: XML o <svg al inicio (ignorando BOM/espacios/comentarios)
  const sample = buf
    .subarray(0, Math.min(buf.length, 2048))
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimStart()
  if (/^(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(sample)) {
    return "svg"
  }

  return null
}

/**
 * Valida que un SVG no contenga scripts, manejadores de eventos, foreignObject ni referencias remotas.
 */
export function validateSvgSafe(svgText: string): { safe: boolean; reason?: string } {
  const clean = svgText.replace(/^\uFEFF/, "")
  if (!/<svg[\s>]/i.test(clean)) {
    return { safe: false, reason: "El archivo SVG no contiene un nodo <svg> válido." }
  }
  const patterns: Array<[RegExp, string]> = [
    [/<script\b/i, "SVG contiene etiqueta <script>"],
    [/\bon[a-z]+\s*=/i, "SVG contiene manejadores de eventos inline"],
    [/javascript\s*:/i, "SVG contiene URI javascript:"],
    [/vbscript\s*:/i, "SVG contiene URI vbscript:"],
    [/data\s*:\s*text\/html/i, "SVG contiene data:text/html"],
    [/<foreignObject\b/i, "SVG contiene <foreignObject>"],
    [/<(?:iframe|object|embed|applet)\b/i, "SVG contiene elementos incrustados prohibidos"],
    [/<!ENTITY\b/i, "SVG contiene declaraciones ENTITY"],
    [/(?:xlink:)?href\s*=\s*["']\s*https?:/i, "SVG contiene referencias externas http(s)"],
  ]
  for (const [re, reason] of patterns) {
    if (re.test(clean)) {
      return { safe: false, reason }
    }
  }
  return { safe: true }
}

/**
 * Extrae el frame de mayor resolución de un archivo ICO (PNG embebido o BMP válido).
 */
export function extractBestIcoFrame(buf: Buffer, minSize = 32): Buffer | null {
  if (buf.length < 6 || buf[0] !== 0 || buf[1] !== 0 || buf[2] !== 1 || buf[3] !== 0) {
    return null
  }
  const count = buf.readUInt16LE(4)
  if (count <= 0 || count > 64 || buf.length < 6 + count * 16) return null

  const entries: Array<{ width: number; height: number; offset: number; size: number; isPng: boolean }> = []
  for (let i = 0; i < count; i++) {
    const base = 6 + i * 16
    const rawW = buf[base]
    const rawH = buf[base + 1]
    const w = rawW === 0 ? 256 : rawW
    const h = rawH === 0 ? 256 : rawH
    const size = buf.readUInt32LE(base + 8)
    const offset = buf.readUInt32LE(base + 12)
    if (offset < 6 + count * 16 || size <= 0 || offset + size > buf.length) continue
    const slice = buf.subarray(offset, offset + size)
    const isPng =
      slice.length >= 8 &&
      slice[0] === 0x89 &&
      slice[1] === 0x50 &&
      slice[2] === 0x4e &&
      slice[3] === 0x47
    entries.push({ width: w, height: h, offset, size, isPng })
  }

  entries.sort((a, b) => {
    if (a.isPng !== b.isPng) return a.isPng ? -1 : 1
    return Math.max(b.width, b.height) - Math.max(a.width, a.height)
  })

  for (const entry of entries) {
    if (entry.width < minSize || entry.height < minSize) continue
    if (entry.isPng) {
      return buf.subarray(entry.offset, entry.offset + entry.size)
    }
  }
  return null
}

async function encodeWebpWithinLimit(
  pipeline: Sharp,
  maxBytes: number,
): Promise<Buffer | null> {
  const qualities = [82, 72, 62, 50, 40, 30]
  for (const quality of qualities) {
    const out = await pipeline.clone().webp({ quality, effort: 5, alphaQuality: 85 }).toBuffer()
    if (out.byteLength <= maxBytes) return out
  }
  return null
}

async function renderSquareWebp(
  source: Buffer,
  size: number,
  bg: { r: number; g: number; b: number; alpha: number },
  maxBytes: number,
  isSvg: boolean,
): Promise<Buffer | null> {
  const inner = Math.max(16, Math.round(size * 0.85))
  const pad = Math.floor((size - inner) / 2)
  const padRight = size - inner - pad

  const base = sharp(source, isSvg ? { density: 300 } : undefined)
    .rotate()
    .resize(inner, inner, {
      fit: "contain",
      background: bg,
      withoutEnlargement: false,
    })
    .extend({
      top: pad,
      bottom: padRight,
      left: pad,
      right: padRight,
      background: bg,
    })

  return encodeWebpWithinLimit(base, maxBytes)
}

async function isInvisibleWhiteOnTransparent(source: Buffer, isSvg: boolean): Promise<boolean> {
  try {
    const { data, info } = await sharp(source, isSvg ? { density: 180 } : undefined)
      .ensureAlpha()
      .resize(48, 48, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .raw()
      .toBuffer({ resolveWithObject: true })

    let opaqueCount = 0
    let darkCount = 0
    let pureWhiteCount = 0
    let lumSum = 0
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const a = data[i + 3]
      if (a <= 30) continue
      opaqueCount++
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      lumSum += lum
      if (lum < 220) darkCount++
      if (lum >= 242) pureWhiteCount++
    }
    if (opaqueCount === 0) return true
    const avgLum = lumSum / opaqueCount
    const darkRatio = darkCount / opaqueCount
    const pureWhiteRatio = pureWhiteCount / opaqueCount
    return (avgLum > 225 && darkRatio < 0.25) || pureWhiteRatio > 0.55
  } catch {
    return false
  }
}

/**
 * Valida, filtra y normaliza un buffer de imagen a dos WebP cuadrados (96x96 y 192x192)
 * sin recortar logos horizontales (`object-contain`).
 */
export async function normalizeLogoBuffer(
  input: Buffer,
  opts: NormalizeLogoOptions = {},
): Promise<NormalizeLogoResult> {
  if (!input || input.byteLength === 0) {
    return { ok: false, reason: "El archivo está vacío." }
  }
  if (input.byteLength > MAX_LOGO_SOURCE_BYTES) {
    return { ok: false, reason: "El archivo supera el máximo permitido de 2 MB." }
  }

  const minSize = opts.minSize ?? 32
  const detected = detectRealImageType(input)
  if (!detected) {
    return { ok: false, reason: "Formato de imagen no reconocido o no soportado." }
  }

  if (opts.allowedFormats && !opts.allowedFormats.includes(detected)) {
    return { ok: false, reason: `Formato ${detected.toUpperCase()} no permitido.` }
  }

  let workingBuf = input
  let workingFormat = detected

  if (detected === "ico") {
    const extracted = extractBestIcoFrame(input, minSize)
    if (!extracted) {
      return { ok: false, reason: "El archivo ICO no contiene un ícono PNG de resolución suficiente." }
    }
    workingBuf = extracted
    workingFormat = "png"
  }

  if (workingFormat === "svg") {
    const svgCheck = validateSvgSafe(workingBuf.toString("utf8"))
    if (!svgCheck.safe) {
      return { ok: false, reason: svgCheck.reason ?? "SVG no seguro." }
    }
  }

  const isSvg = workingFormat === "svg"
  let meta: Metadata
  try {
    meta = await sharp(workingBuf, isSvg ? { density: 300 } : undefined).metadata()
  } catch {
    return { ok: false, reason: "No se pudo decodificar la imagen." }
  }

  const width = meta.width ?? 0
  const height = meta.height ?? 0
  if (!isSvg && (width < minSize || height < minSize)) {
    return { ok: false, reason: `Resolución insuficiente (${width}×${height} px; mínimo ${minSize}×${minSize} px).` }
  }
  if (width > 0 && height > 0) {
    const ratio = Math.max(width / height, height / width)
    if (ratio > 6) {
      return { ok: false, reason: `Proporción extrema (${ratio.toFixed(1)}:1).` }
    }
  }

  // Verificar que la imagen no esté en blanco ni sea un banner/foto en og:image
  let stats: Stats
  try {
    stats = await sharp(workingBuf, isSvg ? { density: 180 } : undefined).stats()
  } catch {
    return { ok: false, reason: "No se pudieron leer las estadísticas de la imagen." }
  }

  const maxStdev = Math.max(...stats.channels.map((c) => c.stdev))
  if (maxStdev < 2) {
    return { ok: false, reason: "La imagen parece uniforme o en blanco." }
  }

  if (opts.checkPhotoBanner) {
    const ratio = width > 0 && height > 0 ? width / height : 1
    const entropy = stats.entropy ?? 0
    if ((ratio >= 1.55 && ratio <= 2.25 && width >= 300 && entropy > 4.8) || entropy > 6.3) {
      return { ok: false, reason: "La imagen parece una fotografía o banner promocional." }
    }
  }

  const hasAlpha = Boolean(meta.hasAlpha)
  if (opts.rejectInvisibleWhiteOnTransparent && hasAlpha) {
    if (await isInvisibleWhiteOnTransparent(workingBuf, isSvg)) {
      return { ok: false, reason: "Logo blanco sobre fondo transparente (invisible en tema claro)." }
    }
  }

  // Recortar márgenes transparentes/blancos excesivos de forma segura para que el logo aproveche bien el cuadro
  let trimmedBuf = workingBuf
  if (!isSvg) {
    try {
      const candidate = await sharp(workingBuf).trim({ threshold: 10 }).toBuffer({ resolveWithObject: true })
      if ((candidate.info.width ?? 0) >= 16 && (candidate.info.height ?? 0) >= 16) {
        trimmedBuf = candidate.data
      }
    } catch {
      trimmedBuf = workingBuf
    }
  }

  const bg = hasAlpha ? { r: 255, g: 255, b: 255, alpha: 0 } : { r: 255, g: 255, b: 255, alpha: 1 }
  const [webp96, webp192] = await Promise.all([
    renderSquareWebp(trimmedBuf, 96, bg, MAX_WEBP_96_BYTES, isSvg),
    renderSquareWebp(trimmedBuf, 192, bg, MAX_WEBP_192_BYTES, isSvg),
  ])

  if (!webp96 || !webp192) {
    return { ok: false, reason: "El logo excede el peso máximo tras comprimir a WebP." }
  }

  const sourceHash = crypto.createHash("sha256").update(input).digest("hex")
  return {
    ok: true,
    webp96,
    webp192,
    width,
    height,
    format: workingFormat,
    sourceHash,
    bytes96: webp96.byteLength,
    bytes192: webp192.byteLength,
  }
}

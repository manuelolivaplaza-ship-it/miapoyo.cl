import { createHash } from "node:crypto"
import { validateChileanRut } from "../../lib/jobs/scam-filter"

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  rsquo: "'",
  lsquo: "'",
  ldquo: '"',
  rdquo: '"',
}

export function stripHtml(raw: string): string {
  if (!raw) return ""
  return raw
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\s*\/?\s*(?:p|div|li|h[1-6]|br|section|article|ul|ol|tr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] !== "#") return HTML_ENTITIES[code.toLowerCase()] ?? whole
      const point =
        code[1]?.toLowerCase() === "x"
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10)
      return Number.isFinite(point) && point > 31 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : " "
    })
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, " ")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
}

const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g
const CHILE_PHONE_RE =
  /(?:\+?56\s*9[\s.-]*\d{4}[\s.-]*\d{4}|\b9[\s.-]+\d{4}[\s.-]+\d{4}\b|\+?56\s*[2-8]\s*\d{3,4}[\s.-]*\d{4})/g
const RUT_CANDIDATE_RE = /\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g
const CONTACT_LINE_RE =
  /^(?:[-*•]\s*)?(?:contacto|contactar\s+a|enviar\s+(?:cv|curr[ií]culum|antecedentes)\s+a|interesados\s+(?:escribir|enviar|contactar)|consultas\s+(?:a|al)|whatsapp|fono|tel[eé]fono)\s*:?.*$/gim

export function scrubPii(text: string): string {
  if (!text) return ""

  let cleaned = text
    .replace(CONTACT_LINE_RE, "")
    .replace(EMAIL_RE, "[correo protegido]")
    .replace(CHILE_PHONE_RE, "[telefono protegido]")

  cleaned = cleaned.replace(RUT_CANDIDATE_RE, (candidate) => {
    const check = validateChileanRut(candidate)
    return check.valid ? "[rut protegido]" : candidate
  })

  return cleaned
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim()
}

export function buildExcerpt(
  rawText: string,
  max = 280,
  opts: { fullDescriptionAllowed?: boolean } = {},
): string {
  const limit = opts.fullDescriptionAllowed ? Math.max(max, 5500) : Math.min(max, 280)
  const plain = stripHtml(rawText)
  const scrubbed = scrubPii(plain).replace(/\s+/g, " ").trim()
  if (!scrubbed) return ""
  if (scrubbed.length <= limit) return scrubbed

  const slice = scrubbed.slice(0, Math.max(0, limit - 3))
  const lastSpace = slice.lastIndexOf(" ")
  const cut = lastSpace > limit * 0.6 ? slice.slice(0, lastSpace) : slice
  return `${cut.trimEnd()}...`
}

export function computeContentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 32)
}

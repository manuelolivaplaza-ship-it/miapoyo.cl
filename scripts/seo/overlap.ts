/**
 * Control de diferenciación con www.programbi.com (regla del Prompt 2).
 * Compara el texto visible de cada página de MiApoyo con su equivalente en ProgramBI
 * usando secuencias de 5 palabras (shingles). Criterio: solapamiento < 20 % y
 * title y H1 distintos.
 *
 *   npx tsx scripts/seo/overlap.ts [http://localhost:3000]
 *
 * Requiere el sitio corriendo (next start) y acceso a internet para leer www.programbi.com.
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"

const base = process.argv[2] ?? "http://localhost:3000"

const careerJson = JSON.parse(
  readFileSync(join(process.cwd(), "data/official/carreras.json"), "utf8"),
) as { slug: string; programbiSlug: string | null }[]

const dynamicCareerPairs: [string, string][] = careerJson
  .filter((c): c is { slug: string; programbiSlug: string } => Boolean(c.programbiSlug))
  .map((c) => [`/carreras/${c.slug}`, `https://www.programbi.com/datos/carreras/${c.programbiSlug}`])

const pairs: [string, string][] = [
  ["/carreras", "https://www.programbi.com/datos/carreras"],
  ...dynamicCareerPairs,
  ["/datos/desempleo", "https://www.programbi.com/datos/desempleo"],
  ["/sueldos/analista-de-datos", "https://www.programbi.com/sueldos-analista-datos-chile"],
  ["/sueldos/medico", "https://www.programbi.com/datos/carreras/medicina"],
  ["/sueldos/enfermero", "https://www.programbi.com/datos/carreras/enfermeria"],
  ["/sueldos/psicologo", "https://www.programbi.com/datos/carreras/psicologia"],
  ["/sueldos/abogado", "https://www.programbi.com/datos/carreras/derecho"],
]

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")

function extract(html: string) {
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "")
  const h1 = decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(header|footer|nav)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
  return { title, h1, text: decode(body).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() }
}

function shingles(text: string, k = 5) {
  const words = text.split(" ").filter(Boolean)
  const set = new Set<string>()
  for (let i = 0; i + k <= words.length; i++) set.add(words.slice(i, i + k).join(" "))
  return set
}

async function main() {
  let failed = false
  for (const [ours, theirs] of pairs) {
    const a = await fetch(base + ours).then((r) => r.text())
    const robots = a.match(/<meta[^>]+name="robots"[^>]+content="([^"]*)"/i)?.[1] ?? ""
    if (ours.startsWith("/carreras") && /noindex/i.test(robots)) {
      console.log(`skip ${ours.padEnd(47)} noindex`)
      continue
    }
    const b = await fetch(theirs, { headers: { "User-Agent": "Mozilla/5.0 (compatible; overlap-check)" } }).then((r) => r.text())
    const A = extract(a)
    const B = extract(b)
    const sa = shingles(A.text)
    const sb = shingles(B.text)
    let shared = 0
    for (const s of sa) if (sb.has(s)) shared++
    const overlap = sa.size ? (shared / sa.size) * 100 : 0
    const sameTitle = A.title.toLowerCase() === B.title.toLowerCase()
    const sameH1 = A.h1.toLowerCase() === B.h1.toLowerCase()
    const ok = overlap < 20 && !sameTitle && !sameH1
    if (!ok) failed = true
    console.log(
      `${ok ? "ok " : "MAL"} ${ours.padEnd(48)} solapamiento ${overlap.toFixed(1).padStart(4)} %  title ${sameTitle ? "IGUAL" : "distinto"}  H1 ${sameH1 ? "IGUAL" : "distinto"}`,
    )
  }
  if (failed) process.exitCode = 1
}

void main()

export {}

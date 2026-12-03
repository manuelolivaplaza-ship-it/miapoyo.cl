/**
 * Control de texto duplicado entre fichas de cargo (/sueldos/[cargo]).
 * Calcula la similitud de Jaccard entre secuencias de 5 palabras (shingles) del texto
 * principal de cada par de fichas (sin header, footer, nav, scripts ni estilos).
 *
 * UMBRAL: 0,3. Falla (código de salida 1) si algún par de fichas INDEXABLES supera 0,3.
 * Los pares con una ficha noindex solo se informan: no compiten en buscadores.
 * Una ficha es indexable si su <meta name="robots"> no contiene noindex. Ojo: con
 * MIAPOYO_INDEXING distinto de "on" todo el sitio sale noindex; para ver el resultado real
 * corre el sitio con MIAPOYO_INDEXING=on.
 *
 *   npx tsx scripts/seo/similarity.ts [http://localhost:3000]
 *
 * Requiere el sitio corriendo (next start).
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "")
const THRESHOLD = 0.3
const SHINGLE = 5

const slugs: string[] = (JSON.parse(readFileSync(join(process.cwd(), "data/official/cargos.json"), "utf8")) as { slug: string }[]).map(
  (c) => c.slug,
)

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")

function mainText(html: string) {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html
  return decode(
    main
      .replace(/<(script|style|noscript|header|footer|nav|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " "),
  )
    .toLowerCase()
    .trim()
}

function shingles(text: string) {
  const words = text.split(/\s+/).filter(Boolean)
  const set = new Set<string>()
  for (let i = 0; i + SHINGLE <= words.length; i++) set.add(words.slice(i, i + SHINGLE).join(" "))
  return set
}

function jaccard(a: Set<string>, b: Set<string>) {
  if (a.size === 0 || b.size === 0) return 0
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter)
}

interface Page {
  slug: string
  indexable: boolean
  set: Set<string>
}

async function load(slug: string): Promise<Page> {
  const res = await fetch(`${base}/sueldos/${slug}`)
  if (!res.ok) throw new Error(`/sueldos/${slug}: HTTP ${res.status}`)
  const html = await res.text()
  const robots = html.match(/<meta[^>]+name="robots"[^>]+content="([^"]*)"/i)?.[1] ?? ""
  return { slug, indexable: !/noindex/i.test(robots), set: shingles(mainText(html)) }
}

async function main() {
  const pages: Page[] = []
  for (const slug of slugs) pages.push(await load(slug))

  const max = new Map<string, { other: string; score: number }>()
  let globalMax: { a: string; b: string; score: number } | null = null
  const over: { a: Page; b: Page; score: number }[] = []
  for (let i = 0; i < pages.length; i++) {
    for (let j = i + 1; j < pages.length; j++) {
      const score = jaccard(pages[i].set, pages[j].set)
      if (!globalMax || score > globalMax.score) globalMax = { a: pages[i].slug, b: pages[j].slug, score }
      for (const [p, q] of [
        [pages[i], pages[j]],
        [pages[j], pages[i]],
      ] as const) {
        if (score > (max.get(p.slug)?.score ?? -1)) max.set(p.slug, { other: q.slug, score })
      }
      if (score > THRESHOLD) over.push({ a: pages[i], b: pages[j], score })
    }
  }

  console.log(`Fichas: ${pages.length}. Indexables: ${pages.filter((p) => p.indexable).length}. Umbral: ${THRESHOLD}`)
  if (globalMax) {
    console.log(`Similitud máxima entre pares: ${globalMax.score.toFixed(2)} (${globalMax.a} y ${globalMax.b})`)
  }
  console.log("")
  for (const p of pages) {
    const m = max.get(p.slug)
    console.log(
      `${p.slug.padEnd(36)} ${p.indexable ? "indexable" : "noindex  "}  max ${(m?.score ?? 0).toFixed(2)}  con ${m?.other ?? "-"}`,
    )
  }

  const fails = over.filter((o) => o.a.indexable && o.b.indexable)
  const info = over.length - fails.length
  if (info > 0) console.log(`\n${info} pares sobre ${THRESHOLD} con alguna ficha noindex (solo informativo).`)
  if (fails.length > 0) {
    console.error(`\nFALLA: ${fails.length} pares de fichas indexables sobre ${THRESHOLD}:`)
    for (const f of fails) console.error(`  ${f.a.slug} y ${f.b.slug}: ${f.score.toFixed(2)}`)
    process.exit(1)
  }
  console.log("\nOK: ningún par de fichas indexables supera el umbral.")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

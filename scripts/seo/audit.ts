/**
 * Auditoría SEO del sitio corriendo (checklist del P7).
 *   npx tsx scripts/seo/audit.ts [http://localhost:3000]
 * Requiere un build hecho con MIAPOYO_INDEXING=on.
 *
 * Revisa, para cada URL de los sitemaps: 200, indexable, canonical propio, un H1,
 * title ≤ 60 y description ≤ 155 únicos, JSON-LD válido, sin raya «—», sin
 * «Datos de ejemplo». Además cuenta enlaces internos entrantes desde páginas indexables
 * (mínimo 3) y verifica que ninguna URL noindex esté en los sitemaps.
 */
const base = process.argv[2] ?? "http://localhost:3000"
const SITE = "https://miapoyo.cl"
const local = (u: string) => u.replace(SITE, base)

interface PageInfo {
  path: string
  status: number
  robots: string
  canonical: string
  h1: number
  title: string
  description: string
  jsonLdTypes: string[]
  jsonLdErrors: number
  emDash: boolean
  sample: boolean
  salaryLevelViolation: boolean
  links: string[]
}

const attr = (html: string, re: RegExp) => html.match(re)?.[1] ?? ""
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')

async function inspect(path: string): Promise<PageInfo> {
  const res = await fetch(base + path, { redirect: "manual" })
  const html = await res.text()
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  const text = body.replace(/<[^>]+>/g, " ")
  const types: string[] = []
  let errors = 0
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1])
      for (const d of Array.isArray(data) ? data : [data]) types.push(d["@type"])
    } catch {
      errors++
    }
  }
  const title = decode(attr(html, /<title>([^<]*)<\/title>/))
  const hasGrupoCiuo1 = /data-salary-level="grupo-ciuo1"/.test(html)
  const hasSpecificSalaryLevel = /data-salary-level="(?:ocupacion-ciuo4|cargo-aviso)"/.test(html)
  const links = [...html.matchAll(/<a[^>]+href="(\/[^"#?]*)/g)].map((m) => m[1].replace(/\/$/, "") || "/")
  return {
    path,
    status: res.status,
    robots: attr(html, /<meta name="robots" content="([^"]+)"/),
    canonical: attr(html, /<link rel="canonical" href="([^"]+)"/),
    h1: (html.match(/<h1[\s>]/g) ?? []).length,
    title,
    description: decode(attr(html, /<meta name="description" content="([^"]*)"/)),
    jsonLdTypes: types,
    jsonLdErrors: errors,
    emDash: text.includes("—"),
    sample: /Datos de ejemplo/.test(text),
    salaryLevelViolation: hasGrupoCiuo1 && !hasSpecificSalaryLevel && /\$\s?[\d.,]+|\bCLP\b/i.test(title),
    links: [...new Set(links)],
  }
}

async function main() {
  const index = await (await fetch(`${base}/sitemap.xml`)).text()
  const segments = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => local(m[1]))
  const urls: string[] = []
  for (const s of segments) {
    const xml = await (await fetch(s)).text()
    urls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "") || "/"))
  }
  console.log(`${segments.length} sitemaps, ${urls.length} URLs`)

  const pages: PageInfo[] = []
  for (const u of urls) pages.push(await inspect(u))

  const problems: string[] = []
  const titles = new Map<string, string[]>()
  const descs = new Map<string, string[]>()
  for (const p of pages) {
    const tag = p.path
    if (p.status !== 200) problems.push(`${tag}: HTTP ${p.status}`)
    if (!p.robots.startsWith("index")) problems.push(`${tag}: robots «${p.robots}» pero está en el sitemap`)
    if (p.canonical.replace(SITE, "").replace(/\/$/, "") !== (p.path === "/" ? "" : p.path)) problems.push(`${tag}: canonical ${p.canonical}`)
    if (p.h1 !== 1) problems.push(`${tag}: ${p.h1} H1`)
    if (p.title.length > 60) problems.push(`${tag}: title de ${p.title.length} caracteres`)
    if (!p.description || p.description.length > 155) problems.push(`${tag}: description de ${p.description.length} caracteres`)
    if (p.jsonLdErrors) problems.push(`${tag}: ${p.jsonLdErrors} JSON-LD inválidos`)
    if (p.emDash) problems.push(`${tag}: contiene «—»`)
    if (p.sample) problems.push(`${tag}: contiene «Datos de ejemplo»`)
    if (p.robots.startsWith("index") && p.salaryLevelViolation) {
      problems.push(`${tag}: indexable con data-salary-level="grupo-ciuo1" y monto en <title>`)
    }
    titles.set(p.title, [...(titles.get(p.title) ?? []), tag])
    descs.set(p.description, [...(descs.get(p.description) ?? []), tag])
  }
  for (const [t, ps] of titles) if (ps.length > 1) problems.push(`title duplicado «${t}»: ${ps.join(", ")}`)
  for (const [, ps] of descs) if (ps.length > 1) problems.push(`description duplicada: ${ps.join(", ")}`)

  // Enlaces entrantes desde páginas indexables.
  const indexable = new Set(pages.map((p) => p.path))
  for (const p of pages) {
    const inbound = pages.filter((q) => q.path !== p.path && q.links.includes(p.path)).length
    if (inbound < 3) problems.push(`${p.path}: ${inbound} enlaces internos entrantes desde páginas indexables`)
  }

  const types = new Map<string, number>()
  for (const p of pages) for (const t of p.jsonLdTypes) types.set(t, (types.get(t) ?? 0) + 1)
  console.log("JSON-LD por tipo:", Object.fromEntries(types))
  console.log(`Indexables auditadas: ${indexable.size}`)
  if (problems.length) {
    console.log(`\n${problems.length} problemas:`)
    for (const p of problems) console.log(" - " + p)
    process.exitCode = 1
  } else {
    console.log("Sin problemas.")
  }
}

void main()

export {}

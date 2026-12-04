/**
 * Auditoría SEO del sitio corriendo (checklist extendido).
 *   npx tsx scripts/seo/audit.ts [http://localhost:3000]
 * Requiere un build hecho con MIAPOYO_INDEXING=on.
 *
 * Revisa, para cada URL de los sitemaps: 200, indexable, canonical propio, un H1,
 * title <= 60 y description <= 155 únicos, JSON-LD válido, sin raya em-dash, sin
 * «Datos de ejemplo», >= 8 enlaces contextuales internos, sin facetas/empresas bajo
 * umbral en sitemaps, sin JobPosting.baseSalary sin sueldo publicado, sin Review/AggregateRating,
 * y herramientas con «Parámetros revisados el» <= 60 días.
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
  contextualLinks: string[]
  jobPostingInvalidSalary: boolean
  paramsCheckedDate: string | null
  hasParamsText: boolean
  underThresholdFacetText: boolean
}

const attr = (html: string, re: RegExp) => html.match(re)?.[1] ?? ""
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')

function collectJsonLdNodes(node: unknown, out: Record<string, unknown>[]) {
  if (!node || typeof node !== "object") return
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdNodes(item, out)
    return
  }
  const obj = node as Record<string, unknown>
  out.push(obj)
  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") collectJsonLdNodes(val, out)
  }
}

function hasValidBaseSalary(baseSalary: unknown): boolean {
  if (!baseSalary || typeof baseSalary !== "object") return false
  const bs = baseSalary as Record<string, unknown>
  const val = bs.value
  if (typeof val === "number") return val > 0
  if (val && typeof val === "object") {
    const q = val as Record<string, unknown>
    for (const k of ["value", "minValue", "maxValue"]) {
      if (typeof q[k] === "number" && (q[k] as number) > 0) return true
    }
  }
  return false
}

function extractContextualHtml(html: string): string {
  return html
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<nav[^>]*aria-label=["']?(?:Principal|Menú principal|Navegación principal|Main)[^"']*["']?[^>]*>[\s\S]*?<\/nav>/gi, " ")
}

async function inspect(path: string): Promise<PageInfo> {
  const res = await fetch(base + path, { redirect: "manual" })
  const html = await res.text()
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  const text = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
  const types: string[] = []
  let errors = 0
  let jobPostingInvalidSalary = false
  const noPublishedSalaryInText = /Sueldo no informado|Sin sueldo publicado/i.test(text)

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]) as unknown
      const nodes: Record<string, unknown>[] = []
      collectJsonLdNodes(data, nodes)
      for (const obj of nodes) {
        const rawType = obj["@type"]
        if (typeof rawType === "string") types.push(rawType)
        else if (Array.isArray(rawType)) {
          for (const t of rawType) if (typeof t === "string") types.push(t)
        }
        const isJobPosting =
          rawType === "JobPosting" || (Array.isArray(rawType) && rawType.includes("JobPosting"))
        if (isJobPosting && "baseSalary" in obj && obj.baseSalary != null) {
          if (!hasValidBaseSalary(obj.baseSalary) || noPublishedSalaryInText) {
            jobPostingInvalidSalary = true
          }
        }
      }
    } catch {
      errors++
    }
  }

  const title = decode(attr(html, /<title>([^<]*)<\/title>/))
  const hasGrupoCiuo1 = /data-salary-level="grupo-ciuo1"/.test(html)
  const hasSpecificSalaryLevel = /data-salary-level="(?:ocupacion-ciuo4|cargo-aviso)"/.test(html)
  const links = [...html.matchAll(/<a[^>]+href="(\/[^"#?]*)/g)].map((m) => m[1].replace(/\/$/, "") || "/")

  const contextualHtml = extractContextualHtml(html)
  const rawContextual = [...contextualHtml.matchAll(/<a[^>]+href="(\/[^"#?]*)/g)]
    .map((m) => m[1].replace(/\/$/, "") || "/")
    .filter((href) => href !== path)

  const hasParamsText = /Par[aá]metros\s+revisados\s+el/i.test(text)
  const paramsDateMatch = text.match(/Par[aá]metros\s+revisados\s+el\s+(\d{4}-\d{2}-\d{2})/i)
  const underThresholdFacetText =
    /umbral m[ií]nimo de \d+ ofertas|Publicamos e indexamos esta combinaci[oó]n cuando/i.test(text)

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
    emDash: text.includes("\u2014"),
    sample: /Datos de ejemplo/.test(text),
    salaryLevelViolation: hasGrupoCiuo1 && !hasSpecificSalaryLevel && /\$\s?[\d.,]+|\bCLP\b/i.test(title),
    links: [...new Set(links)],
    contextualLinks: [...new Set(rawContextual)],
    jobPostingInvalidSalary,
    paramsCheckedDate: paramsDateMatch?.[1] ?? null,
    hasParamsText,
    underThresholdFacetText,
  }
}

async function main() {
  const index = await (await fetch(`${base}/sitemap.xml`)).text()
  const segments = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => local(m[1]))
  const urls: string[] = []
  const facetOrCompanyUrls = new Set<string>()
  for (const s of segments) {
    const xml = await (await fetch(s)).text()
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "") || "/")
    urls.push(...locs)
    if (s.includes("sitemap-empleos-facetas.xml") || s.includes("sitemap-empresas.xml")) {
      for (const l of locs) facetOrCompanyUrls.add(l)
    }
  }
  console.log(`${segments.length} sitemaps, ${urls.length} URLs`)

  const pages: PageInfo[] = []
  for (const u of urls) pages.push(await inspect(u))

  const problems: string[] = []
  const titles = new Map<string, string[]>()
  const descs = new Map<string, string[]>()
  const nowMs = Date.now()

  for (const p of pages) {
    const tag = p.path
    if (p.status !== 200) problems.push(`${tag}: HTTP ${p.status}`)
    if (!p.robots.startsWith("index")) problems.push(`${tag}: robots «${p.robots}» pero está en el sitemap`)
    if (p.canonical.replace(SITE, "").replace(/\/$/, "") !== (p.path === "/" ? "" : p.path)) {
      problems.push(`${tag}: canonical ${p.canonical}`)
    }
    if (p.h1 !== 1) problems.push(`${tag}: ${p.h1} H1`)
    if (!p.title) problems.push(`${tag}: <title> vacío`)
    if (p.title.length > 60) problems.push(`${tag}: title de ${p.title.length} caracteres`)
    if (/grupo\s+ciuo/i.test(p.title)) problems.push(`${tag}: <title> contiene «grupo CIUO» («${p.title}»)`)
    if (!p.description || p.description.length > 155) {
      problems.push(`${tag}: description de ${p.description.length} caracteres`)
    }
    if (p.jsonLdErrors) problems.push(`${tag}: ${p.jsonLdErrors} JSON-LD inválidos`)
    if (p.emDash) problems.push(`${tag}: contiene raya em-dash`)
    if (p.sample) problems.push(`${tag}: contiene «Datos de ejemplo»`)
    if (p.robots.startsWith("index") && p.salaryLevelViolation) {
      problems.push(`${tag}: indexable con data-salary-level="grupo-ciuo1" y monto en <title>`)
    }
    if (p.robots.startsWith("index") && p.contextualLinks.length < 8) {
      problems.push(`${tag}: solo ${p.contextualLinks.length} enlaces contextuales internos (mínimo 8)`)
    }
    if (facetOrCompanyUrls.has(p.path) && (!p.robots.startsWith("index") || p.underThresholdFacetText)) {
      problems.push(`${tag}: faceta o empresa bajo umbral presente en sitemap`)
    }
    if (p.jobPostingInvalidSalary) {
      problems.push(`${tag}: JobPosting contiene baseSalary sin sueldo publicado`)
    }
    if (p.jsonLdTypes.includes("Review") || p.jsonLdTypes.includes("AggregateRating")) {
      problems.push(`${tag}: contiene JSON-LD prohibido (Review o AggregateRating)`)
    }
    if (p.path.startsWith("/herramientas/calculadora-") || p.path.startsWith("/herramientas/comparador-")) {
      if (!p.hasParamsText || !p.paramsCheckedDate) {
        problems.push(`${tag}: falta «Parámetros revisados el AAAA-MM-DD»`)
      } else {
        const parsed = Date.parse(`${p.paramsCheckedDate}T00:00:00Z`)
        const ageDays = (nowMs - parsed) / 86_400_000
        if (Number.isNaN(ageDays) || ageDays > 60) {
          problems.push(`${tag}: parámetros con más de 60 días (${p.paramsCheckedDate})`)
        }
      }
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

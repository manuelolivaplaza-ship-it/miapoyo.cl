/**
 * Verificación integral de prelanzamiento (Prompt v2).
 *   BASE_URL=http://localhost:3100 npm run seo:prelaunch
 *   npx tsx scripts/seo/prelaunch.ts [http://localhost:3100]
 */
import { execSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { guides } from "../../content/guias"

const base = (process.env.BASE_URL ?? process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "")

const ORIGINAL_GUIDE_SLUGS = new Set([
  "como-hacer-un-curriculum",
  "carta-de-presentacion",
  "entrevista-de-trabajo",
  "curriculum-ats",
  "curriculum-sin-experiencia",
  "practica-profesional",
  "trabajo-sin-experiencia",
  "primer-empleo",
  "preguntas-entrevista-de-trabajo",
  "trabajo-remoto",
  "finiquito",
  "seguro-de-cesantia",
  "cursos-gratis",
  "cursos-sence",
  "que-estudiar",
])

const TOOL_PATHS = [
  "/herramientas",
  "/herramientas/calculadora-sueldo-liquido",
  "/herramientas/calculadora-finiquito",
  "/herramientas/calculadora-horas-extra",
  "/herramientas/calculadora-vacaciones-proporcionales",
  "/herramientas/calculadora-gratificacion",
  "/herramientas/calculadora-jornada-ley-40-horas",
]

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')

function extractTitle(html: string): string {
  const match = html.match(/<title>([^<]*)<\/title>/i)
  return decode(match?.[1]?.trim() ?? "")
}

function extractRobots(html: string): string {
  const m1 = html.match(/<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i)
  if (m1?.[1]) return m1[1]
  const m2 = html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']robots["']/i)
  return m2?.[1] ?? ""
}

function extractJsonLdTypes(html: string): string[] {
  const types: string[] = []
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed = JSON.parse(m[1]) as unknown
      const items = Array.isArray(parsed) ? parsed : [parsed]
      for (const item of items) {
        if (!item || typeof item !== "object") continue
        const obj = item as Record<string, unknown>
        if (typeof obj["@type"] === "string") types.push(obj["@type"])
        if (Array.isArray(obj["@type"])) {
          for (const t of obj["@type"]) if (typeof t === "string") types.push(t)
        }
        if (Array.isArray(obj["@graph"])) {
          for (const g of obj["@graph"]) {
            if (g && typeof g === "object" && typeof (g as Record<string, unknown>)["@type"] === "string") {
              types.push((g as Record<string, unknown>)["@type"] as string)
            }
          }
        }
      }
    } catch {
      // JSON-LD invalido sera detectado por ausencia de tipo esperado
    }
  }
  return types
}

async function fetchText(path: string): Promise<{ status: number; body: string }> {
  const res = await fetch(`${base}${path}`, { redirect: "manual" })
  const body = await res.text()
  return { status: res.status, body }
}

async function fetchStatus(path: string): Promise<number> {
  const res = await fetch(`${base}${path}`, { redirect: "manual" })
  await res.arrayBuffer()
  return res.status
}

async function main() {
  const failures: string[] = []
  let passed = 0

  const check = (ok: boolean, label: string, detail?: string) => {
    if (ok) {
      passed++
    } else {
      failures.push(detail ? `${label}: ${detail}` : label)
    }
  }

  console.log(`Verificando prelanzamiento contra ${base}...\n`)

  // 1. robots.txt, sitemap.xml, sitemap-hubs.xml y sitemap-herramientas.xml
  for (const path of ["/robots.txt", "/sitemap.xml", "/sitemap-hubs.xml", "/sitemap-herramientas.xml"]) {
    const { status } = await fetchText(path)
    check(status === 200, `${path} HTTP 200`, `recibido ${status}`)
  }

  // 2. /datos/desempleo indexable y presente en sitemap-hubs.xml (Prompt v3)
  const hubsRes = await fetchText("/sitemap-hubs.xml")
  const desempleoRes = await fetchText("/datos/desempleo")
  check(desempleoRes.status === 200, "/datos/desempleo HTTP 200", `recibido ${desempleoRes.status}`)
  const desempleoRobots = extractRobots(desempleoRes.body)
  check(!/noindex/i.test(desempleoRobots), "/datos/desempleo es indexable (sin noindex)", `robots="${desempleoRobots}"`)
  check(
    /rel=["']canonical["'][^>]+href=["']https:\/\/miapoyo\.cl\/datos\/desempleo["']/i.test(desempleoRes.body) ||
      /href=["']https:\/\/miapoyo\.cl\/datos\/desempleo["'][^>]+rel=["']canonical["']/i.test(desempleoRes.body),
    "/datos/desempleo tiene canonical propio",
  )
  check(hubsRes.body.includes("/datos/desempleo"), "/datos/desempleo está en /sitemap-hubs.xml")

  // 3. /herramientas y las 15 herramientas (calculadoras y comparadores)
  const herramientasSitemapRes = await fetchText("/sitemap-herramientas.xml")
  const sitemapToolPaths = [...herramientasSitemapRes.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    m[1].replace(/^https:\/\/miapoyo\.cl/, ""),
  )
  check(
    sitemapToolPaths.length >= 15,
    "/sitemap-herramientas.xml incluye al menos 15 herramientas",
    `encontradas=${sitemapToolPaths.length}`,
  )
  const allToolPaths = [...new Set([...TOOL_PATHS, ...sitemapToolPaths])]
  for (const path of allToolPaths) {
    const { status, body } = await fetchText(path)
    check(status === 200, `${path} HTTP 200`, `recibido ${status}`)
    const title = extractTitle(body)
    check(title.length > 0 && title.length <= 60, `${path} <title> <= 60 caracteres`, `len=${title.length} ("${title}")`)
    const ldTypes = extractJsonLdTypes(body)
    check(ldTypes.includes("FAQPage"), `${path} incluye JSON-LD FAQPage`, `tipos=${ldTypes.join(", ") || "ninguno"}`)
    if (path !== "/herramientas") {
      check(/Par[aá]metros\s+revisados\s+el/i.test(body), `${path} incluye "Parámetros revisados el"`)
    }
  }

  // 4. Las 6 guias nuevas retornan 200
  const newGuides = guides.filter((g) => g.status !== "borrador" && !ORIGINAL_GUIDE_SLUGS.has(g.slug))
  check(newGuides.length >= 6, "Existen al menos 6 guías nuevas registradas", `encontradas=${newGuides.length}`)
  for (const g of newGuides) {
    const status = await fetchStatus(`/guias/${g.slug}`)
    check(status === 200, `/guias/${g.slug} HTTP 200`, `recibido ${status}`)
  }

  // 5. Plantilla DOCX descargable
  const plantillaStatus = await fetchStatus("/plantillas/plantilla-carta-de-renuncia.docx")
  check(plantillaStatus === 200, "/plantillas/plantilla-carta-de-renuncia.docx HTTP 200", `recibido ${plantillaStatus}`)

  // 6. /terminos y /privacidad
  const terminosRes = await fetchText("/terminos")
  check(terminosRes.status === 200, "/terminos HTTP 200", `recibido ${terminosRes.status}`)
  check(terminosRes.body.includes('id="empleadores"'), '/terminos contiene id="empleadores"')

  const privacidadRes = await fetchText("/privacidad")
  check(privacidadRes.status === 200, "/privacidad HTTP 200", `recibido ${privacidadRes.status}`)
  check(/\d{1,2}\s+de\s+[a-z]+\s+de\s+20\d{2}/i.test(privacidadRes.body), "/privacidad incluye fecha real de actualización")

  // 7. /sueldos/grupo/2 sin "grupo CIUO" en <title>
  const grupo2Res = await fetchText("/sueldos/grupo/2")
  check(grupo2Res.status === 200, "/sueldos/grupo/2 HTTP 200", `recibido ${grupo2Res.status}`)
  const grupo2Title = extractTitle(grupo2Res.body)
  check(!/grupo\s+ciuo/i.test(grupo2Title), '/sueldos/grupo/2 <title> no contiene "grupo CIUO"', `title="${grupo2Title}"`)
  check(grupo2Title.length > 0 && grupo2Title.length <= 60, "/sueldos/grupo/2 <title> <= 60 caracteres", `len=${grupo2Title.length}`)

  // 8. Sanity check de parametros laborales
  try {
    execSync("npm run data:check-params", { stdio: "inherit" })
    check(true, "npm run data:check-params")
  } catch {
    check(false, "npm run data:check-params", "falló la validación de parámetros laborales")
  }

  // 9. Páginas nuevas v4 y CSV del Índice MiApoyo
  for (const path of ["/nuestra-promesa", "/ruta-salarial", "/empresas/publicar", "/indice/metodologia"]) {
    const { status, body } = await fetchText(path)
    check(status === 200, `${path} HTTP 200`, `recibido ${status}`)
    const title = extractTitle(body)
    check(title.length > 0 && title.length <= 60, `${path} <title> <= 60 caracteres`, `len=${title.length} ("${title}")`)
  }

  const csvRes = await fetch(`${base}/indice/2026-11.csv`, { redirect: "manual" })
  const csvBody = await csvRes.text()
  check(csvRes.status === 200, "/indice/2026-11.csv HTTP 200", `recibido ${csvRes.status}`)
  check(
    (csvRes.headers.get("content-type") ?? "").includes("text/csv"),
    "/indice/2026-11.csv Content-Type text/csv",
    `recibido ${csvRes.headers.get("content-type") ?? "ninguno"}`,
  )
  check(csvBody.includes("CC BY-SA 4.0") && csvBody.includes("sueldos_region"), "/indice/2026-11.csv contiene licencia CC BY-SA 4.0 y datos")

  // 10. Rutas v5 de transparencia/ingesta y ausencia de fetch directo a ATS en app/api/**
  for (const routePath of ["/bot", "/empresas/retirar", "/fuentes", "/empleos/part-time"]) {
    const status = await fetchStatus(routePath)
    check(status === 200, `${routePath} HTTP 200`, `recibido ${status}`)
  }

  const forbiddenAtsHosts = [
    "boards-api.greenhouse.io",
    "api.lever.co",
    "api.ashbyhq.com",
    "apply.workable.com",
    "teamtailor.com/jobs.rss",
  ]
  const apiRoot = path.resolve(process.cwd(), "app", "api")
  const apiFiles: string[] = []
  const walkApi = (dir: string) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walkApi(full)
      else if (entry.isFile() && /\.(ts|tsx|js|mjs)$/.test(entry.name)) apiFiles.push(full)
    }
  }
  walkApi(apiRoot)

  const atsViolations: string[] = []
  for (const file of apiFiles) {
    const content = fs.readFileSync(file, "utf8")
    for (const host of forbiddenAtsHosts) {
      if (content.includes(host)) {
        atsViolations.push(`${path.relative(process.cwd(), file)} (${host})`)
      }
    }
  }
  check(
    atsViolations.length === 0,
    "Ningún archivo en app/api/** consulta directamente endpoints externos de ATS",
    atsViolations.join("; "),
  )

  // 11. Verificaciones v9: robots.txt, llms.txt, /empleos/publicar noindex, /empresas/*, 0 JobPosting en ingestados
  const robotsRes = await fetchText("/robots.txt")
  check(robotsRes.status === 200, "/robots.txt HTTP 200", `recibido ${robotsRes.status}`)
  if (process.env.MIAPOYO_INDEXING === "on") {
    check(/Sitemap:\s*https:\/\/miapoyo\.cl\/sitemap\.xml/i.test(robotsRes.body), "/robots.txt declara Sitemap canónico")
  }

  const llmsRes = await fetchText("/llms.txt")
  check(llmsRes.status === 200, "/llms.txt HTTP 200", `recibido ${llmsRes.status}`)
  check(llmsRes.body.includes("https://miapoyo.cl") && llmsRes.body.includes("## Para empresas"), "/llms.txt incluye host canónico y Para empresas")

  const formPubRes = await fetch(`${base}/empleos/publicar`, { redirect: "manual" })
  const formPubLocation = formPubRes.headers.get("location") ?? ""
  check(
    (formPubRes.status === 307 || formPubRes.status === 308) && formPubLocation.includes("/empresas/registro"),
    "/empleos/publicar redirige (307/308) a /empresas/registro",
    `recibido ${formPubRes.status} (${formPubLocation || "sin location"})`,
  )

  const empGuiasSmRes = await fetchText("/sitemap-empresas-guias.xml")
  check(empGuiasSmRes.status === 200, "/sitemap-empresas-guias.xml HTTP 200", `recibido ${empGuiasSmRes.status}`)

  for (const empPath of [
    "/empresas/precios",
    "/empresas/portales-de-empleo-chile",
    "/empresas/alternativa-a-laborum",
    "/empresas/alternativa-a-computrabajo",
    "/empresas/alternativa-a-trabajando",
    "/empresas/alternativa-a-chiletrabajos",
    "/empresas/guias/como-publicar-una-oferta-de-trabajo",
    "/empresas/guias/como-redactar-un-aviso-de-trabajo",
    "/empresas/guias/como-reclutar-personal",
  ]) {
    const { status, body } = await fetchText(empPath)
    check(status === 200, `${empPath} HTTP 200`, `recibido ${status}`)
    const title = extractTitle(body)
    check(title.length > 0 && title.length <= 60, `${empPath} <title> <= 60`, `len=${title.length}`)
    const h1Count = (body.match(/<h1\b/gi) ?? []).length
    check(h1Count === 1, `${empPath} tiene exactamente 1 H1`, `h1Count=${h1Count}`)
  }

  const snapPath = path.resolve(process.cwd(), "data/generated/jobs-snapshot.json")
  if (fs.existsSync(snapPath)) {
    const snap = JSON.parse(fs.readFileSync(snapPath, "utf8")) as { offers?: Array<{ id: string }> }
    const sample = (snap.offers ?? []).slice(0, 10)
    let jobPostingFound = 0
    for (const o of sample) {
      const { body } = await fetchText(`/empleos/aviso/${encodeURIComponent(o.id)}`)
      if (extractJsonLdTypes(body).includes("JobPosting")) jobPostingFound++
    }
    check(jobPostingFound === 0, "0 JobPosting en muestra de avisos ingestados", `encontrados=${jobPostingFound}`)
  }

  console.log(`\nResumen: ${passed} verificaciones OK, ${failures.length} fallos.`)
  if (failures.length > 0) {
    console.error("\nFallos detectados:")
    for (const f of failures) console.error(` - ${f}`)
    process.exitCode = 1
  }
}

void main()

export {}

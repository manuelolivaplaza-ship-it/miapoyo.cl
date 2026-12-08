import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { checkRobotsPolicy, getBotUserAgent, withHostPoliteness } from "../../workers/ingesta/robots"

export interface EmpresaContratandoEntry {
  slug: string
  nombre: string
  sector: string
  region?: string
  url_vacantes: string
  plataforma: string
  origen_enlace: string
  verificado_en: string
  estado: "visible" | "oculto" | "retirado"
  fallos_consecutivos?: number
}

interface EmpresaChileEntry {
  nombre: string
  slug: string
  dominio: string
  urlSitio: string
  sector: string
}

const CAREERS_LINK_RE =
  /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,180}?)<\/a>/gi
const CAREERS_KEYWORD_RE =
  /(?:trabaja\s+con\s+nosotros|trabaja\s+en|carreras|empleos|vacantes|postula|unete|careers|jobs|oportunidades)/i

async function probeUrlOk(url: string): Promise<{ ok: boolean; finalUrl?: string; html?: string }> {
  try {
    const robots = await checkRobotsPolicy(url).catch(() => ({ allowed: true }))
    if (!robots.allowed) {
      return { ok: true, finalUrl: url }
    }
    const res = await withHostPoliteness(url, () =>
      fetch(url, {
        method: "GET",
        headers: {
          "User-Agent": getBotUserAgent(),
          Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(10_000),
      }),
    )
    if (res.status >= 200 && res.status < 400) {
      const ct = res.headers.get("content-type") ?? ""
      const html = ct.includes("text/html") ? await res.text() : undefined
      return { ok: true, finalUrl: res.url || url, html }
    }
    if (res.status === 403 || res.status === 429) {
      // Muchos sitios corporativos bloquean bots pero siguen vivos para usuarios en navegador
      return { ok: true, finalUrl: url }
    }
    return { ok: false }
  } catch {
    return { ok: false }
  }
}

function extractCareersUrlFromHtml(html: string, baseUrl: string): string | null {
  let match: RegExpExecArray | null
  CAREERS_LINK_RE.lastIndex = 0
  while ((match = CAREERS_LINK_RE.exec(html)) !== null) {
    const href = match[1]?.trim()
    const text = match[2]?.replace(/<[^>]+>/g, " ").trim() ?? ""
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) continue
    if (!CAREERS_KEYWORD_RE.test(href) && !CAREERS_KEYWORD_RE.test(text)) continue
    try {
      const resolved = new URL(href, baseUrl)
      if (resolved.protocol === "https:" || resolved.protocol === "http:") {
        return resolved.href.replace(/^http:\/\//i, "https://")
      }
    } catch {
      // Ignorar URLs inválidas
    }
  }
  return null
}

async function main() {
  const filePath = resolve(process.cwd(), "data/config/empresas-contratando.json")
  const empresasPath = resolve(process.cwd(), "data/config/empresas-chile.json")
  const list = JSON.parse(readFileSync(filePath, "utf8")) as EmpresaContratandoEntry[]
  const empresasChile = existsSync(empresasPath)
    ? (JSON.parse(readFileSync(empresasPath, "utf8")) as EmpresaChileEntry[])
    : []

  const today = new Date().toISOString().slice(0, 10)
  let verifiedOk = 0
  let hiddenCount = 0

  for (const item of list) {
    if (item.estado === "retirado") continue
    const check = await probeUrlOk(item.url_vacantes)
    if (check.ok) {
      item.verificado_en = today
      item.fallos_consecutivos = 0
      item.estado = "visible"
      verifiedOk++
    } else {
      const fails = (item.fallos_consecutivos ?? 0) + 1
      item.fallos_consecutivos = fails
      if (fails >= 2) {
        item.estado = "oculto"
        hiddenCount++
      }
    }
  }

  // Si aún hay menos de 60 empresas visibles, buscar enlaces reales "Trabaja con nosotros" en dominios verificados
  const existingSlugs = new Set(list.map((i) => i.slug))
  let visibleCount = list.filter((i) => i.estado === "visible").length

  for (const emp of empresasChile) {
    if (visibleCount >= 68) break
    if (!emp.urlSitio || existingSlugs.has(emp.slug)) continue
    const home = await probeUrlOk(emp.urlSitio)
    if (!home.ok || !home.html) continue
    const careersUrl = extractCareersUrlFromHtml(home.html, home.finalUrl || emp.urlSitio)
    if (!careersUrl) continue
    // Evitar agregar si apunta a un ATS ya ingestado por API pública
    if (/(greenhouse\.io|lever\.co|ashbyhq\.com|teamtailor\.com|workable\.com|breezy\.hr|recruitee\.com|personio\.de)/i.test(careersUrl)) {
      continue
    }
    existingSlugs.add(emp.slug)
    list.push({
      slug: emp.slug,
      nombre: emp.nombre,
      sector: emp.sector || "general",
      url_vacantes: careersUrl,
      plataforma: "sitio propio",
      origen_enlace: emp.urlSitio,
      verificado_en: today,
      estado: "visible",
      fallos_consecutivos: 0,
    })
    visibleCount++
    verifiedOk++
  }

  writeFileSync(filePath, JSON.stringify(list, null, 2) + "\n", "utf8")
  console.log(
    JSON.stringify(
      {
        total: list.length,
        visible: list.filter((i) => i.estado === "visible").length,
        hidden: hiddenCount,
        verifiedOk,
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

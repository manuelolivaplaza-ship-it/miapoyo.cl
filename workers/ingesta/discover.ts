import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { parse as parseCsv } from "csv-parse/sync"
import { getDefaultSeedSources } from "../../lib/jobs/seed-sources"
import { fetchFromSourceAdapter } from "./adapters"
import { normalizeChileLocation } from "./location"
import { checkRobotsPolicy, getBotUserAgent, withHostPoliteness } from "./robots"
import type { SeedSource } from "./types"

const PROBE_PATHS = ["/trabaja-con-nosotros", "/empleos", "/careers"]

export interface AtsMatch {
  ats: string
  endpoint: string
  evidenceUrl: string
}

const ATS_PATTERNS: Array<{
  ats: string
  re: RegExp
  buildEndpoint: (match: RegExpExecArray) => string
}> = [
  {
    ats: "greenhouse",
    re: /https?:\/\/(?:boards|job-boards)\.greenhouse\.io\/([a-z0-9_-]+)/i,
    buildEndpoint: (m) => `https://boards-api.greenhouse.io/v1/boards/${m[1]}/jobs`,
  },
  {
    ats: "lever",
    re: /https?:\/\/jobs\.lever\.co\/([a-z0-9_-]+)/i,
    buildEndpoint: (m) => `https://api.lever.co/v0/postings/${m[1]}?mode=json`,
  },
  {
    ats: "ashby",
    re: /https?:\/\/jobs\.ashbyhq\.com\/([a-z0-9_-]+)/i,
    buildEndpoint: (m) => `https://api.ashbyhq.com/posting-api/job-board/${m[1]}`,
  },
  {
    ats: "teamtailor",
    re: /https?:\/\/([a-z0-9-]+(?:\.na)?)\.teamtailor\.com/i,
    buildEndpoint: (m) => `https://${m[1]}.teamtailor.com/jobs.rss`,
  },
  {
    ats: "workable",
    re: /https?:\/\/apply\.workable\.com\/([a-z0-9_-]+)/i,
    buildEndpoint: (m) => `https://apply.workable.com/api/v1/widget/accounts/${m[1]}`,
  },
  {
    ats: "recruitee",
    re: /https?:\/\/([a-z0-9-]+)\.recruitee\.com/i,
    buildEndpoint: (m) => `https://${m[1]}.recruitee.com/api/offers/`,
  },
  {
    ats: "personio",
    re: /https?:\/\/([a-z0-9-]+)\.jobs\.personio\.de/i,
    buildEndpoint: (m) => `https://${m[1]}.jobs.personio.de/xml`,
  },
  {
    ats: "bamboohr",
    re: /https?:\/\/([a-z0-9-]+)\.bamboohr\.com\/careers/i,
    buildEndpoint: (m) => `https://${m[1]}.bamboohr.com/careers/list`,
  },
  {
    ats: "breezy",
    re: /https?:\/\/([a-z0-9-]+)\.breezy\.hr/i,
    buildEndpoint: (m) => `https://${m[1]}.breezy.hr/json`,
  },
  {
    ats: "genoma",
    re: /https?:\/\/jobs\.genoma\.work\/([a-z0-9_-]+)/i,
    buildEndpoint: () => "https://jobs.genoma.work/sitemap.xml",
  },
  {
    ats: "gupy",
    re: /https?:\/\/([a-z0-9-]+)\.gupy\.io/i,
    buildEndpoint: (m) => `https://${m[1]}.gupy.io/sitemap.xml`,
  },
  {
    ats: "sap-csb",
    re: /https?:\/\/([a-z0-9.-]*(?:jobs2web\.com|jobs\.hr\.cloud\.sap)[a-z0-9.-]*)/i,
    buildEndpoint: (m) => `https://${m[1]}/sitemap.xml`,
  },
  {
    ats: "cornerstone",
    re: /https?:\/\/([a-z0-9.-]*\.csod\.com)/i,
    buildEndpoint: (m) => `https://${m[1]}`,
  },
  {
    ats: "hiringroom",
    re: /https?:\/\/([a-z0-9-]+)\.hiringroom\.com/i,
    buildEndpoint: (m) => `https://${m[1]}.hiringroom.com/jobs`,
  },
  {
    ats: "workday",
    re: /https?:\/\/([a-z0-9.-]+\.myworkdayjobs\.com\/[^\s"'<>]+)/i,
    buildEndpoint: (m) => `https://${m[1]}`,
  },
  {
    ats: "successfactors-legacy",
    re: /https?:\/\/(career\d*\.successfactors\.com\/[^\s"'<>]+)/i,
    buildEndpoint: (m) => `https://${m[1]}`,
  },
  {
    ats: "eightfold",
    re: /https?:\/\/([a-z0-9-]+\.eightfold\.ai)/i,
    buildEndpoint: (m) => `https://${m[1]}/careers`,
  },
  {
    ats: "trabajando",
    re: /https?:\/\/([a-z0-9-]+)\.trabajando\.cl/i,
    buildEndpoint: (m) => `https://${m[1]}.trabajando.cl`,
  },
  {
    ats: "buk",
    re: /https?:\/\/([a-z0-9-]+)\.buk\.cl/i,
    buildEndpoint: (m) => `https://${m[1]}.buk.cl/trabaja-con-nosotros`,
  },
  {
    ats: "smartrecruiters",
    re: /https?:\/\/careers\.smartrecruiters\.com\/([a-z0-9_-]+)/i,
    buildEndpoint: (m) => `https://careers.smartrecruiters.com/${m[1]}`,
  },
]

export function detectAtsInHtml(html: string): AtsMatch | null {
  for (const pattern of ATS_PATTERNS) {
    const m = pattern.re.exec(html)
    if (m) {
      return {
        ats: pattern.ats,
        endpoint: pattern.buildEndpoint(m),
        evidenceUrl: m[0],
      }
    }
  }
  return null
}

function countJobPostingJsonLd(html: string): number {
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let count = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    if (/"@type"\s*:\s*(?:"JobPosting"|\[[^\]]*"JobPosting")/i.test(m[1])) {
      count++
    }
  }
  return count
}

function parseArgValue(argv: string[], flag: string): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === flag && argv[i + 1]) return argv[i + 1]
    if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1)
  }
  return null
}

export async function discoverDomainSource(rawDomain: string) {
  const cleanDomain = rawDomain.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").trim().toLowerCase()
  const slugBase = cleanDomain.replace(/\.[a-z.]+$/, "").replace(/[^a-z0-9-]+/g, "-")
  const origin = `https://${cleanDomain}`

  const probed: Array<{
    url: string
    robotsAllowed: boolean
    crawlDelayMs: number
    status: number
    atsMatch: AtsMatch | null
    jsonLdCount: number
  }> = []

  let bestAts: AtsMatch | null = null
  let bestJsonLdUrl: string | null = null
  let bestJsonLdCount = 0

  for (const path of PROBE_PATHS) {
    const targetUrl = `${origin}${path}`
    const robots = await checkRobotsPolicy(targetUrl)
    if (!robots.allowed) {
      probed.push({
        url: targetUrl,
        robotsAllowed: false,
        crawlDelayMs: robots.crawlDelayMs,
        status: 0,
        atsMatch: null,
        jsonLdCount: 0,
      })
      continue
    }

    try {
      const res = await withHostPoliteness(
        targetUrl,
        () =>
          fetch(targetUrl, {
            method: "GET",
            headers: {
              "User-Agent": getBotUserAgent(),
              Accept: "text/html,application/xhtml+xml",
            },
            redirect: "follow",
            signal: AbortSignal.timeout(10_000),
          }),
        { logDelay: false },
      )

      const html = res.ok ? await res.text() : ""
      const atsMatch = html ? detectAtsInHtml(html) : null
      const jsonLdCount = html ? countJobPostingJsonLd(html) : 0

      if (atsMatch && !bestAts) bestAts = atsMatch
      if (jsonLdCount > bestJsonLdCount) {
        bestJsonLdCount = jsonLdCount
        bestJsonLdUrl = res.url || targetUrl
      }

      probed.push({
        url: targetUrl,
        robotsAllowed: true,
        crawlDelayMs: robots.crawlDelayMs,
        status: res.status,
        atsMatch,
        jsonLdCount,
      })
    } catch {
      probed.push({
        url: targetUrl,
        robotsAllowed: true,
        crawlDelayMs: robots.crawlDelayMs,
        status: 0,
        atsMatch: null,
        jsonLdCount: 0,
      })
    }
  }

  let candidate: SeedSource | null = null
  if (bestAts) {
    const requiresAuth = bestAts.ats === "buk" || bestAts.ats === "smartrecruiters"
    candidate = {
      id: `${bestAts.ats.slice(0, 3)}-${slugBase}`,
      nombre: slugBase.toUpperCase(),
      tipo: requiresAuth ? "autorizada" : "ats-publico",
      ats: bestAts.ats,
      endpoint: bestAts.endpoint,
      dominioEmpresa: cleanDomain,
      consultora: false,
      estado: "pendiente",
      motivoEstado: requiresAuth
        ? `${bestAts.ats} detectado; requiere autorización explícita del empleador`
        : "Detectado automáticamente; pendiente de revisión editorial",
    }
  } else if (bestJsonLdUrl && bestJsonLdCount > 0) {
    candidate = {
      id: `cr-${slugBase}`,
      nombre: slugBase.toUpperCase(),
      tipo: "crawler",
      ats: "crawler",
      endpoint: bestJsonLdUrl,
      dominioEmpresa: cleanDomain,
      consultora: false,
      estado: "pendiente",
      motivoEstado: `Detectado JSON-LD JobPosting (${bestJsonLdCount}); pendiente de revisión`,
    }
  }

  return {
    domain: cleanDomain,
    checkedAt: new Date().toISOString(),
    candidate,
    evidence: {
      probed,
      detectedAts: bestAts,
      jsonLdUrl: bestJsonLdUrl,
      jsonLdCount: bestJsonLdCount,
    },
  }
}

interface EmpresaChileEntry {
  nombre: string
  slug: string
  dominio: string
  urlSitio: string
  sector: string
}

export interface DiscoveryProposal {
  id: string
  empresa: string
  ats: string
  slug: string
  endpoint: string
  dominioEmpresa: string
  avisosTotal: number
  avisosChile: number
  muestra: Array<{ title: string; location: string }>
  robots: string
  descubiertoEn: string
  estado: "propuesta" | "activa"
  origenDescubrimiento: string
}

interface NegativeCacheFile {
  version: 1
  entries: Record<string, string> // key -> ISO timestamp
}

const NEG_CACHE_PATH = resolve(process.cwd(), "data/generated/descubrimiento-cache.json")
const AUTO_ACTIVATE_ATS = new Set(["greenhouse", "lever", "ashby", "teamtailor"])

function loadNegativeCache(): NegativeCacheFile {
  if (existsSync(NEG_CACHE_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(NEG_CACHE_PATH, "utf8")) as Partial<NegativeCacheFile>
      return { version: 1, entries: parsed.entries ?? {} }
    } catch {
      // Cache corrupta
    }
  }
  return { version: 1, entries: {} }
}

function saveNegativeCache(cache: NegativeCacheFile): void {
  const dir = dirname(NEG_CACHE_PATH)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(NEG_CACHE_PATH, JSON.stringify(cache), "utf8")
}

function buildSlugVariants(nombre: string): string[] {
  const clean = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(?:s\.?a\.?|spa|ltda|chile)\b/g, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
  const words = clean.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const compact = words.join("")
  const hyphen = words.join("-")
  return [...new Set([compact, hyphen, `${compact}chile`, `${hyphen}-chile`])].filter((s) => s.length >= 2)
}

function slugCandidateEndpoints(slug: string): Array<{ ats: string; endpoint: string }> {
  return [
    { ats: "greenhouse", endpoint: `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs` },
    { ats: "lever", endpoint: `https://api.lever.co/v0/postings/${slug}?mode=json` },
    { ats: "ashby", endpoint: `https://api.ashbyhq.com/posting-api/job-board/${slug}` },
    { ats: "teamtailor", endpoint: `https://${slug}.teamtailor.com/jobs.rss` },
    { ats: "teamtailor", endpoint: `https://${slug}.na.teamtailor.com/jobs.rss` },
    { ats: "workable", endpoint: `https://apply.workable.com/api/v1/widget/accounts/${slug}` },
    { ats: "recruitee", endpoint: `https://${slug}.recruitee.com/api/offers/` },
    { ats: "personio", endpoint: `https://${slug}.jobs.personio.de/xml` },
    { ats: "bamboohr", endpoint: `https://${slug}.bamboohr.com/careers/list` },
    { ats: "breezy", endpoint: `https://${slug}.breezy.hr/json` },
  ]
}

export async function runBatchDiscovery(opts: { maxMinutes?: number; maxRequests?: number } = {}) {
  const maxMinutes = Math.max(1, opts.maxMinutes ?? Number(process.env.DISCOVERY_MAX_MINUTES ?? 30))
  const maxRequests = Math.max(10, opts.maxRequests ?? 2000)
  const autoActivate = process.env.DISCOVERY_AUTO_ACTIVATE === "on"
  const deadlineMs = Date.now() + maxMinutes * 60_000
  const nowIso = new Date().toISOString()
  const todayIso = nowIso.slice(0, 10)
  const thirtyDaysAgoMs = Date.now() - 30 * 86_400_000

  const empresasPath = resolve(process.cwd(), "data/config/empresas-chile.json")
  const empresas = existsSync(empresasPath)
    ? (JSON.parse(readFileSync(empresasPath, "utf8")) as EmpresaChileEntry[])
    : []

  const existingSources = getDefaultSeedSources({ includePublicApis: true })
  const knownEndpoints = new Set(existingSources.map((s) => s.endpoint.toLowerCase().replace(/\/+$/, "")))
  const knownIds = new Set(existingSources.map((s) => s.id))

  // Cargar dominios retirados (opt-out) y rechazos recordados
  const excludedDomains = new Set<string>()
  const removedPath = resolve(process.cwd(), "data/config/removed-urls.json")
  if (existsSync(removedPath)) {
    try {
      const parsed = JSON.parse(readFileSync(removedPath, "utf8")) as unknown[]
      for (const item of parsed) {
        const d = typeof item === "string" ? item : (item as { domain?: string })?.domain
        if (d && !d.includes("://")) excludedDomains.add(d.trim().toLowerCase().replace(/^www\./, ""))
      }
    } catch {}
  }
  const decisionsPath = resolve(process.cwd(), "data/config/fuentes-decisiones.json")
  const rejectedIds = new Set<string>()
  if (existsSync(decisionsPath)) {
    try {
      const dec = JSON.parse(readFileSync(decisionsPath, "utf8")) as { rejected?: string[] }
      for (const id of dec.rejected ?? []) rejectedIds.add(id)
    } catch {}
  }

  const negCache = loadNegativeCache()
  const isNegCached = (key: string) => {
    const ts = negCache.entries[key]
    if (!ts) return false
    const ms = Date.parse(ts)
    return Number.isFinite(ms) && ms > thirtyDaysAgoMs
  }

  let requests = 0
  let hits = 0
  const propuestas: DiscoveryProposal[] = []
  const descartadosConMotivo: Array<{ target: string; motivo: string }> = []

  const hasBudget = () => Date.now() < deadlineMs && requests < maxRequests

  // 1. Sondeo de variantes de slug por empresa contra endpoints ATS publicos
  for (const emp of empresas) {
    if (!hasBudget()) break
    if (emp.dominio && excludedDomains.has(emp.dominio.toLowerCase())) {
      descartadosConMotivo.push({ target: emp.nombre, motivo: "opt-out" })
      continue
    }

    const variants = buildSlugVariants(emp.nombre)
    for (const slug of variants) {
      if (!hasBudget()) break
      for (const cand of slugCandidateEndpoints(slug)) {
        if (!hasBudget()) break
        const normEndpoint = cand.endpoint.toLowerCase().replace(/\/+$/, "")
        const candId = `${cand.ats}-${slug}`
        if (knownEndpoints.has(normEndpoint) || knownIds.has(candId) || rejectedIds.has(candId)) {
          continue
        }
        const negKey = `${cand.ats}:${slug}`
        if (isNegCached(negKey)) continue

        const robots = await checkRobotsPolicy(cand.endpoint)
        if (!robots.allowed) {
          negCache.entries[negKey] = nowIso
          descartadosConMotivo.push({ target: cand.endpoint, motivo: "robots_disallow" })
          continue
        }

        requests++
        const res = await fetchFromSourceAdapter({
          id: candId,
          nombre: emp.nombre,
          ats: cand.ats,
          endpoint: cand.endpoint,
          dominioEmpresa: emp.dominio,
          consultora: false,
          estado: "activa",
        })

        if (res.status !== "ok" || res.jobs.length === 0) {
          negCache.entries[negKey] = nowIso
          continue
        }

        hits++
        const chileJobs = res.jobs.filter((j) =>
          normalizeChileLocation({
            locationText: j.locationText,
            countryCode: j.countryCode,
            isRemote: j.isRemote,
          }).isChile,
        )

        if (chileJobs.length === 0) {
          negCache.entries[negKey] = nowIso
          descartadosConMotivo.push({ target: cand.endpoint, motivo: "sin_avisos_chile" })
          continue
        }

        const shouldAutoActivate =
          autoActivate && AUTO_ACTIVATE_ATS.has(cand.ats) && chileJobs.length >= 3 && Boolean(emp.dominio)

        knownEndpoints.add(normEndpoint)
        knownIds.add(candId)
        propuestas.push({
          id: candId,
          empresa: emp.nombre,
          ats: cand.ats,
          slug,
          endpoint: cand.endpoint,
          dominioEmpresa: emp.dominio,
          avisosTotal: res.jobs.length,
          avisosChile: chileJobs.length,
          muestra: chileJobs.slice(0, 3).map((j) => ({
            title: j.title,
            location: j.locationText || "Chile",
          })),
          robots: "permite",
          descubiertoEn: todayIso,
          estado: shouldAutoActivate ? "activa" : "propuesta",
          origenDescubrimiento: "slug-empresa",
        })
        break
      }
    }
  }

  // 2. Sondeo de dominios chilenos ("Trabaja con nosotros") si aun queda presupuesto
  for (const emp of empresas) {
    if (!hasBudget()) break
    if (!emp.dominio || excludedDomains.has(emp.dominio.toLowerCase())) continue
    const negKey = `domain:${emp.dominio}`
    if (isNegCached(negKey)) continue

    const domRes = await discoverDomainSource(emp.dominio)
    requests += domRes.evidence.probed.filter((p) => p.robotsAllowed).length
    if (!domRes.candidate) {
      negCache.entries[negKey] = nowIso
      continue
    }
    const normEndpoint = domRes.candidate.endpoint.toLowerCase().replace(/\/+$/, "")
    if (knownEndpoints.has(normEndpoint) || knownIds.has(domRes.candidate.id) || rejectedIds.has(domRes.candidate.id)) {
      continue
    }
    hits++
    knownEndpoints.add(normEndpoint)
    knownIds.add(domRes.candidate.id)
    propuestas.push({
      id: domRes.candidate.id,
      empresa: emp.nombre,
      ats: domRes.candidate.ats,
      slug: emp.slug,
      endpoint: domRes.candidate.endpoint,
      dominioEmpresa: emp.dominio,
      avisosTotal: domRes.evidence.jsonLdCount,
      avisosChile: domRes.evidence.jsonLdCount,
      muestra: [],
      robots: "permite",
      descubiertoEn: todayIso,
      estado: "propuesta",
      origenDescubrimiento: "pagina-empleos-dominio",
    })
  }

  // 3. Sondeo de directorios publicos CC0 (kalebconfer-sys/job-board-directory) si queda presupuesto
  const CC0_URLS = [
    "https://kalebconfer-sys.github.io/job-board-directory/boards.csv",
    "https://raw.githubusercontent.com/kalebconfer-sys/job-board-directory/main/boards.csv",
  ]
  const CC0_SUPPORTED = new Set(["greenhouse", "lever", "ashby", "workable", "recruitee", "personio"])
  if (hasBudget()) {
    for (const dirUrl of CC0_URLS) {
      if (!hasBudget()) break
      try {
        const res = await fetch(dirUrl, {
          headers: { "User-Agent": getBotUserAgent(), Accept: "text/csv,text/plain" },
          signal: AbortSignal.timeout(10_000),
        })
        if (!res.ok) continue
        const csvText = await res.text()
        const rows = parseCsv(csvText, { columns: true, skip_empty_lines: true, trim: true }) as Array<
          Record<string, string>
        >
        for (const row of rows) {
          if (!hasBudget()) break
          const ats = String(row.ats ?? row.provider ?? row.platform ?? "").toLowerCase().trim()
          const slug = String(row.slug ?? row.board ?? row.token ?? "").trim()
          const companyName = String(row.company ?? row.name ?? slug).trim()
          if (!CC0_SUPPORTED.has(ats) || !slug) continue

          const candId = `${ats}-${slug.toLowerCase()}`
          const negKey = `${ats}:${slug.toLowerCase()}`
          if (knownIds.has(candId) || rejectedIds.has(candId) || isNegCached(negKey)) continue

          const epObj = slugCandidateEndpoints(slug.toLowerCase()).find((c) => c.ats === ats)
          if (!epObj) continue
          const normEndpoint = epObj.endpoint.toLowerCase().replace(/\/+$/, "")
          if (knownEndpoints.has(normEndpoint)) continue

          const robots = await checkRobotsPolicy(epObj.endpoint)
          if (!robots.allowed) {
            negCache.entries[negKey] = nowIso
            continue
          }

          requests++
          const boardRes = await fetchFromSourceAdapter({
            id: candId,
            nombre: companyName,
            ats,
            endpoint: epObj.endpoint,
            dominioEmpresa: "",
            consultora: false,
            estado: "activa",
          })
          if (boardRes.status !== "ok" || boardRes.jobs.length === 0) {
            negCache.entries[negKey] = nowIso
            continue
          }
          const chileJobs = boardRes.jobs.filter((j) =>
            normalizeChileLocation({
              locationText: j.locationText,
              countryCode: j.countryCode,
              isRemote: j.isRemote,
            }).isChile,
          )
          if (chileJobs.length === 0) {
            negCache.entries[negKey] = nowIso
            continue
          }
          hits++
          knownEndpoints.add(normEndpoint)
          knownIds.add(candId)
          propuestas.push({
            id: candId,
            empresa: companyName,
            ats,
            slug,
            endpoint: epObj.endpoint,
            dominioEmpresa: "",
            avisosTotal: boardRes.jobs.length,
            avisosChile: chileJobs.length,
            muestra: chileJobs.slice(0, 3).map((j) => ({
              title: j.title,
              location: j.locationText || "Chile",
            })),
            robots: "permite",
            descubiertoEn: todayIso,
            estado: "propuesta",
            origenDescubrimiento: "directorio-cc0",
          })
        }
        break
      } catch {
        // Intentar siguiente espejo del directorio CC0
      }
    }
  }

  saveNegativeCache(negCache)

  const report = {
    fecha: todayIso,
    generatedAt: nowIso,
    maxMinutes,
    maxRequests,
    autoActivate,
    requests,
    hits,
    nuevos: propuestas.length,
    descartadosCount: descartadosConMotivo.length,
    descartadosConMotivo: descartadosConMotivo.slice(0, 200),
    propuestas,
  }

  const datedPath = resolve(process.cwd(), `data/generated/descubrimiento-${todayIso}.json`)
  const latestPath = resolve(process.cwd(), "data/generated/descubrimiento-latest.json")
  const dir = dirname(datedPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(datedPath, JSON.stringify(report, null, 2) + "\n", "utf8")
  writeFileSync(latestPath, JSON.stringify(report, null, 2) + "\n", "utf8")

  return report
}

const isCliEntry = process.argv[1]?.replace(/\\/g, "/").endsWith("workers/ingesta/discover.ts")
if (isCliEntry) {
  const argv = process.argv.slice(2)
  const domain = parseArgValue(argv, "--dominio")
  if (domain) {
    discoverDomainSource(domain)
      .then((result) => {
        console.log(JSON.stringify(result, null, 2))
        process.exit(0)
      })
      .catch((err) => {
        console.error("[fuentes:descubrir] Error:", err)
        process.exit(1)
      })
  } else {
    const maxMinArg = parseArgValue(argv, "--max-minutes")
    const maxReqArg = parseArgValue(argv, "--max-requests")
    runBatchDiscovery({
      maxMinutes: maxMinArg ? Number(maxMinArg) : undefined,
      maxRequests: maxReqArg ? Number(maxReqArg) : undefined,
    })
      .then((report) => {
        console.log(
          JSON.stringify(
            {
              fecha: report.fecha,
              requests: report.requests,
              hits: report.hits,
              nuevos: report.nuevos,
              descartadosCount: report.descartadosCount,
            },
            null,
            2,
          ),
        )
        process.exit(0)
      })
      .catch((err) => {
        console.error("[fuentes:descubrir] Error:", err)
        process.exit(1)
      })
  }
}

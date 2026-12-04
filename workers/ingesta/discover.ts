import { checkRobotsPolicy, getBotUserAgent, withHostPoliteness } from "./robots"
import type { SeedSource } from "./types"

const PROBE_PATHS = ["/trabaja-con-nosotros", "/empleos", "/careers"]

interface AtsMatch {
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
    ats: "buk",
    re: /https?:\/\/([a-z0-9-]+)\.buk\.cl/i,
    buildEndpoint: (m) => `https://${m[1]}.buk.cl/trabaja-con-nosotros`,
  },
]

function detectAtsInHtml(html: string): AtsMatch | null {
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

function parseDomainArg(argv: string[]): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--dominio" && argv[i + 1]) return argv[i + 1]
    if (arg.startsWith("--dominio=")) return arg.slice("--dominio=".length)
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
    const requiresAuth = bestAts.ats === "buk"
    candidate = {
      id: `${bestAts.ats.slice(0, 3)}-${slugBase}`,
      nombre: slugBase.toUpperCase(),
      tipo: bestAts.ats === "buk" ? "autorizada" : "ats-publico",
      ats: bestAts.ats,
      endpoint: bestAts.endpoint,
      dominioEmpresa: cleanDomain,
      consultora: false,
      estado: "pendiente",
      motivoEstado: requiresAuth
        ? "Buk detectado; requiere autorización explícita del empleador"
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

const isCliEntry = process.argv[1]?.replace(/\\/g, "/").endsWith("workers/ingesta/discover.ts")
if (isCliEntry) {
  const domain = parseDomainArg(process.argv.slice(2))
  if (!domain) {
    console.error("Uso: npm run fuentes:descubrir -- --dominio empresa.cl")
    process.exit(1)
  }
  discoverDomainSource(domain)
    .then((result) => {
      console.log(JSON.stringify(result, null, 2))
      process.exit(0)
    })
    .catch((err) => {
      console.error("[fuentes:descubrir] Error:", err)
      process.exit(1)
    })
}

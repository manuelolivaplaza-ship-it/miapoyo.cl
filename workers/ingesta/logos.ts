import crypto from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import type { SupabaseClient } from "@supabase/supabase-js"
import empresasChileJson from "../../data/config/empresas-chile.json"
import { isOwnLogoUrl } from "../../lib/jobs/company-logo"
import { slugifyCompany } from "../../lib/jobs/catalog-normalize"
import { isProhibitedDomain } from "../../lib/jobs/connectors"
import { normalizeLogoBuffer, type DetectedImageFormat } from "../../lib/jobs/logo-processor"
import { assertSafePublicHttpsUrl } from "../../lib/security/ssrf"
import { checkRobotsPolicy, getBotUserAgent, withHostPoliteness } from "./robots"
import type { CompanyLogoSource, SeedSource, SnapshotCompanyLogo } from "./types"

const CACHE_FILE = resolve(process.cwd(), "data/generated/company-logos-cache.json")
const LOGO_OPTOUTS_FILE = resolve(process.cwd(), "data/config/logo-optouts.json")
const PUBLIC_LOGOS_DIR = resolve(process.cwd(), "public/company-logos")
const LOGO_TTL_MS = 30 * 86_400_000
const MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024

export interface CompanyLogoInput {
  companySlug: string
  companyName: string
  sourceId: string
  ats: string
  sourceEndpoint?: string
  sourceDomain?: string
  applyUrl?: string
  apiLogoUrl?: string
  companyWebsite?: string
  isConsultora?: boolean
}

interface LogoCacheEntry {
  companySlug: string
  companyName: string
  status: "ok" | "none" | "excluded"
  source?: CompanyLogoSource
  sourceUrl?: string
  sourceHash?: string
  domain?: string
  url96?: string
  url192?: string
  bytes96?: number
  bytes192?: number
  fetchedAt: string
  reason?: string
}

interface LogoCacheFile {
  version: 1
  entries: Record<string, LogoCacheEntry>
}

export interface LogoSyncStats {
  totalCompanies: number
  withLogo: number
  bySource: Record<CompanyLogoSource | "monogram", number>
  excludedCount: number
  reusedFromCache: number
  downloaded: number
  failed: number
}

const ATS_PLATFORM_HOSTS = [
  "lever.co",
  "jobs.lever.co",
  "workable.com",
  "apply.workable.com",
  "greenhouse.io",
  "boards.greenhouse.io",
  "job-boards.greenhouse.io",
  "job-boards.eu.greenhouse.io",
  "ashbyhq.com",
  "jobs.ashbyhq.com",
  "teamtailor.com",
  "personio.de",
  "personio.com",
  "bamboohr.com",
  "recruitee.com",
  "breezy.hr",
  "zohorecruit.com",
  "getonbrd.com",
  "getonboard.com",
  "jobicy.com",
  "himalayas.app",
  "remoteok.com",
  "empleospublicos.cl",
  "serviciocivil.cl",
  "successfactors.com",
  "smartrecruiters.com",
  "jobs.smartrecruiters.com",
  "myworkdayjobs.com",
  "taleo.net",
  "icims.com",
  "buk.cl",
]

const PLATFORM_LOGO_BLACKLIST_RE =
  /(?:lever\.co\/(?:favicon|img\/lever)|workable\.com\/(?:favicon|assets\/logo)|greenhouse\.io\/(?:favicon|assets\/logo)|ashbyhq\.com\/favicon|teamtailor\.com\/(?:favicon|assets)|personio\.(?:de|com)\/favicon|bamboohr\.com\/favicon|recruitee\.com\/favicon|smartrecruiters\.com\/|remoteok\.com\/|default-avatar|placeholder-logo)/i

const PHOTO_OR_BANNER_URL_RE =
  /(?:we-?re-?hiring|hiring-banner|career-?banner|social-?share|og-?banner|hero-?image|team-?photo|office-?photo|cover-?photo|job[-_]?ad|annual[-_]?report|thumbnail_\d+x\d+_ar)/i

function isAtsHost(host: string): boolean {
  const clean = host.toLowerCase().replace(/^www\./, "")
  return ATS_PLATFORM_HOSTS.some((h) => clean === h || clean.endsWith(`.${h}`))
}

function normalizeDomainHost(raw: string | undefined): string {
  if (!raw) return ""
  let val = raw.trim().toLowerCase()
  if (!val) return ""
  if (val.includes("://")) {
    try {
      val = new URL(val).hostname.toLowerCase()
    } catch {
      return ""
    }
  } else {
    val = val.split("/")[0]?.split(":")[0] ?? ""
  }
  val = val.replace(/^www\./, "").replace(/\.$/, "")
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(val)) return ""
  if (isProhibitedDomain(val)) return ""
  return val
}

function isDomainExcludedSet(domainOrUrl: string | undefined, excluded: Set<string>): boolean {
  if (!domainOrUrl || excluded.size === 0) return false
  const host = normalizeDomainHost(domainOrUrl)
  if (!host) return false
  for (const d of excluded) {
    if (host === d || host.endsWith(`.${d}`)) return true
  }
  return false
}

function loadLocalLogoOptouts(): Set<string> {
  const out = new Set<string>()
  if (!existsSync(LOGO_OPTOUTS_FILE)) return out
  try {
    const parsed = JSON.parse(readFileSync(LOGO_OPTOUTS_FILE, "utf8")) as unknown
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        const val = typeof item === "string" ? item : (item as { domain?: string })?.domain
        const host = normalizeDomainHost(val)
        if (host) out.add(host)
      }
    }
  } catch {
    // ignorar archivo inválido
  }
  return out
}

function loadChileDomainIndex(): { bySlug: Map<string, string>; byName: Map<string, string> } {
  const bySlug = new Map<string, string>()
  const byName = new Map<string, string>()
  const list = Array.isArray(empresasChileJson)
    ? (empresasChileJson as Array<{ nombre?: string; slug?: string; dominio?: string; urlSitio?: string }>)
    : []
  for (const row of list) {
    const domain = normalizeDomainHost(row.dominio || row.urlSitio)
    if (!domain || isAtsHost(domain)) continue
    if (row.slug) bySlug.set(row.slug.toLowerCase(), domain)
    if (row.nombre) {
      const s = slugifyCompany(row.nombre)
      if (s) byName.set(s, domain)
    }
  }
  return { bySlug, byName }
}

function deriveDomainFromCorporateSubdomain(host: string): string {
  const clean = normalizeDomainHost(host)
  if (!clean || isAtsHost(clean) || isProhibitedDomain(clean)) return ""
  // ej: empleos.duoc.cl -> duoc.cl, careers.datadoghq.com -> datadoghq.com, carrera.sonda.com -> sonda.com
  const stripped = clean.replace(/^(?:empleos|carrera|carreras|careers|jobs|trabajo|trabaja|talento|postula|reclutamiento)\./i, "")
  return normalizeDomainHost(stripped) || clean
}

function loadLogoCache(): LogoCacheFile {
  if (!existsSync(CACHE_FILE)) return { version: 1, entries: {} }
  try {
    const parsed = JSON.parse(readFileSync(CACHE_FILE, "utf8")) as LogoCacheFile
    if (parsed && typeof parsed === "object" && parsed.entries) {
      return parsed
    }
  } catch {
    // ignorar cache corrupto
  }
  return { version: 1, entries: {} }
}

function saveLogoCache(cache: LogoCacheFile): void {
  const dir = resolve(CACHE_FILE, "..")
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2) + "\n", "utf8")
}

const IMAGE_CDN_HOST_RE =
  /(?:^|\.)(?:s3(?:\.[a-z0-9-]+)?\.amazonaws\.com|cloudfront\.net|storage\.googleapis\.com|teamtailor-cdn\.com|cdn\.greenhouse\.io|ashbyhq\.com|cdn\.personio\.de|bamboohr\.com)$/i

async function politeFetchBuffer(
  rawUrl: string,
  opts: { accept: string; maxBytes?: number; timeoutMs?: number; skipRobots?: boolean } = { accept: "*/*" },
): Promise<{ ok: boolean; buf?: Buffer; contentType?: string; finalUrl?: string; reason?: string }> {
  const maxBytes = opts.maxBytes ?? MAX_DOWNLOAD_BYTES
  let currentUrl = rawUrl.trim()

  for (let hop = 0; hop < 3; hop++) {
    let safeUrl: URL
    try {
      safeUrl = await assertSafePublicHttpsUrl(currentUrl)
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : "URL no segura" }
    }
    if (isProhibitedDomain(safeUrl.hostname)) {
      return { ok: false, reason: "Dominio de portal prohibido" }
    }

    if (!opts.skipRobots) {
      const robots = await checkRobotsPolicy(safeUrl.toString())
      if (!robots.allowed) {
        return { ok: false, reason: robots.reason ?? "Bloqueado por robots.txt" }
      }
    }

    try {
      const res = await withHostPoliteness(
        safeUrl.toString(),
        () =>
          fetch(safeUrl.toString(), {
            method: "GET",
            headers: {
              "User-Agent": getBotUserAgent(),
              Accept: opts.accept,
            },
            redirect: "manual",
            signal: AbortSignal.timeout(opts.timeoutMs ?? 12_000),
          }),
        { logDelay: false },
      )

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location")
        if (!loc) return { ok: false, reason: "Redirección sin Location" }
        currentUrl = new URL(loc, safeUrl).toString()
        continue
      }

      if (!res.ok) {
        return { ok: false, reason: `HTTP ${res.status}` }
      }

      const contentLen = Number(res.headers.get("content-length") ?? "0")
      if (Number.isFinite(contentLen) && contentLen > maxBytes) {
        await res.body?.cancel().catch(() => {})
        return { ok: false, reason: "Excede 2 MB" }
      }

      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.byteLength === 0) return { ok: false, reason: "Respuesta vacía" }
      if (buf.byteLength > maxBytes) return { ok: false, reason: "Excede 2 MB" }

      return {
        ok: true,
        buf,
        contentType: res.headers.get("content-type") ?? "",
        finalUrl: safeUrl.toString(),
      }
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : "Error de red" }
    }
  }
  return { ok: false, reason: "Demasiadas redirecciones" }
}

async function politeFetchHtmlOrJson(url: string, accept: string): Promise<string | null> {
  const res = await politeFetchBuffer(url, { accept, maxBytes: 4 * 1024 * 1024, timeoutMs: 12_000 })
  if (!res.ok || !res.buf) return null
  return res.buf.toString("utf8")
}

function resolveAttrUrl(raw: string | undefined, baseUrl: string): string | null {
  if (!raw) return null
  const clean = raw.trim().replace(/&amp;/g, "&")
  if (!clean || clean.startsWith("data:") || clean.startsWith("javascript:")) return null
  try {
    const abs = new URL(clean, baseUrl)
    if (abs.protocol !== "https:") return null
    if (isProhibitedDomain(abs.hostname)) return null
    if (PLATFORM_LOGO_BLACKLIST_RE.test(abs.toString())) return null
    return abs.toString()
  } catch {
    return null
  }
}

function parseAttr(tag: string, name: string): string | undefined {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")
  const m = re.exec(tag)
  return (m?.[1] ?? m?.[2] ?? m?.[3])?.trim()
}

function extractHeaderLogoImgs(html: string, baseUrl: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const push = (url: string | null) => {
    if (url && !seen.has(url)) {
      seen.add(url)
      out.push(url)
    }
  }

  // 1) <img> dentro de <header> o <nav>
  const headerRe = /<(header|nav)\b[^>]*>([\s\S]*?)<\/\1>/gi
  let hm: RegExpExecArray | null
  while ((hm = headerRe.exec(html)) !== null) {
    const imgRe = /<img\b[^>]*>/gi
    let im: RegExpExecArray | null
    while ((im = imgRe.exec(hm[2])) !== null) {
      const src = parseAttr(im[0], "src") || parseAttr(im[0], "data-src")
      const cls = `${parseAttr(im[0], "class") ?? ""} ${parseAttr(im[0], "alt") ?? ""}`
      if (/avatar|profile|flag|chevron|arrow|search|menu|burger/i.test(cls)) continue
      push(resolveAttrUrl(src, baseUrl))
    }
  }

  // 2) <img> con clase/id/alt explícito de logo en el documento
  const anyImgRe = /<img\b[^>]*>/gi
  let im: RegExpExecArray | null
  while ((im = anyImgRe.exec(html)) !== null) {
    const tag = im[0]
    const meta = `${parseAttr(tag, "class") ?? ""} ${parseAttr(tag, "id") ?? ""} ${parseAttr(tag, "alt") ?? ""}`
    if (!/(?:logo|brand|logotype|company-logo)/i.test(meta)) continue
    if (/avatar|flag|badge|partner|client|footer|powered/i.test(meta)) continue
    const src = parseAttr(tag, "src") || parseAttr(tag, "data-src")
    push(resolveAttrUrl(src, baseUrl))
  }

  return out
}

function extractIconsAndOg(html: string, baseUrl: string): {
  appleIcons: string[]
  highResIcons: string[]
  ogImages: string[]
} {
  const appleIcons: string[] = []
  const highResIcons: string[] = []
  const ogImages: string[] = []

  const linkRe = /<link\b[^>]*>/gi
  let lm: RegExpExecArray | null
  while ((lm = linkRe.exec(html)) !== null) {
    const tag = lm[0]
    const rel = (parseAttr(tag, "rel") ?? "").toLowerCase()
    const href = resolveAttrUrl(parseAttr(tag, "href"), baseUrl)
    if (!href) continue

    if (rel.includes("apple-touch-icon")) {
      appleIcons.push(href)
    } else if (rel.includes("icon")) {
      const sizes = parseAttr(tag, "sizes") ?? ""
      const maxDim = Math.max(
        0,
        ...sizes
          .split(/\s+/)
          .map((s) => Number(s.split("x")[0]))
          .filter(Number.isFinite),
      )
      if (maxDim >= 64 || /\.svg(?:\?|$)/i.test(href) || /icon[-_]?(?:96|128|144|152|180|192|256|512)/i.test(href)) {
        highResIcons.push(href)
      }
    }
  }

  const metaRe = /<meta\b[^>]*>/gi
  let mm: RegExpExecArray | null
  while ((mm = metaRe.exec(html)) !== null) {
    const tag = mm[0]
    const prop = (parseAttr(tag, "property") ?? parseAttr(tag, "name") ?? "").toLowerCase()
    if (prop === "og:image" || prop === "og:image:url" || prop === "twitter:image") {
      const content = resolveAttrUrl(parseAttr(tag, "content"), baseUrl)
      if (content && !PHOTO_OR_BANNER_URL_RE.test(content)) {
        ogImages.push(content)
      }
    }
  }

  return { appleIcons, highResIcons, ogImages }
}

interface CandidateUrl {
  url: string
  minSize: number
  checkPhotoBanner: boolean
  allowedFormats: DetectedImageFormat[]
}

async function extractAtsCareerCandidates(input: CompanyLogoInput): Promise<{
  candidates: CandidateUrl[]
  discoveredDomain?: string
}> {
  const ats = input.ats.toLowerCase()
  const candidates: CandidateUrl[] = []
  let discoveredDomain: string | undefined

  const addCand = (
    url: string | null | undefined,
    minSize = 32,
    checkPhotoBanner = false,
    allowedFormats: DetectedImageFormat[] = ["png", "jpeg", "webp", "svg"],
  ) => {
    if (!url) return
    if (PLATFORM_LOGO_BLACKLIST_RE.test(url)) return
    candidates.push({ url, minSize, checkPhotoBanner, allowedFormats })
  }

  if (ats === "workable") {
    const slugMatch = /workable\.com\/(?:api\/v\d+\/(?:widget\/)?accounts\/)?([^/?#]+)/i.exec(input.sourceEndpoint ?? "")
    const slug = slugMatch?.[1] && slugMatch[1] !== "api" ? slugMatch[1] : input.sourceId.replace(/^workable-/, "")
    if (slug) {
      const apiRaw = await politeFetchHtmlOrJson(
        `https://apply.workable.com/api/v1/accounts/${encodeURIComponent(slug)}`,
        "application/json",
      )
      if (apiRaw) {
        try {
          const data = JSON.parse(apiRaw) as { logo?: string; url?: string; website?: string }
          if (typeof data.logo === "string") {
            addCand(resolveAttrUrl(data.logo, "https://apply.workable.com"), 32, false)
          }
          const web = normalizeDomainHost(data.website || data.url)
          if (web && !isAtsHost(web)) discoveredDomain = web
        } catch {
          // ignorar JSON inválido
        }
      }
      if (candidates.length === 0) {
        const html = await politeFetchHtmlOrJson(`https://apply.workable.com/${encodeURIComponent(slug)}/`, "text/html")
        if (html) {
          for (const img of extractHeaderLogoImgs(html, `https://apply.workable.com/${slug}/`)) {
            addCand(img, 32, false)
          }
        }
      }
    }
    return { candidates, discoveredDomain }
  }

  if (ats === "lever") {
    const slugMatch = /lever\.co\/v0\/postings\/([^/?#]+)/i.exec(input.sourceEndpoint ?? "")
    const slug = slugMatch?.[1] || input.sourceId.replace(/^lever-/, "")
    if (slug) {
      const pageUrl = `https://jobs.lever.co/${encodeURIComponent(slug)}`
      const html = await politeFetchHtmlOrJson(pageUrl, "text/html")
      if (html) {
        // En Lever SOLO se acepta el logo del header de la empresa, nunca el favicon ni og:image de Lever
        const headerLogoRe = /<a[^>]*class=["'][^"']*main-header-logo[^"']*["'][^>]*>[\s\S]*?<img\b[^>]*>/gi
        let m: RegExpExecArray | null
        while ((m = headerLogoRe.exec(html)) !== null) {
          const src = parseAttr(m[0], "src")
          addCand(resolveAttrUrl(src, pageUrl), 32, false)
        }
        const clientLogoRe = /https:\/\/lever-client-logos\.s3[^"'\s)]+/gi
        while ((m = clientLogoRe.exec(html)) !== null) {
          addCand(resolveAttrUrl(m[0], pageUrl), 32, true)
        }
      }
    }
    return { candidates, discoveredDomain }
  }

  if (ats === "ashby") {
    const slugMatch = /posting-api\/job-board\/([^/?#]+)/i.exec(input.sourceEndpoint ?? "")
    const slug = slugMatch?.[1] || input.sourceId.replace(/^ashby-/, "")
    if (slug) {
      const pageUrl = `https://jobs.ashbyhq.com/${encodeURIComponent(slug)}`
      const html = await politeFetchHtmlOrJson(pageUrl, "text/html")
      if (html) {
        const appDataMatch = /window\.__appData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/i.exec(html)
        if (appDataMatch?.[1]) {
          try {
            const appData = JSON.parse(appDataMatch[1]) as {
              organization?: {
                publicWebsite?: string
                theme?: { logoSquareImageUrl?: string; logoWordmarkImageUrl?: string }
              }
            }
            const theme = appData.organization?.theme
            if (theme?.logoSquareImageUrl) addCand(resolveAttrUrl(theme.logoSquareImageUrl, pageUrl), 32, false)
            if (theme?.logoWordmarkImageUrl) addCand(resolveAttrUrl(theme.logoWordmarkImageUrl, pageUrl), 32, false)
            const web = normalizeDomainHost(appData.organization?.publicWebsite)
            if (web && !isAtsHost(web)) discoveredDomain = web
          } catch {
            // ignorar
          }
        }
      }
    }
    return { candidates, discoveredDomain }
  }

  if (ats === "greenhouse") {
    const slugMatch = /boards(?:-api)?\.greenhouse\.io\/v1\/boards\/([^/?#]+)/i.exec(input.sourceEndpoint ?? "")
    const slug = slugMatch?.[1] || input.sourceId.replace(/^greenhouse-/, "")
    if (slug) {
      const useEu = Boolean(input.applyUrl && /job-boards\.eu\.greenhouse\.io/i.test(input.applyUrl))
      const pageUrl = `https://${useEu ? "job-boards.eu.greenhouse.io" : "job-boards.greenhouse.io"}/${encodeURIComponent(slug)}`
      const html = await politeFetchHtmlOrJson(pageUrl, "text/html")
      if (html) {
        for (const img of extractHeaderLogoImgs(html, pageUrl)) {
          addCand(img, 32, false)
        }
        const ghCdnRe = /https:\/\/[^"'\s)]*greenhouse\.io\/external_greenhouse_job_boards\/logos\/[^"'\s)]+/gi
        let m: RegExpExecArray | null
        while ((m = ghCdnRe.exec(html)) !== null) {
          addCand(resolveAttrUrl(m[0], pageUrl), 32, true)
        }
      }
    }
    return { candidates, discoveredDomain }
  }

  if (ats === "teamtailor") {
    const baseOrigin = input.sourceEndpoint ? new URL(input.sourceEndpoint).origin : ""
    if (baseOrigin) {
      const html = await politeFetchHtmlOrJson(baseOrigin, "text/html")
      if (html) {
        for (const img of extractHeaderLogoImgs(html, baseOrigin)) {
          addCand(img, 32, false)
        }
        const ttLogoRe = /https:\/\/[^"'\s)]*teamtailor-cdn\.com\/images\/[^"'\s)]*logotype[^"'\s)]*/gi
        let m: RegExpExecArray | null
        while ((m = ttLogoRe.exec(html)) !== null) {
          addCand(resolveAttrUrl(m[0], baseOrigin), 32, false)
        }
        const { appleIcons, highResIcons } = extractIconsAndOg(html, baseOrigin)
        for (const u of [...appleIcons, ...highResIcons]) {
          addCand(u, 64, false, ["png", "jpeg", "webp", "svg", "ico"])
        }
      }
    }
    return { candidates, discoveredDomain }
  }

  if (ats === "sap-csb" || ats === "personio" || ats === "bamboohr" || ats === "recruitee" || ats === "breezy") {
    const baseOrigin = input.sourceEndpoint ? new URL(input.sourceEndpoint).origin : ""
    if (baseOrigin) {
      const html = await politeFetchHtmlOrJson(baseOrigin, "text/html")
      if (html) {
        for (const img of extractHeaderLogoImgs(html, baseOrigin)) {
          addCand(img, 32, false)
        }
        const { appleIcons, highResIcons } = extractIconsAndOg(html, baseOrigin)
        for (const u of [...appleIcons, ...highResIcons]) {
          addCand(u, 64, false, ["png", "jpeg", "webp", "svg", "ico"])
        }
      }
    }
  }

  return { candidates, discoveredDomain }
}

async function extractOfficialSiteCandidates(domain: string): Promise<CandidateUrl[]> {
  const candidates: CandidateUrl[] = []
  const urlsToTry = [`https://${domain}/`, `https://www.${domain}/`]
  for (const pageUrl of urlsToTry) {
    const html = await politeFetchHtmlOrJson(pageUrl, "text/html,application/xhtml+xml")
    if (!html) continue

    const { appleIcons, highResIcons, ogImages } = extractIconsAndOg(html, pageUrl)
    for (const u of appleIcons) {
      candidates.push({ url: u, minSize: 64, checkPhotoBanner: false, allowedFormats: ["png", "jpeg", "webp", "svg"] })
    }
    for (const u of highResIcons) {
      candidates.push({
        url: u,
        minSize: 64,
        checkPhotoBanner: false,
        allowedFormats: ["png", "jpeg", "webp", "svg", "ico"],
      })
    }
    for (const u of extractHeaderLogoImgs(html, pageUrl)) {
      candidates.push({ url: u, minSize: 32, checkPhotoBanner: false, allowedFormats: ["png", "jpeg", "webp", "svg"] })
    }
    for (const u of ogImages) {
      candidates.push({ url: u, minSize: 64, checkPhotoBanner: true, allowedFormats: ["png", "jpeg", "webp"] })
    }
    if (candidates.length > 0) break
  }

  // Fallback estándar: /apple-touch-icon.png directo en el dominio oficial
  if (candidates.length === 0) {
    candidates.push({
      url: `https://${domain}/apple-touch-icon.png`,
      minSize: 64,
      checkPhotoBanner: false,
      allowedFormats: ["png", "jpeg", "webp"],
    })
  }

  return candidates
}

async function uploadWebpToSupabaseStorage(
  supabase: SupabaseClient,
  slug: string,
  webp96: Buffer,
  webp192: Buffer,
): Promise<{ url96: string; url192: string } | null> {
  try {
    const path96 = `${slug}-96.webp`
    const path192 = `${slug}-192.webp`
    const [r96, r192] = await Promise.all([
      supabase.storage.from("company-logos").upload(path96, webp96, {
        contentType: "image/webp",
        cacheControl: "2592000",
        upsert: true,
      }),
      supabase.storage.from("company-logos").upload(path192, webp192, {
        contentType: "image/webp",
        cacheControl: "2592000",
        upsert: true,
      }),
    ])
    if (r96.error || r192.error) return null
    const pub96 = supabase.storage.from("company-logos").getPublicUrl(path96).data.publicUrl
    const pub192 = supabase.storage.from("company-logos").getPublicUrl(path192).data.publicUrl
    if (!isOwnLogoUrl(pub96) || !isOwnLogoUrl(pub192)) return null
    return { url96: pub96, url192: pub192 }
  } catch {
    return null
  }
}

function saveWebpToLocalPublic(slug: string, webp96: Buffer, webp192: Buffer): { url96: string; url192: string } {
  if (!existsSync(PUBLIC_LOGOS_DIR)) mkdirSync(PUBLIC_LOGOS_DIR, { recursive: true })
  writeFileSync(resolve(PUBLIC_LOGOS_DIR, `${slug}-96.webp`), webp96)
  writeFileSync(resolve(PUBLIC_LOGOS_DIR, `${slug}-192.webp`), webp192)
  return {
    url96: `/company-logos/${slug}-96.webp`,
    url192: `/company-logos/${slug}-192.webp`,
  }
}

function localFilesExistForSlug(slug: string): { url96: string; url192: string } | null {
  const f96 = resolve(PUBLIC_LOGOS_DIR, `${slug}-96.webp`)
  const f192 = resolve(PUBLIC_LOGOS_DIR, `${slug}-192.webp`)
  if (existsSync(f96) && existsSync(f192)) {
    return { url96: `/company-logos/${slug}-96.webp`, url192: `/company-logos/${slug}-192.webp` }
  }
  return null
}

async function fetchPanelOverrides(supabase: SupabaseClient | null): Promise<{
  panelLogosBySlug: Map<string, SnapshotCompanyLogo & { domain?: string }>
  excludedSlugs: Set<string>
  excludedDomains: Set<string>
  employerDomainBySlug: Map<string, string>
}> {
  const panelLogosBySlug = new Map<string, SnapshotCompanyLogo & { domain?: string }>()
  const excludedSlugs = new Set<string>()
  const excludedDomains = loadLocalLogoOptouts()
  const employerDomainBySlug = new Map<string, string>()

  if (!supabase) {
    return { panelLogosBySlug, excludedSlugs, excludedDomains, employerDomainBySlug }
  }

  try {
    const { data: employers } = await supabase
      .from("miapoyo_employers")
      .select("slug, status, website, primary_domain, logo_url, logo_url_192, logo_updated_at")
      .limit(1000)

    for (const emp of (employers ?? []) as Array<{
      slug?: string
      status?: string
      website?: string | null
      primary_domain?: string | null
      logo_url?: string | null
      logo_url_192?: string | null
      logo_updated_at?: string | null
    }>) {
      if (!emp.slug) continue
      const dom = normalizeDomainHost(emp.website || emp.primary_domain || "")
      if (dom) employerDomainBySlug.set(emp.slug, dom)
      if (
        (emp.status === "verified" || emp.status === "trusted") &&
        isOwnLogoUrl(emp.logo_url)
      ) {
        panelLogosBySlug.set(emp.slug, {
          url96: emp.logo_url,
          url192: isOwnLogoUrl(emp.logo_url_192) ? emp.logo_url_192 : emp.logo_url,
          source: "panel",
          updatedAt: emp.logo_updated_at ?? undefined,
          domain: dom || undefined,
        })
      }
    }
  } catch {
    // la migración de logo_url puede no estar aplicada aún
  }

  try {
    const { data: logoRows } = await supabase
      .from("miapoyo_company_logos")
      .select("company_slug, logo_url_96, logo_url_192, source, domain, excluded, updated_at")
      .limit(2000)

    for (const row of (logoRows ?? []) as Array<{
      company_slug?: string
      logo_url_96?: string | null
      logo_url_192?: string | null
      source?: string
      domain?: string | null
      excluded?: boolean
      updated_at?: string | null
    }>) {
      if (!row.company_slug) continue
      if (row.excluded) {
        excludedSlugs.add(row.company_slug)
        const d = normalizeDomainHost(row.domain ?? "")
        if (d) excludedDomains.add(d)
        panelLogosBySlug.delete(row.company_slug)
      } else if (row.source === "panel" && isOwnLogoUrl(row.logo_url_96) && !panelLogosBySlug.has(row.company_slug)) {
        panelLogosBySlug.set(row.company_slug, {
          url96: row.logo_url_96,
          url192: isOwnLogoUrl(row.logo_url_192) ? row.logo_url_192 : row.logo_url_96,
          source: "panel",
          updatedAt: row.updated_at ?? undefined,
          domain: normalizeDomainHost(row.domain ?? "") || undefined,
        })
      }
    }
  } catch {
    // la tabla puede no estar aplicada aún
  }

  return { panelLogosBySlug, excludedSlugs, excludedDomains, employerDomainBySlug }
}

/**
 * Sincroniza logos de empresas con prioridad:
 * 1) Panel verificado > 2) API pública ATS (GOB/Jobicy/Himalayas) >
 * 3) Página de carrera ATS > 4) Sitio oficial > 5) Monograma.
 */
export async function syncCompanyLogos(
  inputs: CompanyLogoInput[],
  opts: {
    supabase?: SupabaseClient | null
    excludedDomains?: Set<string>
    localPublic?: boolean
    forceRefresh?: boolean
    concurrency?: number
  } = {},
): Promise<{
  companyLogos: Record<string, SnapshotCompanyLogo>
  excludedLogoDomains: string[]
  stats: LogoSyncStats
}> {
  const supabase = opts.supabase ?? null
  const cache = loadLogoCache()
  const chileIndex = loadChileDomainIndex()
  const overrides = await fetchPanelOverrides(supabase)
  const allExcludedDomains = new Set<string>([...(opts.excludedDomains ?? []), ...overrides.excludedDomains])

  // Deduplicar empresas por companySlug
  const bySlug = new Map<string, CompanyLogoInput>()
  for (const item of inputs) {
    if (!item.companySlug || item.companySlug === "get-on-board") continue
    const prev = bySlug.get(item.companySlug)
    if (!prev) {
      bySlug.set(item.companySlug, item)
    } else {
      bySlug.set(item.companySlug, {
        ...prev,
        apiLogoUrl: prev.apiLogoUrl || item.apiLogoUrl,
        companyWebsite: prev.companyWebsite || item.companyWebsite,
        sourceDomain: prev.sourceDomain || item.sourceDomain,
        applyUrl: prev.applyUrl || item.applyUrl,
      })
    }
  }

  const companies = [...bySlug.values()]
  const companyLogos: Record<string, SnapshotCompanyLogo> = {}
  const stats: LogoSyncStats = {
    totalCompanies: companies.length,
    withLogo: 0,
    bySource: {
      panel: 0,
      "ats-api": 0,
      "ats-career-page": 0,
      "official-site": 0,
      monogram: 0,
    },
    excludedCount: 0,
    reusedFromCache: 0,
    downloaded: 0,
    failed: 0,
  }

  const nowMs = Date.now()
  const nowIso = new Date(nowMs).toISOString()
  let storageAvailable = Boolean(supabase)

  const resolveDomainForCompany = (c: CompanyLogoInput, extraDomain?: string): string => {
    const candidates = [
      extraDomain,
      c.companyWebsite,
      c.sourceDomain,
      overrides.employerDomainBySlug.get(c.companySlug),
      chileIndex.bySlug.get(c.companySlug),
      chileIndex.byName.get(c.companySlug),
      c.applyUrl ? deriveDomainFromCorporateSubdomain(new URL(c.applyUrl).hostname) : "",
    ]
    for (const cand of candidates) {
      const clean = normalizeDomainHost(cand)
      if (clean && !isAtsHost(clean)) return clean
    }
    return ""
  }

  async function tryDownloadAndStore(
    company: CompanyLogoInput,
    cand: CandidateUrl,
    sourceKind: Exclude<CompanyLogoSource, "panel">,
    domain: string,
  ): Promise<{ ok: true; entry: LogoCacheEntry } | { ok: false; reason: string }> {
    let isKnownImageCdn = sourceKind === "ats-api"
    if (!isKnownImageCdn) {
      try {
        isKnownImageCdn = IMAGE_CDN_HOST_RE.test(new URL(cand.url).hostname)
      } catch {
        isKnownImageCdn = false
      }
    }
    const dl = await politeFetchBuffer(cand.url, {
      accept: "image/webp,image/png,image/jpeg,image/svg+xml,image/x-icon,image/*;q=0.8",
      skipRobots: isKnownImageCdn,
    })
    if (!dl.ok || !dl.buf) {
      return { ok: false, reason: dl.reason ?? "Fallo de descarga" }
    }
    const normalized = await normalizeLogoBuffer(dl.buf, {
      allowedFormats: cand.allowedFormats,
      minSize: cand.minSize,
      checkPhotoBanner: cand.checkPhotoBanner,
      rejectInvisibleWhiteOnTransparent: true,
    })
    if (!normalized.ok) {
      return { ok: false, reason: normalized.reason }
    }

    let urls: { url96: string; url192: string } | null = null
    if (storageAvailable && supabase) {
      urls = await uploadWebpToSupabaseStorage(supabase, company.companySlug, normalized.webp96, normalized.webp192)
      if (!urls) storageAvailable = false
    }
    if (!urls && opts.localPublic) {
      urls = saveWebpToLocalPublic(company.companySlug, normalized.webp96, normalized.webp192)
    }
    if (!urls) {
      return { ok: false, reason: "Almacenamiento propio no disponible" }
    }

    return {
      ok: true,
      entry: {
        companySlug: company.companySlug,
        companyName: company.companyName,
        status: "ok",
        source: sourceKind,
        sourceUrl: cand.url,
        sourceHash: normalized.sourceHash,
        domain: domain || undefined,
        url96: urls.url96,
        url192: urls.url192,
        bytes96: normalized.bytes96,
        bytes192: normalized.bytes192,
        fetchedAt: nowIso,
      },
    }
  }

  // Cola con concurrencia acotada
  let cursor = 0
  const concurrency = Math.max(1, Math.min(8, opts.concurrency ?? 6))

  async function processCompany(company: CompanyLogoInput): Promise<void> {
    const initialDomain = resolveDomainForCompany(company)

    // 0. Exclusiones (opt-out de logo o empresa completa)
    if (
      overrides.excludedSlugs.has(company.companySlug) ||
      isDomainExcludedSet(initialDomain, allExcludedDomains) ||
      isDomainExcludedSet(company.applyUrl, allExcludedDomains)
    ) {
      cache.entries[company.companySlug] = {
        companySlug: company.companySlug,
        companyName: company.companyName,
        status: "excluded",
        domain: initialDomain || undefined,
        fetchedAt: nowIso,
      }
      stats.excludedCount++
      return
    }

    // 1. Prioridad 1: logo subido por empresa verificada en el panel
    const panelOverride = overrides.panelLogosBySlug.get(company.companySlug)
    if (panelOverride) {
      companyLogos[company.companySlug] = {
        url96: panelOverride.url96,
        url192: panelOverride.url192,
        source: "panel",
        updatedAt: panelOverride.updatedAt,
      }
      stats.bySource.panel++
      stats.withLogo++
      return
    }

    // Revisar caché válido (< 30 días, misma URL de API si viene de API, y archivo propio existente)
    const cached = cache.entries[company.companySlug]
    if (!opts.forceRefresh && cached) {
      const ageMs = nowMs - Date.parse(cached.fetchedAt)
      const apiUrlChanged =
        Boolean(company.apiLogoUrl) &&
        cached.source === "ats-api" &&
        cached.sourceUrl !== company.apiLogoUrl
      const needsLocalMaterialize = Boolean(opts.localPublic && cached.status === "ok" && !localFilesExistForSlug(company.companySlug))
      if (Number.isFinite(ageMs) && ageMs < LOGO_TTL_MS && !apiUrlChanged && !needsLocalMaterialize) {
        if (cached.status === "ok" && isOwnLogoUrl(cached.url96) && isOwnLogoUrl(cached.url192) && cached.source) {
          companyLogos[company.companySlug] = {
            url96: cached.url96,
            url192: cached.url192,
            source: cached.source,
            updatedAt: cached.fetchedAt,
          }
          stats.bySource[cached.source]++
          stats.withLogo++
          stats.reusedFromCache++
          return
        }
        if (cached.status === "none") {
          stats.bySource.monogram++
          stats.reusedFromCache++
          return
        }
      }
    }

    // 2. Prioridad 2: API pública del ATS (Get on Board, Jobicy, Himalayas) — nunca Remote OK
    if (company.apiLogoUrl && company.ats.toLowerCase() !== "remoteok") {
      const apiCandUrl = resolveAttrUrl(company.apiLogoUrl, "https://miapoyo.cl")
      if (apiCandUrl) {
        const res = await tryDownloadAndStore(
          company,
          { url: apiCandUrl, minSize: 32, checkPhotoBanner: false, allowedFormats: ["png", "jpeg", "webp", "svg"] },
          "ats-api",
          initialDomain,
        )
        if (res.ok) {
          cache.entries[company.companySlug] = res.entry
          companyLogos[company.companySlug] = {
            url96: res.entry.url96!,
            url192: res.entry.url192!,
            source: "ats-api",
            updatedAt: res.entry.fetchedAt,
          }
          stats.bySource["ats-api"]++
          stats.withLogo++
          stats.downloaded++
          return
        }
      }
    }

    // 3. Prioridad 3: Página de carrera del ATS
    let extraDomain: string | undefined
    if (company.ats.toLowerCase() !== "remoteok" && company.ats.toLowerCase() !== "adp_csv") {
      const { candidates: atsCands, discoveredDomain } = await extractAtsCareerCandidates(company)
      extraDomain = discoveredDomain
      const resolvedDom = resolveDomainForCompany(company, extraDomain)
      for (const cand of atsCands) {
        const res = await tryDownloadAndStore(company, cand, "ats-career-page", resolvedDom)
        if (res.ok) {
          cache.entries[company.companySlug] = res.entry
          companyLogos[company.companySlug] = {
            url96: res.entry.url96!,
            url192: res.entry.url192!,
            source: "ats-career-page",
            updatedAt: res.entry.fetchedAt,
          }
          stats.bySource["ats-career-page"]++
          stats.withLogo++
          stats.downloaded++
          return
        }
      }
    }

    // 4. Prioridad 4: Sitio oficial de la empresa
    const domain = resolveDomainForCompany(company, extraDomain)
    if (domain && !isDomainExcludedSet(domain, allExcludedDomains)) {
      const siteCands = await extractOfficialSiteCandidates(domain)
      for (const cand of siteCands) {
        const res = await tryDownloadAndStore(company, cand, "official-site", domain)
        if (res.ok) {
          cache.entries[company.companySlug] = res.entry
          companyLogos[company.companySlug] = {
            url96: res.entry.url96!,
            url192: res.entry.url192!,
            source: "official-site",
            updatedAt: res.entry.fetchedAt,
          }
          stats.bySource["official-site"]++
          stats.withLogo++
          stats.downloaded++
          return
        }
      }
    }

    // 5. Respaldo: monograma
    cache.entries[company.companySlug] = {
      companySlug: company.companySlug,
      companyName: company.companyName,
      status: "none",
      domain: domain || undefined,
      fetchedAt: nowIso,
      reason: domain ? "Sin logo válido encontrado" : "Sin logo ni dominio conocido",
    }
    stats.bySource.monogram++
    stats.failed++
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, companies.length)) }, async () => {
      while (cursor < companies.length) {
        const idx = cursor++
        await processCompany(companies[idx])
      }
    }),
  )

  // Detección de ícono genérico de plataforma ATS por hash compartido (>= 3 empresas distintas del mismo ATS)
  const hashGroups = new Map<string, string[]>()
  for (const company of companies) {
    const entry = cache.entries[company.companySlug]
    if (entry?.status === "ok" && entry.source === "ats-career-page" && entry.sourceHash) {
      const key = `${company.ats.toLowerCase()}:${entry.sourceHash}`
      const arr = hashGroups.get(key) ?? []
      arr.push(company.companySlug)
      hashGroups.set(key, arr)
    }
  }
  const sharedSlugs = new Set<string>()
  for (const [, slugs] of hashGroups.entries()) {
    if (slugs.length >= 3) {
      for (const s of slugs) sharedSlugs.add(s)
    }
  }
  if (sharedSlugs.size > 0) {
    for (const slug of sharedSlugs) {
      delete companyLogos[slug]
      cache.entries[slug] = {
        ...cache.entries[slug],
        status: "none",
        url96: undefined,
        url192: undefined,
        reason: "Descartado: hash compartido con >= 3 empresas del mismo ATS (ícono de plataforma)",
        fetchedAt: nowIso,
      }
      stats.bySource["ats-career-page"] = Math.max(0, stats.bySource["ats-career-page"] - 1)
      stats.bySource.monogram++
      stats.withLogo = Math.max(0, stats.withLogo - 1)
    }
  }

  saveLogoCache(cache)

  // Persistir metadatos en miapoyo_company_logos si hay service role (tolerante si la tabla no existe todavía)
  if (supabase && companies.length > 0) {
    try {
      const rows = companies.map((c) => {
        const entry = cache.entries[c.companySlug]
        const active = companyLogos[c.companySlug]
        if (entry?.status === "excluded") {
          return {
            company_slug: c.companySlug,
            company_name: c.companyName.slice(0, 160),
            logo_url_96: null,
            logo_url_192: null,
            source: "monogram",
            domain: entry.domain ?? null,
            excluded: true,
            excluded_at: nowIso,
            updated_at: nowIso,
          }
        }
        return {
          company_slug: c.companySlug,
          company_name: c.companyName.slice(0, 160),
          logo_url_96: active?.url96 ?? null,
          logo_url_192: active?.url192 ?? null,
          source: active?.source ?? "monogram",
          domain: entry?.domain ?? null,
          excluded: false,
          fetched_at: entry?.fetchedAt ?? nowIso,
          updated_at: nowIso,
        }
      })
      for (let i = 0; i < rows.length; i += 200) {
        await supabase.from("miapoyo_company_logos").upsert(rows.slice(i, i + 200), { onConflict: "company_slug" })
      }
    } catch {
      // No bloquear si la migración aún no se aplica en la instancia
    }
  }

  return {
    companyLogos,
    excludedLogoDomains: [...allExcludedDomains].sort(),
    stats,
  }
}

export function buildLogoInputsFromSnapshot(
  offers: Array<{
    company: string
    companySlug?: string
    sourceId: string
    applyUrl: string
    isConsultora?: boolean
  }>,
  sources: SeedSource[],
  apiExtras: Map<string, { apiLogoUrl?: string; companyWebsite?: string }> = new Map(),
): CompanyLogoInput[] {
  const sourceById = new Map(sources.map((s) => [s.id, s]))
  const out: CompanyLogoInput[] = []
  for (const offer of offers) {
    const companyName = offer.company?.trim()
    const companySlug = offer.companySlug || (companyName ? slugifyCompany(companyName) || "" : "")
    if (!companyName || !companySlug || companySlug === "get-on-board") continue
    const src = sourceById.get(offer.sourceId)
    const extra = apiExtras.get(companySlug)
    out.push({
      companySlug,
      companyName,
      sourceId: offer.sourceId,
      ats: src?.ats ?? offer.sourceId.split("-")[0] ?? "crawler",
      sourceEndpoint: src?.endpoint,
      sourceDomain: src?.dominioEmpresa,
      applyUrl: offer.applyUrl,
      apiLogoUrl: extra?.apiLogoUrl,
      companyWebsite: extra?.companyWebsite,
      isConsultora: offer.isConsultora,
    })
  }
  return out
}

export function computeLogoCoverageReport(
  offers: Array<{
    company: string
    companySlug?: string
    sourceId: string
    isInternationalRemote?: boolean
  }>,
  companyLogos: Record<string, SnapshotCompanyLogo>,
) {
  const companies = new Map<string, { sourceId: string; total: number; chile: number }>()
  let chileTotal = 0
  let chileWithLogo = 0
  let allTotal = 0
  let allWithLogo = 0

  for (const o of offers) {
    const slug = o.companySlug || (o.company ? slugifyCompany(o.company) || "" : "")
    if (!slug) continue
    allTotal++
    const hasLogo = Boolean(companyLogos[slug])
    if (hasLogo) allWithLogo++
    if (!o.isInternationalRemote) {
      chileTotal++
      if (hasLogo) chileWithLogo++
    }
    const prev = companies.get(slug) ?? { sourceId: o.sourceId, total: 0, chile: 0 }
    prev.total++
    if (!o.isInternationalRemote) prev.chile++
    companies.set(slug, prev)
  }

  const bySource = {
    panel: { companies: 0, offers: 0, chileOffers: 0 },
    "ats-api": { companies: 0, offers: 0, chileOffers: 0 },
    "ats-career-page": { companies: 0, offers: 0, chileOffers: 0 },
    "official-site": { companies: 0, offers: 0, chileOffers: 0 },
    monogram: { companies: 0, offers: 0, chileOffers: 0 },
  }

  let gobCompanies = 0
  let gobWithLogo = 0
  for (const [slug, info] of companies.entries()) {
    const logo = companyLogos[slug]
    const bucket = logo ? logo.source : "monogram"
    bySource[bucket].companies++
    bySource[bucket].offers += info.total
    bySource[bucket].chileOffers += info.chile
    if (info.sourceId === "getonboard") {
      gobCompanies++
      if (logo) gobWithLogo++
    }
  }

  return {
    totalCompanies: companies.size,
    companiesWithLogo: companies.size - bySource.monogram.companies,
    pctCompaniesWithLogo: companies.size > 0 ? Math.round(((companies.size - bySource.monogram.companies) / companies.size) * 1000) / 10 : 0,
    totalOffers: allTotal,
    offersWithLogo: allWithLogo,
    chileOffers: chileTotal,
    chileOffersWithLogo: chileWithLogo,
    pctChileOffersWithLogo: chileTotal > 0 ? Math.round((chileWithLogo / chileTotal) * 1000) / 10 : 0,
    gobCompanies,
    gobWithLogo,
    bySource,
  }
}

export function getLogoCacheHashSet(): Set<string> {
  const cache = loadLogoCache()
  const out = new Set<string>()
  for (const e of Object.values(cache.entries)) {
    if (e.sourceHash) out.add(e.sourceHash)
  }
  return out
}

export function sha256Buffer(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex")
}

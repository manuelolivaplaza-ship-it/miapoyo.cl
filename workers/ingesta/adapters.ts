import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { parse as parseCsv } from "csv-parse/sync"
import { detectJobLanguage } from "./location"
import { stripHtml } from "./pii"
import { checkRobotsPolicy, getBotUserAgent, withHostPoliteness } from "./robots"
import { loadSitemapCache, type SitemapCachedEntry } from "./sitemap-cache"
import type { AdapterFetchResult, RawAdapterJob, SeedSource } from "./types"
import { parseBukSelectionProcesses } from "../../lib/jobs/ats-connections"
import type { CatalogContract, CatalogSchedule, OfferSalary } from "../../lib/jobs/catalog-model"

const MAX_RESPONSE_BYTES = 8 * 1024 * 1024
const CAPTCHA_OR_LOGIN_RE =
  /(?:cf-browser-verification|captcha|g-recaptcha|hcaptcha|turnstile|access denied|just a moment|enable javascript and cookies|iniciar sesi[oó]n para continuar)/i

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

interface PoliteResponse {
  kind: "ok" | "not_modified" | "blocked" | "error"
  status: number
  body?: string
  etag?: string | null
  lastModified?: string | null
  reason?: string
  exceededMaxBytes?: boolean
  networkError?: boolean
  requestsCount: number
}

async function politeFetchText(
  url: string,
  opts: { accept?: string; etag?: string | null; lastModified?: string | null; maxBytes?: number } = {},
): Promise<PoliteResponse> {
  const maxBytes = opts.maxBytes ?? MAX_RESPONSE_BYTES
  const robots = await checkRobotsPolicy(url)
  if (!robots.allowed) {
    return {
      kind: robots.skipHostForRun ? "error" : "blocked",
      status: 0,
      reason: robots.reason ?? "Bloqueado por robots.txt",
      networkError: Boolean(robots.networkError),
      requestsCount: 0,
    }
  }

  let requestsCount = 0
  let attempt = 0
  const maxAttempts = 3

  while (attempt < maxAttempts) {
    attempt++
    const res = await withHostPoliteness(url, async () => {
      requestsCount++
      const headers: Record<string, string> = {
        "User-Agent": getBotUserAgent(),
        Accept: opts.accept ?? "application/json,application/xml,text/xml,text/html;q=0.9,*/*;q=0.8",
      }
      if (opts.etag) headers["If-None-Match"] = opts.etag
      if (opts.lastModified) headers["If-Modified-Since"] = opts.lastModified

      return fetch(url, {
        method: "GET",
        headers,
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      })
    })

    if (res.status === 304) {
      return {
        kind: "not_modified",
        status: 304,
        etag: res.headers.get("etag") ?? opts.etag,
        lastModified: res.headers.get("last-modified") ?? opts.lastModified,
        requestsCount,
      }
    }

    if (res.status === 401 || res.status === 403) {
      return {
        kind: "blocked",
        status: res.status,
        reason: `HTTP ${res.status} en ${new URL(url).host}`,
        requestsCount,
      }
    }

    if (res.status === 429 || res.status === 503) {
      if (attempt < maxAttempts) {
        const retryAfterRaw = res.headers.get("retry-after")
        const retrySec = retryAfterRaw && /^\d+$/.test(retryAfterRaw) ? Number(retryAfterRaw) : 0
        const backoffMs = Math.min(15_000, Math.max(2000 * attempt, retrySec * 1000))
        console.warn(`[ingesta:adapters] HTTP ${res.status} en ${url}, reintento en ${backoffMs} ms`)
        await sleep(backoffMs)
        continue
      }
      return {
        kind: "error",
        status: res.status,
        reason: `HTTP ${res.status} tras ${attempt} intentos`,
        requestsCount,
      }
    }

    if (!res.ok) {
      return {
        kind: "error",
        status: res.status,
        reason: `HTTP ${res.status}`,
        requestsCount,
      }
    }

    const contentLen = Number(res.headers.get("content-length") ?? "0")
    if (Number.isFinite(contentLen) && contentLen > maxBytes) {
      await res.body?.cancel().catch(() => {})
      return {
        kind: "error",
        status: res.status,
        reason: `Respuesta excede ${maxBytes} bytes`,
        exceededMaxBytes: true,
        requestsCount,
      }
    }

    const body = await res.text()
    if (body.length > maxBytes) {
      return {
        kind: "error",
        status: res.status,
        reason: `Respuesta excede ${maxBytes} bytes`,
        exceededMaxBytes: true,
        requestsCount,
      }
    }

    const contentType = res.headers.get("content-type") ?? ""
    if (contentType.includes("text/html") && CAPTCHA_OR_LOGIN_RE.test(body.slice(0, 8000))) {
      return {
        kind: "blocked",
        status: res.status,
        reason: "Detectado captcha, Cloudflare challenge o muro de login",
        requestsCount,
      }
    }

    return {
      kind: "ok",
      status: res.status,
      body,
      etag: res.headers.get("etag"),
      lastModified: res.headers.get("last-modified"),
      requestsCount,
    }
  }

  return { kind: "error", status: 0, reason: "Reintentos agotados", requestsCount }
}

const SANTIAGO_DAY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Santiago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

function isoDateOnly(raw: unknown): string | undefined {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000
    const d = new Date(ms)
    return Number.isNaN(d.getTime()) ? undefined : SANTIAGO_DAY_FMT.format(d)
  }
  if (typeof raw === "string" && raw.trim()) {
    const trimmed = raw.trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
    const parsed = Date.parse(trimmed)
    if (Number.isFinite(parsed)) {
      return SANTIAGO_DAY_FMT.format(new Date(parsed))
    }
  }
  return undefined
}

function mapSchedule(raw?: string): CatalogSchedule | undefined {
  const s = (raw ?? "").toLowerCase()
  if (!s) return undefined
  if (s.includes("part") || s.includes("parcial")) return "parcial"
  if (s.includes("intern") || s.includes("practica") || s.includes("práctica")) return "practica"
  if (s.includes("4x3")) return "4x3"
  if (s.includes("7x7")) return "7x7"
  if (s.includes("turno") || s.includes("shift")) return "turnos"
  if (s.includes("full") || s.includes("completa")) return "completa"
  return undefined
}

function mapContract(raw?: string): CatalogContract | undefined {
  const s = (raw ?? "").toLowerCase()
  if (!s) return undefined
  if (s.includes("indefinid") || s.includes("permanent")) return "indefinido"
  if (s.includes("plazo") || s.includes("fixed")) return "plazo-fijo"
  if (s.includes("honorario")) return "honorarios"
  if (s.includes("practica") || s.includes("práctica") || s.includes("intern")) return "practica"
  if (s.includes("freelance")) return "freelance"
  if (s.includes("temp")) return "temporal"
  if (s.includes("contract")) return "contrato"
  return undefined
}

function mapModality(
  raw?: string,
  isRemoteFlag?: boolean,
): "presencial" | "hibrido" | "remoto" | undefined {
  const s = (raw ?? "").toLowerCase()
  if (s.includes("hibrid") || s.includes("híbrid") || s.includes("hybrid")) return "hibrido"
  if (s.includes("no_remote") || s.includes("no remote")) return "presencial"
  if (s.includes("remot") || s.includes("telecommut") || s === "fully" || isRemoteFlag) return "remoto"
  if (s.includes("presencial") || s.includes("onsite") || s.includes("on-site") || s.includes("office")) return "presencial"
  return undefined
}

function inferModalityFromText(title: string, rawDescription?: string): "presencial" | "hibrido" | "remoto" | undefined {
  const snippet = `${title} ${(rawDescription ?? "").replace(/<[^>]+>/g, " ").slice(0, 700)}`.toLowerCase()
  if (/\b(h[ií]brid[oa]?|hybrid)\b/.test(snippet)) return "hibrido"
  if (/\b(100%\s*remot[oa]?|full\s*remote|teletrabajo|modalidad\s+remota)\b/.test(snippet) || /\(\s*remot[eo]\s*\)/i.test(title)) {
    return "remoto"
  }
  if (/\b(modalidad\s+presencial|100%\s*presencial|trabajo\s+presencial|on-?site)\b/.test(snippet)) return "presencial"
  return undefined
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function extractXmlTag(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, "i")
  const match = re.exec(block)
  return match ? decodeXmlEntities(match[1].trim()) : ""
}

function extractXmlBlocks(xml: string, tagName: string): string[] {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>[\\s\\S]*?</${escaped}>`, "gi")
  return xml.match(re) ?? []
}

async function fetchGreenhouse(source: SeedSource): Promise<AdapterFetchResult> {
  const url = new URL(source.endpoint)
  if (!url.searchParams.has("content")) url.searchParams.set("content", "true")
  let res = await politeFetchText(url.toString(), {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok" && res.exceededMaxBytes) {
    const compactUrl = new URL(source.endpoint)
    compactUrl.searchParams.set("content", "false")
    res = await politeFetchText(compactUrl.toString(), {
      accept: "application/json",
      maxBytes: 24 * 1024 * 1024,
    })
  }
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const data = JSON.parse(res.body!) as { jobs?: Array<Record<string, unknown>> }
  const jobs: RawAdapterJob[] = []
  for (const item of data.jobs ?? []) {
    const id = String(item.id ?? "")
    const title = String(item.title ?? "").trim()
    const applyUrl = String(item.absolute_url ?? "").trim()
    if (!id || !title || !applyUrl) continue
    const locObj = item.location as { name?: string } | undefined
    const locationText = locObj?.name ?? ""
    const rawDescription = typeof item.content === "string" ? item.content : ""
    const modalityHint = mapModality(locationText, /remot/i.test(locationText)) ?? inferModalityFromText(title, rawDescription)
    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      locationText,
      isRemote: modalityHint === "remoto" || /remot/i.test(locationText),
      modalityHint,
      rawDescription,
      applyUrl,
      datePosted: isoDateOnly(item.updated_at),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchLever(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const list = JSON.parse(res.body!) as Array<Record<string, unknown>>
  const jobs: RawAdapterJob[] = []
  for (const item of Array.isArray(list) ? list : []) {
    const id = String(item.id ?? "")
    const title = String(item.text ?? "").trim()
    const applyUrl = String(item.hostedUrl ?? item.applyUrl ?? "").trim()
    if (!id || !title || !applyUrl) continue
    const cats = (item.categories ?? {}) as Record<string, unknown>
    const allLocs = Array.isArray(cats.allLocations) ? cats.allLocations.join(", ") : ""
    const locationText = String(cats.location ?? allLocs ?? "").trim()
    const workplaceType = String(item.workplaceType ?? "")
    const commitment = String(cats.commitment ?? "")
    const rawDescription = String(item.descriptionPlain ?? item.description ?? "")

    let salary: OfferSalary | undefined
    const sr = item.salaryRange as { min?: number; max?: number; currency?: string; interval?: string } | undefined
    if (sr && sr.currency && (sr.min || sr.max)) {
      const period = sr.interval?.includes("year") ? "ano" : "mes"
      salary = {
        min: sr.min ? Math.round(sr.min) : undefined,
        max: sr.max ? Math.round(sr.max) : undefined,
        currency: sr.currency.toUpperCase().slice(0, 3),
        period,
      }
    }

    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      locationText,
      isRemote: workplaceType.toLowerCase() === "remote" || /remot/i.test(locationText),
      modalityHint: mapModality(`${workplaceType} ${locationText}`),
      scheduleHint: mapSchedule(commitment),
      salary,
      rawDescription,
      applyUrl,
      datePosted: isoDateOnly(item.createdAt),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchAshby(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const data = JSON.parse(res.body!) as { jobs?: Array<Record<string, unknown>> }
  const jobs: RawAdapterJob[] = []
  for (const item of data.jobs ?? []) {
    if (item.isListed === false) continue
    const id = String(item.id ?? "")
    const title = String(item.title ?? "").trim()
    const applyUrl = String(item.jobUrl ?? item.applyUrl ?? "").trim()
    if (!id || !title || !applyUrl) continue

    const locationText = String(item.location ?? "").trim()
    const isRemote = Boolean(item.isRemote)
    const rawDescription = String(item.descriptionPlain ?? item.descriptionHtml ?? "")

    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      locationText,
      isRemote,
      modalityHint: mapModality(String(item.workplaceType ?? locationText), isRemote),
      scheduleHint: mapSchedule(String(item.employmentType ?? "")),
      rawDescription,
      applyUrl,
      datePosted: isoDateOnly(item.publishedAt),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

function parseTeamtailorXml(xml: string, source: SeedSource): RawAdapterJob[] {
  const items = extractXmlBlocks(xml, "item")
  const jobs: RawAdapterJob[] = []
  for (const block of items) {
    const title = extractXmlTag(block, "title")
    const link = extractXmlTag(block, "link")
    const guid = extractXmlTag(block, "guid") || link
    const city = extractXmlTag(block, "tt:city")
    const ttName = extractXmlTag(block, "tt:name")
    const ttAddress = extractXmlTag(block, "tt:address")
    const country = extractXmlTag(block, "tt:country")
    const remoteStatus = extractXmlTag(block, "remoteStatus") || extractXmlTag(block, "tt:remoteStatus")
    const description = extractXmlTag(block, "description")
    const pubDate = extractXmlTag(block, "pubDate")

    if (!title || !link) continue
    const externalId = guid.split("/").filter(Boolean).pop() ?? guid
    const locationText = [city, ttName, ttAddress, country].filter(Boolean).join(", ")
    const isRemote = /fully|remote|remoto/i.test(remoteStatus) || /remot/i.test(locationText)
    const modalityHint =
      mapModality(`${remoteStatus} ${locationText}`, isRemote) ?? inferModalityFromText(title, description)

    jobs.push({
      externalId,
      title,
      company: source.nombre,
      clientCompanyDeclared: !source.consultora,
      locationText,
      countryCode: country.length === 2 ? country : undefined,
      isRemote: modalityHint === "remoto" || isRemote,
      modalityHint,
      rawDescription: description,
      applyUrl: link,
      datePosted: isoDateOnly(pubDate),
    })
  }
  return jobs
}

async function fetchTeamtailor(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/rss+xml,application/xml,text/xml",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  let requestsCount = res.requestsCount
  const jobs = parseTeamtailorXml(res.body!, source)
  const seenIds = new Set(jobs.map((j) => j.externalId))
  let warning: string | undefined

  // v8 §4.4: si el RSS trae exactamente 100 ítems, intentar paginación ?page=N; si no existe, informar posible tope
  if (jobs.length === 100) {
    let paginatedAdded = 0
    for (let page = 2; page <= 5; page++) {
      const pageUrl = new URL(source.endpoint)
      pageUrl.searchParams.set("page", String(page))
      const pageRes = await politeFetchText(pageUrl.toString(), {
        accept: "application/rss+xml,application/xml,text/xml",
      })
      requestsCount += pageRes.requestsCount
      if (pageRes.kind !== "ok" || !pageRes.body) break
      const more = parseTeamtailorXml(pageRes.body, source).filter((j) => !seenIds.has(j.externalId))
      if (more.length === 0) break
      for (const j of more) {
        seenIds.add(j.externalId)
        jobs.push(j)
        paginatedAdded++
      }
      if (more.length < 100) break
    }
    if (paginatedAdded === 0) {
      warning = "posible tope (100 ítems en RSS)"
    }
  }

  return {
    status: "ok",
    jobs,
    requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
    warning,
  }
}

async function fetchWorkable(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const data = JSON.parse(res.body!) as { jobs?: Array<Record<string, unknown>> }
  const jobs: RawAdapterJob[] = []
  for (const item of data.jobs ?? []) {
    const id = String(item.shortcode ?? item.id ?? "")
    const title = String(item.title ?? "").trim()
    const applyUrl = String(item.url ?? item.shortlink ?? item.application_url ?? "").trim()
    if (!id || !title || !applyUrl) continue

    const city = String(item.city ?? "").trim()
    const state = String(item.state ?? "").trim()
    const country = String(item.country ?? "").trim()
    const locationText = [city, state, country].filter(Boolean).join(", ")
    const isRemote = Boolean(item.telecommuting)
    const rawDescription = String(item.description ?? "")
    const workplaceType = String(item.workplace_type ?? "").trim()
    const modalityHint =
      mapModality(`${workplaceType} ${locationText}`, isRemote) ?? inferModalityFromText(title, rawDescription)

    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      clientCompanyDeclared: !source.consultora,
      locationText,
      isRemote: modalityHint === "remoto" || isRemote,
      modalityHint,
      scheduleHint: mapSchedule(String(item.employment_type ?? "")),
      rawDescription,
      applyUrl,
      datePosted: isoDateOnly(item.published_on ?? item.created_at),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchRecruitee(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const data = JSON.parse(res.body!) as { offers?: Array<Record<string, unknown>> }
  const jobs: RawAdapterJob[] = []
  for (const item of data.offers ?? []) {
    const id = String(item.id ?? "")
    const title = String(item.title ?? "").trim()
    const applyUrl = String(item.careers_url ?? item.careers_apply_url ?? "").trim()
    if (!id || !title || !applyUrl) continue

    const locationText = [item.city, item.country, item.location].filter(Boolean).join(", ")
    const isRemote = Boolean(item.remote)

    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      locationText,
      countryCode: typeof item.country_code === "string" ? item.country_code : undefined,
      isRemote,
      modalityHint: mapModality(locationText, isRemote),
      scheduleHint: mapSchedule(String(item.employment_type_code ?? "")),
      rawDescription: `${String(item.description ?? "")}\n${String(item.requirements ?? "")}`,
      applyUrl,
      datePosted: isoDateOnly(item.created_at),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchPersonio(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/xml,text/xml",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const origin = new URL(source.endpoint).origin
  const positions = extractXmlBlocks(res.body!, "position")
  const jobs: RawAdapterJob[] = []
  for (const block of positions) {
    const id = extractXmlTag(block, "id")
    const title = extractXmlTag(block, "name")
    const office = extractXmlTag(block, "office")
    const schedule = extractXmlTag(block, "schedule")
    const employmentType = extractXmlTag(block, "employmentType")
    const createdAt = extractXmlTag(block, "createdAt")
    const descValues = extractXmlBlocks(block, "value").map((v) => extractXmlTag(v, "value") || v)
    if (!id || !title) continue

    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      locationText: office,
      isRemote: /remot/i.test(office),
      modalityHint: mapModality(office),
      scheduleHint: mapSchedule(`${schedule} ${employmentType}`),
      rawDescription: descValues.join("\n"),
      applyUrl: `${origin}/job/${id}`,
      datePosted: isoDateOnly(createdAt),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchBambooHr(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const origin = new URL(source.endpoint).origin
  const data = JSON.parse(res.body!) as { result?: Array<Record<string, unknown>> }
  const jobs: RawAdapterJob[] = []
  for (const item of data.result ?? []) {
    const id = String(item.id ?? "")
    const title = String(item.jobOpeningName ?? "").trim()
    if (!id || !title) continue
    const loc = (item.location ?? {}) as { city?: string; state?: string; country?: string }
    const locationText = [loc.city, loc.state, loc.country].filter(Boolean).join(", ")
    const isRemote = Boolean(item.isRemote)

    jobs.push({
      externalId: id,
      title,
      company: source.nombre,
      locationText,
      isRemote,
      modalityHint: mapModality(locationText, isRemote),
      scheduleHint: mapSchedule(String(item.employmentStatusLabel ?? "")),
      rawDescription: String(item.departmentLabel ?? ""),
      applyUrl: `${origin}/careers/${id}`,
      datePosted: isoDateOnly(item.datePosted),
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

const GOB_SLUG_CITIES: Array<[RegExp, string]> = [
  [/-(?:santiago|stgo)(?:-[a-z0-9]+)?$/i, "Santiago"],
  [/-las-condes(?:-[a-z0-9]+)?$/i, "Las Condes"],
  [/-providencia(?:-[a-z0-9]+)?$/i, "Providencia"],
  [/-vitacura(?:-[a-z0-9]+)?$/i, "Vitacura"],
  [/-nunoa(?:-[a-z0-9]+)?$/i, "Ñuñoa"],
  [/-vina-del-mar(?:-[a-z0-9]+)?$/i, "Viña del Mar"],
  [/-valparaiso(?:-[a-z0-9]+)?$/i, "Valparaíso"],
  [/-concepcion(?:-[a-z0-9]+)?$/i, "Concepción"],
  [/-talcahuano(?:-[a-z0-9]+)?$/i, "Talcahuano"],
  [/-antofagasta(?:-[a-z0-9]+)?$/i, "Antofagasta"],
  [/-temuco(?:-[a-z0-9]+)?$/i, "Temuco"],
  [/-rancagua(?:-[a-z0-9]+)?$/i, "Rancagua"],
  [/-puerto-montt(?:-[a-z0-9]+)?$/i, "Puerto Montt"],
  [/-puerto-varas(?:-[a-z0-9]+)?$/i, "Puerto Varas"],
  [/-la-serena(?:-[a-z0-9]+)?$/i, "La Serena"],
  [/-coquimbo(?:-[a-z0-9]+)?$/i, "Coquimbo"],
  [/-iquique(?:-[a-z0-9]+)?$/i, "Iquique"],
  [/-talca(?:-[a-z0-9]+)?$/i, "Talca"],
  [/-chillan(?:-[a-z0-9]+)?$/i, "Chillán"],
  [/-valdivia(?:-[a-z0-9]+)?$/i, "Valdivia"],
  [/-osorno(?:-[a-z0-9]+)?$/i, "Osorno"],
  [/-punta-arenas(?:-[a-z0-9]+)?$/i, "Punta Arenas"],
]

function inferGobCityFromUrl(publicUrl: string): string {
  const cleanPath = publicUrl.split("?")[0]?.replace(/\/+$/, "") ?? ""
  const slug = cleanPath.split("/").pop() ?? ""
  for (const [re, city] of GOB_SLUG_CITIES) {
    if (re.test(slug)) return city
  }
  return ""
}

function mapGobSeniority(raw?: string): "inicial" | "intermedia" | "avanzada" | undefined {
  const s = (raw ?? "").toLowerCase()
  if (!s) return undefined
  if (s.includes("junior") || s.includes("trainee") || s.includes("intern") || s.includes("sin experiencia")) return "inicial"
  if (s.includes("semi") || s.includes("mid") || s.includes("intermed")) return "intermedia"
  if (s.includes("senior") || s.includes("lead") || s.includes("expert") || s.includes("principal")) return "avanzada"
  return undefined
}

export function parseGetOnBoardPayload(payload: { data?: Array<Record<string, unknown>> }): RawAdapterJob[] {
  const jobs: RawAdapterJob[] = []
  for (const entry of payload.data ?? []) {
    const id = String(entry.id ?? "")
    const attrs = (entry.attributes ?? {}) as Record<string, unknown>
    const links = (entry.links ?? {}) as Record<string, unknown>
    // Regla v1.3: cero parametros agregados a public_url
    const publicUrl = String(attrs.public_url ?? links.public_url ?? "").trim()
    const title = String(attrs.title ?? "").trim()
    if (!id || !title || !publicUrl) continue

    const companyData = (
      attrs.company as { data?: { attributes?: { name?: string; logo?: string; web?: string } } } | undefined
    )?.data?.attributes
    const rawCompanyName = String(companyData?.name ?? "").trim()
    const companyName = /^get on board$/i.test(rawCompanyName) ? "" : rawCompanyName

    const remoteModalityRaw = String(attrs.remote_modality ?? "").trim().toLowerCase()
    const isRemote =
      remoteModalityRaw === "fully_remote" ||
      remoteModalityRaw === "remote_local" ||
      Boolean(attrs.remote)
    const modalityHint =
      mapModality(remoteModalityRaw, isRemote) ?? inferModalityFromText(title, String(attrs.description ?? ""))

    const expandedCities = (
      attrs.location_cities as { data?: Array<{ attributes?: { name?: string; country?: string } }> } | undefined
    )?.data
    const expandedRegions = (
      attrs.location_regions as { data?: Array<{ attributes?: { name?: string } }> } | undefined
    )?.data

    const cityNames = (expandedCities ?? [])
      .map((c) => String(c.attributes?.name ?? "").trim())
      .filter(Boolean)
    const regionNames = (expandedRegions ?? [])
      .map((r) => String(r.attributes?.name ?? "").trim())
      .filter(Boolean)

    const fallbackSlugCity = cityNames.length === 0 ? inferGobCityFromUrl(publicUrl) : ""
    const countries = Array.isArray(attrs.countries) ? attrs.countries.join(", ") : ""
    const locationParts = [
      ...cityNames,
      ...(fallbackSlugCity ? [fallbackSlugCity] : []),
      ...regionNames,
      countries || "Chile",
    ].filter(Boolean)
    const locationText = [...new Set(locationParts)].join(", ")

    const scheduleName = String(
      (attrs.modality as { data?: { attributes?: { name?: string } } } | undefined)?.data?.attributes?.name ?? "",
    ).trim()
    const seniorityName = String(
      (attrs.seniority as { data?: { attributes?: { name?: string } } } | undefined)?.data?.attributes?.name ?? "",
    ).trim()

    const minSal = typeof attrs.min_salary === "number" && attrs.min_salary > 0 ? Math.round(attrs.min_salary) : undefined
    const maxSal = typeof attrs.max_salary === "number" && attrs.max_salary > 0 ? Math.round(attrs.max_salary) : undefined
    const salary: OfferSalary | undefined =
      minSal || maxSal
        ? { min: minSal, max: maxSal, currency: "USD", period: "mes" }
        : undefined

    const rawDescription = [attrs.description, attrs.functions, attrs.benefits, attrs.desirable]
      .filter((v): v is string => typeof v === "string" && v.length > 0)
      .join("\n")

    jobs.push({
      externalId: id,
      title,
      company: companyName,
      companyLogoUrl: typeof companyData?.logo === "string" ? companyData.logo : undefined,
      companyWebsite: typeof companyData?.web === "string" ? companyData.web : undefined,
      locationText,
      countryCode: "CL",
      isRemote: modalityHint === "remoto" || isRemote,
      modalityHint,
      scheduleHint: mapSchedule(scheduleName),
      seniorityHint: mapGobSeniority(seniorityName),
      salary,
      rawDescription,
      applyUrl: publicUrl,
      datePosted: isoDateOnly(attrs.published_at),
    })
  }
  return jobs
}

export async function fetchGetOnBoardPaginated(
  baseEndpoint: string,
  fetcher: (url: string) => Promise<PoliteResponse> = (u) => politeFetchText(u, { accept: "application/json" }),
  maxPagesLimit = 15,
): Promise<AdapterFetchResult> {
  const seenIds = new Set<string>()
  const jobs: RawAdapterJob[] = []
  let requestsCount = 0
  let totalPages = 1

  for (let page = 1; page <= Math.min(totalPages, maxPagesLimit); page++) {
    const url = new URL(baseEndpoint)
    if (!url.searchParams.has("per_page")) url.searchParams.set("per_page", "100")
    if (!url.searchParams.has("expand")) {
      url.searchParams.set(
        "expand",
        JSON.stringify(["company", "modality", "seniority", "location_cities", "location_regions"]),
      )
    }
    url.searchParams.set("page", String(page))

    const res = await fetcher(url.toString())
    requestsCount += res.requestsCount
    if (res.kind !== "ok") {
      if (page === 1) {
        return {
          status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
          jobs: [],
          requestsCount,
          etag: res.etag,
          lastModified: res.lastModified,
          errorMessage: res.reason,
          blockedReason: res.kind === "blocked" ? res.reason : undefined,
        }
      }
      break
    }

    const payload = JSON.parse(res.body!) as {
      data?: Array<Record<string, unknown>>
      meta?: { total_pages?: number; current_page?: number }
    }
    if (typeof payload.meta?.total_pages === "number" && payload.meta.total_pages > 0) {
      totalPages = payload.meta.total_pages
    }

    const pageJobs = parseGetOnBoardPayload(payload)
    if (pageJobs.length === 0) break
    for (const j of pageJobs) {
      if (seenIds.has(j.externalId)) continue
      seenIds.add(j.externalId)
      jobs.push(j)
    }
  }

  return {
    status: "ok",
    jobs,
    requestsCount,
  }
}

async function fetchGetOnBoard(source: SeedSource): Promise<AdapterFetchResult> {
  const baseEndpoint =
    source.endpoint || "https://www.getonbrd.com/api/v0/search/jobs?country_code=CL&per_page=100"
  return fetchGetOnBoardPaginated(baseEndpoint)
}

async function fetchJobicy(source: SeedSource): Promise<AdapterFetchResult> {
  const endpoint = source.endpoint || "https://jobicy.com/api/v2/remote-jobs?count=50&geo=latam"
  const res = await politeFetchText(endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const data = JSON.parse(res.body!) as { jobs?: Array<Record<string, unknown>> }
  const jobs: RawAdapterJob[] = []
  for (const item of data.jobs ?? []) {
    const id = String(item.id ?? "")
    const title = stripHtml(String(item.jobTitle ?? "")).trim()
    const company = stripHtml(String(item.companyName ?? "")).trim()
    const applyUrl = String(item.url ?? "").trim()
    if (!id || !title || !applyUrl) continue

    const jobGeo = String(item.jobGeo ?? "")
    const jobTypes = Array.isArray(item.jobType) ? item.jobType.map(String).join(" ") : ""
    const periodRaw = String(item.salaryPeriod ?? "").toLowerCase()
    const period =
      periodRaw.includes("year") || periodRaw.includes("annual")
        ? "ano"
        : periodRaw.includes("hour")
          ? "hora"
          : "mes"
    const currency = typeof item.salaryCurrency === "string" ? item.salaryCurrency.toUpperCase() : ""
    const minSal = typeof item.salaryMin === "number" && item.salaryMin > 0 ? Math.round(item.salaryMin) : undefined
    const maxSal = typeof item.salaryMax === "number" && item.salaryMax > 0 ? Math.round(item.salaryMax) : undefined
    const salary: OfferSalary | undefined =
      currency.length === 3 && (minSal || maxSal)
        ? { min: minSal, max: maxSal, currency, period }
        : undefined

    jobs.push({
      externalId: id,
      title,
      company,
      locationText: jobGeo,
      isRemote: true,
      isInternationalRemote: true,
      modalityHint: "remoto",
      scheduleHint: mapSchedule(jobTypes),
      contractHint: mapContract(jobTypes),
      salary,
      rawDescription: String(item.jobDescription ?? item.jobExcerpt ?? ""),
      applyUrl,
      companyLogoUrl: typeof item.companyLogo === "string" ? item.companyLogo : undefined,
      datePosted: isoDateOnly(item.pubDate),
      language: "en",
    })
  }
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

function collectJobPostingsFromJsonLd(node: unknown, out: Array<Record<string, unknown>>): void {
  if (!node || typeof node !== "object") return
  if (Array.isArray(node)) {
    for (const item of node) collectJobPostingsFromJsonLd(item, out)
    return
  }
  const obj = node as Record<string, unknown>
  const typeVal = obj["@type"]
  const isJobPosting =
    typeVal === "JobPosting" || (Array.isArray(typeVal) && typeVal.includes("JobPosting"))
  if (isJobPosting) {
    out.push(obj)
  }
  if (Array.isArray(obj["@graph"])) {
    collectJobPostingsFromJsonLd(obj["@graph"], out)
  }
}

function decodeHtmlEntitiesBasic(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
}

function extractItempropValues(html: string, propName: string): string[] {
  const escaped = propName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const results: string[] = []
  const metaRe = new RegExp(
    `<meta[^>]*\\bitemprop=["']${escaped}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>|<meta[^>]*\\bcontent=["']([^"']*)["'][^>]*\\bitemprop=["']${escaped}["'][^>]*>`,
    "gi",
  )
  let m: RegExpExecArray | null
  while ((m = metaRe.exec(html)) !== null) {
    const val = decodeHtmlEntitiesBasic((m[1] ?? m[2] ?? "").trim())
    if (val) results.push(val)
  }

  const timeRe = new RegExp(
    `<time[^>]*\\bitemprop=["']${escaped}["'][^>]*\\bdatetime=["']([^"']*)["'][^>]*>`,
    "gi",
  )
  while ((m = timeRe.exec(html)) !== null) {
    const val = decodeHtmlEntitiesBasic((m[1] ?? "").trim())
    if (val) results.push(val)
  }

  const tagRe = new RegExp(
    `<(span|div|p|h1|h2|h3|td|li|a)[^>]*\\bitemprop=["']${escaped}["'][^>]*>([\\s\\S]*?)</\\1>`,
    "gi",
  )
  while ((m = tagRe.exec(html)) !== null) {
    const val = decodeHtmlEntitiesBasic((m[2] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    if (val) results.push(val)
  }
  return results
}

function extractJsonLdPostings(html: string): Array<Record<string, unknown>> {
  const jsonLdRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  const postings: Array<Record<string, unknown>> = []
  let match: RegExpExecArray | null
  while ((match = jsonLdRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim()) as unknown
      collectJobPostingsFromJsonLd(parsed, postings)
    } catch {
      // Ignorar bloques JSON-LD inválidos
    }
  }
  return postings
}

function mapJsonLdPostings(
  postings: Array<Record<string, unknown>>,
  pageUrl: string,
  defaultCompany: string,
): RawAdapterJob[] {
  const jobs: RawAdapterJob[] = []
  for (let i = 0; i < postings.length; i++) {
    const p = postings[i]
    const title = String(p.title ?? "").trim()
    const applyUrl = String(p.url ?? pageUrl).trim()
    if (!title || !applyUrl) continue

    const org = (p.hiringOrganization ?? {}) as { name?: string }
    const locRaw = Array.isArray(p.jobLocation) ? p.jobLocation[0] : p.jobLocation
    const loc = locRaw as { address?: { addressLocality?: string; addressRegion?: string; addressCountry?: string | { name?: string } } } | undefined
    const addr = loc?.address
    const countryStr =
      typeof addr?.addressCountry === "string"
        ? addr.addressCountry
        : typeof addr?.addressCountry === "object" && addr.addressCountry
          ? String(addr.addressCountry.name ?? "")
          : ""
    const locationText = [addr?.addressLocality, addr?.addressRegion, countryStr].filter(Boolean).join(", ")
    const isRemote = String(p.jobLocationType ?? "").toUpperCase() === "TELECOMMUTE"
    const id = String((p.identifier as { value?: string } | undefined)?.value ?? `${pageUrl}#${i + 1}`)

    jobs.push({
      externalId: id,
      title,
      company: org.name?.trim() || defaultCompany,
      locationText,
      countryCode: countryStr || undefined,
      isRemote,
      modalityHint: mapModality(locationText, isRemote),
      scheduleHint: mapSchedule(String(p.employmentType ?? "")),
      rawDescription: String(p.description ?? ""),
      applyUrl,
      datePosted: isoDateOnly(p.datePosted),
      validThrough: isoDateOnly(p.validThrough),
    })
  }
  return jobs
}

export function parseMicrodataJobPostings(
  html: string,
  pageUrl: string,
  defaultCompany: string,
): RawAdapterJob[] {
  const jsonLdJobs = mapJsonLdPostings(extractJsonLdPostings(html), pageUrl, defaultCompany)
  if (jsonLdJobs.length > 0) return jsonLdJobs

  if (!/schema\.org\/JobPosting/i.test(html)) return []
  const title = extractItempropValues(html, "title")[0] || ""
  if (!title) return []

  const datePosted = isoDateOnly(extractItempropValues(html, "datePosted")[0])
  const validThrough = isoDateOnly(extractItempropValues(html, "validThrough")[0])
  const locality = extractItempropValues(html, "addressLocality")[0] ?? ""
  const region = extractItempropValues(html, "addressRegion")[0] ?? ""
  const country = extractItempropValues(html, "addressCountry")[0] ?? ""
  const description = extractItempropValues(html, "description")[0] ?? ""
  const orgName = extractItempropValues(html, "hiringOrganization")[0] || defaultCompany
  const empType = extractItempropValues(html, "employmentType")[0] ?? ""
  const jobLocType = extractItempropValues(html, "jobLocationType")[0] ?? ""
  const isRemote = /telecommute|remote|remoto/i.test(jobLocType) || /remot/i.test(`${locality} ${region}`)

  const locationText = [locality, region, country].filter(Boolean).join(", ")
  const slugPart = pageUrl.split("/").filter(Boolean).slice(-2).join("-") || pageUrl

  return [
    {
      externalId: slugPart.slice(0, 100),
      title,
      company: orgName,
      locationText,
      countryCode: country.length === 2 ? country : undefined,
      isRemote,
      modalityHint: mapModality(locationText, isRemote) ?? inferModalityFromText(title, description),
      scheduleHint: mapSchedule(empType),
      rawDescription: description,
      applyUrl: pageUrl,
      datePosted,
      validThrough,
    },
  ]
}

export function parseBreezyPayload(payload: unknown, defaultCompany: string): RawAdapterJob[] {
  if (!Array.isArray(payload)) return []
  const jobs: RawAdapterJob[] = []
  for (const item of payload as Array<Record<string, unknown>>) {
    const id = String(item.id ?? item.friendly_id ?? "").trim()
    const title = String(item.name ?? "").trim()
    const applyUrl = String(item.url ?? "").trim()
    if (!id || !title || !applyUrl) continue
    const loc = (item.location ?? {}) as { name?: string; city?: string; state?: { name?: string }; country?: { id?: string; name?: string }; is_remote?: boolean }
    const locationText = loc.name || [loc.city, loc.state?.name, loc.country?.name].filter(Boolean).join(", ")
    const isRemote = Boolean(loc.is_remote)
    const typeName = String((item.type as { name?: string } | undefined)?.name ?? "")

    jobs.push({
      externalId: id,
      title,
      company: defaultCompany,
      locationText,
      countryCode: loc.country?.id,
      isRemote,
      modalityHint: mapModality(locationText, isRemote),
      scheduleHint: mapSchedule(typeName),
      rawDescription: String((item.department as string | undefined) ?? title),
      applyUrl,
      datePosted: isoDateOnly(item.published_date ?? item.creation_date),
    })
  }
  return jobs
}

export function parseHimalayasPayload(
  payload: unknown,
  opts: { coverage?: string; nowMs?: number } = {},
): RawAdapterJob[] {
  const obj = (payload && typeof payload === "object" ? payload : {}) as { jobs?: Array<Record<string, unknown>> }
  const nowSec = Math.floor((opts.nowMs ?? Date.now()) / 1000)
  const jobs: RawAdapterJob[] = []

  for (const item of obj.jobs ?? []) {
    const guid = String(item.guid ?? "").trim()
    const title = stripHtml(String(item.title ?? "")).trim()
    const company = stripHtml(String(item.companyName ?? "")).trim()
    const applyUrl = String(item.applicationLink ?? "").trim()
    if (!guid || !title || !company || !applyUrl) continue

    const expirySec = typeof item.expiryDate === "number" ? item.expiryDate : undefined
    if (expirySec && expirySec < nowSec) continue

    const locs = Array.isArray(item.locationRestrictions) ? item.locationRestrictions.map(String) : []
    const locationText = locs.length > 0 ? locs.join(", ") : "Worldwide"
    const rawDescription = String(item.description ?? item.excerpt ?? "")
    const langInfo = detectJobLanguage(title, rawDescription)

    const minSal = typeof item.minSalary === "number" && item.minSalary > 0 ? Math.round(item.minSalary) : undefined
    const maxSal = typeof item.maxSalary === "number" && item.maxSalary > 0 ? Math.round(item.maxSalary) : undefined
    const currency = typeof item.currency === "string" ? item.currency.toUpperCase().slice(0, 3) : ""
    const salary: OfferSalary | undefined =
      currency.length === 3 && (minSal || maxSal) ? { min: minSal, max: maxSal, currency, period: "ano" } : undefined

    const idPart = guid.split("/").filter(Boolean).pop() ?? guid
    const empType = Array.isArray(item.employmentType) ? item.employmentType.join(" ") : String(item.employmentType ?? "")

    jobs.push({
      externalId: idPart.slice(0, 100),
      title,
      company,
      locationText,
      isRemote: true,
      isInternationalRemote: true,
      modalityHint: "remoto",
      scheduleHint: mapSchedule(empType),
      salary,
      rawDescription,
      applyUrl,
      companyLogoUrl: typeof item.companyLogo === "string" ? item.companyLogo : undefined,
      sourceListingUrl: guid,
      datePosted: isoDateOnly(item.pubDate),
      validThrough: expirySec ? isoDateOnly(expirySec) : undefined,
      language: langInfo.language,
      requiresEnglish: langInfo.requiresEnglish,
    })
  }
  return jobs
}

export function parseRemoteOkPayload(payload: unknown): RawAdapterJob[] {
  if (!Array.isArray(payload)) return []
  const jobs: RawAdapterJob[] = []
  for (const rawItem of payload) {
    if (!rawItem || typeof rawItem !== "object") continue
    const item = rawItem as Record<string, unknown>
    if (item.legal || !item.id || !item.position || !item.company || !item.url) continue
    const locationText = String(item.location ?? "").trim()
    if (!/(?:worldwide|anywhere|global|latam|latin\s*america|south\s*america|chile)/i.test(locationText)) {
      continue
    }
    const title = stripHtml(String(item.position)).trim()
    const company = stripHtml(String(item.company)).trim()
    const applyUrl = String(item.url).trim()
    if (!title || !company || !applyUrl) continue

    const rawDescription = String(item.description ?? "")
    const langInfo = detectJobLanguage(title, rawDescription)
    const minSal = typeof item.salary_min === "number" && item.salary_min > 0 ? Math.round(item.salary_min) : undefined
    const maxSal = typeof item.salary_max === "number" && item.salary_max > 0 ? Math.round(item.salary_max) : undefined
    const salary: OfferSalary | undefined =
      minSal || maxSal ? { min: minSal, max: maxSal, currency: "USD", period: "ano" } : undefined

    jobs.push({
      externalId: String(item.id),
      title,
      company,
      locationText,
      isRemote: true,
      isInternationalRemote: true,
      modalityHint: "remoto",
      salary,
      rawDescription,
      applyUrl,
      sourceListingUrl: applyUrl,
      datePosted: isoDateOnly(item.date ?? item.epoch),
      language: langInfo.language,
      requiresEnglish: langInfo.requiresEnglish,
      skillsHint: Array.isArray(item.tags) ? item.tags.map(String).slice(0, 12) : undefined,
    })
  }
  return jobs
}

export function parseOmilFeed(raw: string, format: "csv" | "json"): RawAdapterJob[] {
  const rows: Array<Record<string, unknown>> =
    format === "json"
      ? (JSON.parse(raw) as Array<Record<string, unknown>>)
      : (parseCsv(raw, { columns: true, skip_empty_lines: true, trim: true }) as Array<Record<string, unknown>>)

  const jobs: RawAdapterJob[] = []
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    const municipio = String(r.municipio ?? "").trim()
    const responsable = String(r.responsable ?? "").trim()
    const title = String(r.titulo ?? "").trim()
    const company = String(r.empresa ?? municipio).trim()
    const comuna = String(r.comuna ?? municipio).trim()
    const region = String(r.region ?? "").trim()
    const applyUrl = String(r.url_postulacion ?? "").trim()
    if (!municipio || !responsable || !title || !applyUrl) continue

    jobs.push({
      externalId: String(r.id ?? `${municipio}-${i + 1}`),
      title,
      company,
      locationText: [comuna, region, "Chile"].filter(Boolean).join(", "),
      countryCode: "CL",
      isRemote: false,
      rawDescription: String(r.descripcion ?? `${title} en ${municipio} (Responsable OMIL: ${responsable})`),
      applyUrl,
      datePosted: isoDateOnly(r.fecha_publicacion),
      validThrough: isoDateOnly(r.vigencia_hasta),
    })
  }
  return jobs
}

async function fetchBreezy(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const parsed = JSON.parse(res.body!) as unknown
  return {
    status: "ok",
    jobs: parseBreezyPayload(parsed, source.nombre),
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

interface SitemapEntry {
  loc: string
  lastmod?: string
}

function parseSitemapUrls(xml: string): { urls: SitemapEntry[]; childSitemaps: string[] } {
  const urls: SitemapEntry[] = []
  const childSitemaps: string[] = []
  for (const block of extractXmlBlocks(xml, "sitemap")) {
    const loc = extractXmlTag(block, "loc")
    if (loc) childSitemaps.push(loc)
  }
  for (const block of extractXmlBlocks(xml, "url")) {
    const loc = extractXmlTag(block, "loc")
    if (!loc) continue
    const lastmod = extractXmlTag(block, "lastmod") || undefined
    urls.push({ loc, lastmod })
  }
  return { urls, childSitemaps }
}

const CHILE_URL_HINT_RE =
  /(?:[-/]cl[-/]|chile|santiago|antofagasta|concepcion|valparaiso|vina-del-mar|temuco|rancagua|puerto-montt|calama|copiapo|iquique|la-serena|coquimbo|talca|chillan|valdivia|osorno|punta-arenas)/i

async function fetchSitemapDrivenJobs(
  source: SeedSource,
  opts: {
    urlFilter: (u: string) => boolean
    maxPages?: number
    prioritizeChileUrls?: boolean
    parsePage: (html: string, url: string) => RawAdapterJob[]
  },
): Promise<AdapterFetchResult> {
  const maxPages = Math.min(300, opts.maxPages ?? 300)
  const sitemapRes = await politeFetchText(source.endpoint, {
    accept: "application/xml,text/xml",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (sitemapRes.kind !== "ok") {
    return {
      status: sitemapRes.kind === "not_modified" ? "not_modified" : sitemapRes.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: sitemapRes.requestsCount,
      etag: sitemapRes.etag,
      lastModified: sitemapRes.lastModified,
      errorMessage: sitemapRes.reason,
      blockedReason: sitemapRes.kind === "blocked" ? sitemapRes.reason : undefined,
    }
  }

  let requestsCount = sitemapRes.requestsCount
  const parsed = parseSitemapUrls(sitemapRes.body!)
  const candidates = parsed.urls
  if (candidates.length === 0 && parsed.childSitemaps.length > 0) {
    for (const childUrl of parsed.childSitemaps.slice(0, 5)) {
      const childRes = await politeFetchText(childUrl, { accept: "application/xml,text/xml" })
      requestsCount += childRes.requestsCount
      if (childRes.kind === "ok" && childRes.body) {
        candidates.push(...parseSitemapUrls(childRes.body).urls)
      }
    }
  }

  let filtered = candidates.filter((u) => opts.urlFilter(u.loc))
  if (opts.prioritizeChileUrls && filtered.length > maxPages) {
    const chileFirst = filtered.filter((u) => CHILE_URL_HINT_RE.test(u.loc))
    const rest = filtered.filter((u) => !CHILE_URL_HINT_RE.test(u.loc))
    filtered = [...chileFirst, ...rest]
  }
  filtered = filtered.slice(0, maxPages)

  const cache = loadSitemapCache()
  const prevMap = cache.bySource[source.id] ?? {}
  const nextMap: Record<string, SitemapCachedEntry> = {}
  const jobs: RawAdapterJob[] = []
  const nowIso = new Date().toISOString()

  for (const entry of filtered) {
    const cached = prevMap[entry.loc]
    if (cached && entry.lastmod && cached.lastmod === entry.lastmod) {
      nextMap[entry.loc] = cached
      jobs.push(cached.job)
      continue
    }
    const pageRes = await politeFetchText(entry.loc, { accept: "text/html,application/xhtml+xml" })
    requestsCount += pageRes.requestsCount
    if (pageRes.kind !== "ok" || !pageRes.body) continue

    const parsedJobs = opts.parsePage(pageRes.body, entry.loc)
    if (parsedJobs.length > 0) {
      jobs.push(...parsedJobs)
      nextMap[entry.loc] = { lastmod: entry.lastmod, job: parsedJobs[0], cachedAt: nowIso }
    }
  }

  // Avisos ausentes del sitemap salen del cache en la siguiente corrida
  cache.bySource[source.id] = nextMap

  return {
    status: "ok",
    jobs,
    requestsCount,
    etag: sitemapRes.etag,
    lastModified: sitemapRes.lastModified,
  }
}

const CHILE_SAP_REGION_SUFFIX_RE =
  /(?:[-/](?:cl|ta|at|an|rm|bi|vs|co|li|ml|ar|lr|ll|ai|ma|ap|nb))(?:[/?#]|[-/]\d|$)/i

export function isChileSapCsbUrl(url: string, extraPatterns?: string[]): boolean {
  const lower = url.toLowerCase()
  if (CHILE_URL_HINT_RE.test(lower) || CHILE_SAP_REGION_SUFFIX_RE.test(lower)) return true
  if (extraPatterns && extraPatterns.length > 0) {
    for (const pat of extraPatterns) {
      if (pat && lower.includes(pat.toLowerCase())) return true
    }
  }
  return false
}

async function fetchSapCsb(source: SeedSource): Promise<AdapterFetchResult> {
  let host = ""
  try {
    host = new URL(source.endpoint).hostname.toLowerCase()
    if (host.endsWith("successfactors.com")) {
      return {
        status: "blocked",
        jobs: [],
        requestsCount: 0,
        blockedReason: "successfactors.com tiene robots Disallow: /; solo se permite SAP CSB en dominio propio",
      }
    }
  } catch {
    return { status: "error", jobs: [], requestsCount: 0, errorMessage: "Endpoint inválido" }
  }

  // v8 §4.2: filtrar URLs del sitemap por señales de Chile ANTES de aplicar el tope de 300 páginas
  const isClHost = host.endsWith(".cl")
  return fetchSitemapDrivenJobs(source, {
    urlFilter: (u) => {
      if (!u.includes("/job/")) return false
      return isChileSapCsbUrl(u, source.chileUrlPatterns) || isClHost
    },
    maxPages: 300,
    prioritizeChileUrls: true,
    parsePage: (html, url) => parseMicrodataJobPostings(html, url, source.nombre),
  })
}

async function fetchGenoma(source: SeedSource): Promise<AdapterFetchResult> {
  const prefix = source.prefixFilter ?? ""
  return fetchSitemapDrivenJobs(source, {
    urlFilter: (u) => (prefix ? u.includes(prefix) : true),
    maxPages: 300,
    parsePage: (html, url) => mapJsonLdPostings(extractJsonLdPostings(html), url, source.nombre),
  })
}

async function fetchGupy(source: SeedSource): Promise<AdapterFetchResult> {
  return fetchSitemapDrivenJobs(source, {
    urlFilter: (u) => /\/jobs\/\d+/i.test(u) || /\/job\//i.test(u),
    maxPages: 300,
    parsePage: (html, url) => mapJsonLdPostings(extractJsonLdPostings(html), url, source.nombre),
  })
}

async function fetchCrawler(source: SeedSource): Promise<AdapterFetchResult> {
  const isSitemap = /\.xml(?:\?|$)/i.test(source.endpoint)
  if (isSitemap) {
    return fetchSitemapDrivenJobs(source, {
      urlFilter: (u) => /\/(job|jobs|empleo|empleos|vacante|vacantes|career|careers|oferta|ofertas)\b/i.test(u),
      maxPages: 300,
      prioritizeChileUrls: true,
      parsePage: (html, url) => parseMicrodataJobPostings(html, url, source.nombre),
    })
  }

  // Intentar sitemap del dominio si el endpoint es pagina de empleos
  try {
    const origin = new URL(source.endpoint).origin
    const sitemapUrl = `${origin}/sitemap.xml`
    const sitemapTry = await politeFetchText(sitemapUrl, { accept: "application/xml,text/xml" })
    if (sitemapTry.kind === "ok" && sitemapTry.body) {
      const parsed = parseSitemapUrls(sitemapTry.body)
      const jobUrls = parsed.urls.filter((u) =>
        /\/(job|jobs|empleo|empleos|vacante|vacantes|oferta|ofertas)\b/i.test(u.loc),
      )
      if (jobUrls.length > 0) {
        return fetchSitemapDrivenJobs(
          { ...source, endpoint: sitemapUrl },
          {
            urlFilter: (u) => /\/(job|jobs|empleo|empleos|vacante|vacantes|oferta|ofertas)\b/i.test(u),
            maxPages: 300,
            prioritizeChileUrls: true,
            parsePage: (html, url) => parseMicrodataJobPostings(html, url, source.nombre),
          },
        )
      }
    }
  } catch {
    // Continuar con lectura directa de la URL
  }

  const res = await politeFetchText(source.endpoint, {
    accept: "text/html,application/xhtml+xml",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }

  const jobs = parseMicrodataJobPostings(res.body!, source.endpoint, source.nombre)
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

export interface HimalayasFetchDeps {
  paginate?: boolean
  apiKey?: string
  maxPages?: number
  bypassCache?: boolean
  fetchJson?: (url: string, headers: Record<string, string>) => Promise<{ ok: boolean; status: number; data?: unknown }>
  checkRobots?: (url: string) => Promise<{ allowed: boolean }>
}

export async function fetchHimalayas(deps: HimalayasFetchDeps = {}): Promise<AdapterFetchResult> {
  const cache = loadSitemapCache()
  const minIntervalMin = Math.max(15, Number(process.env.HIMALAYAS_MIN_INTERVAL_MINUTES ?? 360))
  if (!deps.bypassCache && cache.himalayasCache?.fetchedAt) {
    const ageMs = Date.now() - Date.parse(cache.himalayasCache.fetchedAt)
    if (Number.isFinite(ageMs) && ageMs < minIntervalMin * 60_000 && cache.himalayasCache.jobs.length > 0) {
      return {
        status: "ok",
        jobs: cache.himalayasCache.jobs,
        requestsCount: 0,
      }
    }
  }

  const paginateEnabled = deps.paginate ?? process.env.HIMALAYAS_PAGINATE === "on"
  const apiKey = (deps.apiKey ?? process.env.HIMALAYAS_API_KEY)?.trim()
  const maxPages = Math.max(1, Math.min(300, deps.maxPages ?? Number(process.env.HIMALAYAS_MAX_PAGES ?? 160)))

  const headers: Record<string, string> = {
    "User-Agent": getBotUserAgent(),
    Accept: "application/json",
  }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  const runFetch =
    deps.fetchJson ??
    (async (targetUrl: string, hdrs: Record<string, string>) => {
      const res = await withHostPoliteness(targetUrl, () =>
        fetch(targetUrl, { headers: hdrs, redirect: "follow", signal: AbortSignal.timeout(15_000) }),
      )
      if (!res.ok) return { ok: false, status: res.status }
      return { ok: true, status: res.status, data: await res.json() }
    })

  const runRobots = deps.checkRobots ?? checkRobotsPolicy

  const seenGuids = new Set<string>()
  const collected: RawAdapterJob[] = []
  let requestsCount = 0

  if (paginateEnabled && apiKey) {
    // v8 §3.1: con HIMALAYAS_PAGINATE=on y HIMALAYAS_API_KEY presente, paginar /jobs/api/search?country=CL&ai_training=hide&page=N
    let totalCount = Number.POSITIVE_INFINITY
    let pageSize = 20
    for (let page = 1; page <= maxPages; page++) {
      if ((page - 1) * pageSize >= totalCount) break
      const url = `https://himalayas.app/jobs/api/search?country=CL&ai_training=hide&page=${page}`
      const res = await runFetch(url, headers)
      requestsCount++
      if (!res.ok || !res.data) break
      const payload = res.data as {
        jobs?: Array<Record<string, unknown>>
        totalCount?: number
        limit?: number
      }
      if (typeof payload.totalCount === "number" && payload.totalCount >= 0) {
        totalCount = payload.totalCount
      }
      if (typeof payload.limit === "number" && payload.limit > 0) {
        pageSize = payload.limit
      }
      const rawJobs = payload.jobs ?? []
      if (rawJobs.length === 0) break
      for (const job of parseHimalayasPayload(payload)) {
        const key = job.sourceListingUrl || job.externalId
        if (seenGuids.has(key)) continue
        seenGuids.add(key)
        collected.push(job)
      }
    }
  } else {
    // v8 §3.2: con off se elimina el recorrido obsoleto por offset (/jobs/api?offset=...); solo search permitido por robots
    const searchUrls = [
      "https://himalayas.app/jobs/api/search?country=CL&exclude_worldwide=true&ai_training=hide",
      "https://himalayas.app/jobs/api/search?country=CL&ai_training=hide",
    ]
    for (const rawUrl of searchUrls) {
      const robots = await runRobots(rawUrl)
      if (!robots.allowed) continue
      const res = await runFetch(rawUrl, headers)
      requestsCount++
      if (!res.ok || !res.data) continue
      for (const job of parseHimalayasPayload(res.data)) {
        const key = job.sourceListingUrl || job.externalId
        if (seenGuids.has(key)) continue
        seenGuids.add(key)
        collected.push(job)
      }
    }
  }

  if (!deps.bypassCache && collected.length > 0) {
    cache.himalayasCache = { fetchedAt: new Date().toISOString(), jobs: collected }
  }

  return {
    status: "ok",
    jobs: collected,
    requestsCount,
  }
}

async function fetchRemoteOk(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint || "https://remoteok.com/api", {
    accept: "application/json",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    if (res.networkError) {
      return {
        status: "not_modified",
        jobs: [],
        requestsCount: res.requestsCount,
        transientSkip: true,
        warning: res.reason ?? "Error de red en robots.txt; se reintentará en la siguiente corrida",
      }
    }
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  const parsed = JSON.parse(res.body!) as unknown
  return {
    status: "ok",
    jobs: parseRemoteOkPayload(parsed),
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchGatedSource(source: SeedSource): Promise<AdapterFetchResult> {
  const envName = source.envSwitch
  if (!envName || process.env[envName] !== "on") {
    return {
      status: "blocked",
      jobs: [],
      requestsCount: 0,
      blockedReason: `Esperando permiso (${envName || source.ats}=off)`,
    }
  }

  if (source.ats === "omil") {
    const feedPath = process.env.OMIL_FEED_PATH?.trim()
    if (!feedPath) {
      return { status: "error", jobs: [], requestsCount: 0, errorMessage: "OMIL_FEED_PATH no configurado" }
    }
    const absPath = resolve(process.cwd(), feedPath)
    if (!existsSync(absPath)) {
      return { status: "error", jobs: [], requestsCount: 0, errorMessage: `No existe ${feedPath}` }
    }
    const raw = readFileSync(absPath, "utf8")
    const format = absPath.toLowerCase().endsWith(".json") ? "json" : "csv"
    return { status: "ok", jobs: parseOmilFeed(raw, format), requestsCount: 0 }
  }

  return {
    status: "blocked",
    jobs: [],
    requestsCount: 0,
    blockedReason: `Conector ${source.ats} requiere autorización escrita activa`,
  }
}

export function cleanZohoManpowerTitle(rawTitle: string): {
  title: string
  locationText: string
} {
  const clean = stripHtml(rawTitle).replace(/\s+/g, " ").trim()
  // Formato típico Manpower/Zoho: "Operador de Grúa - Santiago - Región Metropolitana - S012345" o "- S012345"
  const codeStripped = clean.replace(/\s*[-–]\s*S0\d{3,8}\b.*$/i, "").trim()
  const parts = codeStripped.split(/\s*[-–]\s*/).filter(Boolean)
  if (parts.length >= 3) {
    const possibleRegion = parts[parts.length - 1]
    const possibleCity = parts[parts.length - 2]
    if (/(?:regi[oó]n|chile|santiago|antofagasta|valpara[ií]so|concepci[oó]n|temuco|rancagua|copiap[oó]|iquique|calama|la serena|puerto montt|talca|chill[aá]n|valdivia|osorno|punta arenas|metropolitana)/i.test(`${possibleCity} ${possibleRegion}`)) {
      return {
        title: parts.slice(0, -2).join(" - ").trim() || codeStripped,
        locationText: `${possibleCity}, ${possibleRegion}, Chile`,
      }
    }
  } else if (parts.length === 2) {
    const possibleLoc = parts[1]
    if (/(?:regi[oó]n|chile|santiago|antofagasta|valpara[ií]so|concepci[oó]n|temuco|rancagua|copiap[oó]|iquique|calama|la serena|puerto montt|talca|chill[aá]n|valdivia|osorno|punta arenas|metropolitana)/i.test(possibleLoc)) {
      return {
        title: parts[0].trim() || codeStripped,
        locationText: `${possibleLoc}, Chile`,
      }
    }
  }
  return { title: codeStripped || clean, locationText: "Chile" }
}

export function parseZohoRecruitPortalHtml(
  html: string,
  portalUrl: string,
  sourceNombre: string,
): RawAdapterJob[] {
  const origin = new URL(portalUrl).origin
  const seen = new Set<string>()
  const jobs: RawAdapterJob[] = []

  // 1) Intentar JSON-LD si existe
  const jsonLdJobs = mapJsonLdPostings(extractJsonLdPostings(html), portalUrl, sourceNombre)
  for (const j of jsonLdJobs) {
    const norm = cleanZohoManpowerTitle(j.title)
    jobs.push({
      ...j,
      title: norm.title,
      locationText: j.locationText || norm.locationText,
      clientCompanyDeclared: false,
    })
    seen.add(j.applyUrl)
  }
  if (jobs.length > 0) return jobs

  // 2) Enlaces estándar de Zoho Recruit a ViewJob.na
  const linkRe = /<a\b[^>]*href=["']([^"']*ViewJob\.na[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi
  let m: RegExpExecArray | null
  while ((m = linkRe.exec(html)) !== null) {
    const rawHref = decodeHtmlEntitiesBasic(m[1]).trim()
    const rawTitle = decodeHtmlEntitiesBasic(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()
    if (!rawHref || !rawTitle || rawTitle.length < 3) continue
    let absUrl = rawHref
    try {
      absUrl = new URL(rawHref, origin).toString()
    } catch {
      continue
    }
    if (seen.has(absUrl)) continue
    seen.add(absUrl)

    const idMatch = /[?&](?:digest|id)=([^&]+)/i.exec(absUrl)
    const externalId = (idMatch?.[1] ?? absUrl.split("/").pop() ?? String(jobs.length + 1)).slice(0, 100)
    const { title, locationText } = cleanZohoManpowerTitle(rawTitle)

    jobs.push({
      externalId,
      title,
      company: sourceNombre,
      clientCompanyDeclared: false,
      locationText,
      countryCode: "CL",
      isRemote: /remot/i.test(rawTitle),
      rawDescription: `${title} · ${sourceNombre} (${locationText})`,
      applyUrl: absUrl,
    })
  }

  return jobs
}

async function fetchZohoRecruit(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "text/html,application/xhtml+xml",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  return {
    status: "ok",
    jobs: parseZohoRecruitPortalHtml(res.body!, source.endpoint, source.nombre),
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

function addDaysIsoStr(dateIso: string, days: number): string {
  const ms = Date.parse(`${dateIso}T12:00:00Z`)
  if (!Number.isFinite(ms)) return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10)
}

export function parseAdpCsv(csvRaw: string, opts: { now?: Date } = {}): RawAdapterJob[] {
  const now = opts.now ?? new Date()
  const cutoffMs = now.getTime() - 60 * 86_400_000
  const todayIso = SANTIAGO_DAY_FMT.format(now)
  const cleanCsv = csvRaw.replace(/^\uFEFF/, "")
  const firstLine = cleanCsv.split(/\r?\n/, 1)[0] ?? ""
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ","

  const rows = parseCsv(cleanCsv, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    delimiter,
    relax_column_count: true,
  }) as Array<Record<string, string>>

  const licenseNote = process.env.ADP_DATASET_LICENSE?.trim() || "CC BY-SA 4.0 (Servicio Civil, datos abiertos)"
  const jobs: RawAdapterJob[] = []
  const seenIds = new Set<string>()

  for (const r of rows) {
    const concurso = String(r["Concurso"] ?? r["concurso"] ?? "").trim()
    const cargo = String(r["Nombre Cargo"] ?? r["nombre_cargo"] ?? r["Cargo"] ?? "").trim()
    const servicio = String(r["Servicio"] ?? r["servicio"] ?? "").trim()
    const ministerio = String(r["Ministerio"] ?? r["ministerio"] ?? "").trim()
    const region = String(r["Región del Cargo"] ?? r["Region del Cargo"] ?? r["region"] ?? "").trim()
    const fechaRaw = String(r["Fecha Convocatoria"] ?? r["fecha_convocatoria"] ?? "").trim()
    const fechaCierreRaw = String(r["Fecha Cierre"] ?? r["fecha_cierre"] ?? "").trim()

    if (!concurso || !cargo || !servicio) continue
    const datePosted = isoDateOnly(fechaRaw)
    if (!datePosted) continue
    const postedMs = Date.parse(`${datePosted}T12:00:00Z`)
    if (!Number.isFinite(postedMs) || postedMs < cutoffMs) continue

    const validThrough = isoDateOnly(fechaCierreRaw) || addDaysIsoStr(datePosted, 30)
    if (validThrough < todayIso) continue

    const extId = `adp-${concurso}`.slice(0, 100)
    if (seenIds.has(extId)) continue
    seenIds.add(extId)

    const locationText = region ? `${region.replace(/\s+/g, " ")}, Chile` : "Chile"
    const desc = [
      `Cargo de Alta Dirección Pública: ${cargo}.`,
      `Servicio: ${servicio}${ministerio ? ` · Ministerio: ${ministerio}` : ""}.`,
      `Concurso N° ${concurso}. Fuente: Servicio Civil, datos abiertos (${licenseNote}).`,
    ].join(" ")

    jobs.push({
      externalId: extId,
      title: cargo,
      company: servicio,
      locationText,
      countryCode: "CL",
      isRemote: false,
      modalityHint: "presencial",
      rawDescription: desc,
      applyUrl: `https://www.empleospublicos.cl/?concurso=${encodeURIComponent(concurso)}`,
      datePosted,
      validThrough,
    })
  }
  return jobs
}

async function fetchAdpCsv(source: SeedSource): Promise<AdapterFetchResult> {
  const res = await politeFetchText(source.endpoint, {
    accept: "text/csv,text/plain,*/*",
    etag: source.etag,
    lastModified: source.lastModified,
  })
  if (res.kind !== "ok") {
    return {
      status: res.kind === "not_modified" ? "not_modified" : res.kind === "blocked" ? "blocked" : "error",
      jobs: [],
      requestsCount: res.requestsCount,
      etag: res.etag,
      lastModified: res.lastModified,
      errorMessage: res.reason,
      blockedReason: res.kind === "blocked" ? res.reason : undefined,
    }
  }
  return {
    status: "ok",
    jobs: parseAdpCsv(res.body!),
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
}

async function fetchBukAuthorized(source: SeedSource): Promise<AdapterFetchResult> {
  if (!source.authHeaderValue) {
    return {
      status: "blocked",
      jobs: [],
      requestsCount: 0,
      blockedReason: "Buk requiere API key autorizada en /empresas/conectar",
    }
  }
  const subdomain = (() => {
    try {
      return new URL(source.endpoint).hostname.split(".")[0] || "empresa"
    } catch {
      return "empresa"
    }
  })()
  const res = await withHostPoliteness(source.endpoint, () =>
    fetch(source.endpoint, {
      method: "GET",
      headers: {
        "User-Agent": getBotUserAgent(),
        Accept: "application/json",
        [source.authHeaderName || "auth_token"]: source.authHeaderValue!,
      },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    }),
  )
  if (!res.ok) {
    return {
      status: res.status === 401 || res.status === 403 ? "blocked" : "error",
      jobs: [],
      requestsCount: 1,
      errorMessage: `Buk respondió HTTP ${res.status}`,
      blockedReason: res.status === 401 || res.status === 403 ? `Buk HTTP ${res.status}` : undefined,
    }
  }
  const payload = (await res.json()) as unknown
  const items = parseBukSelectionProcesses(payload, subdomain)
  const jobs: RawAdapterJob[] = items.map((item) => ({
    externalId: item.id,
    title: item.title,
    company: source.nombre,
    locationText: item.location || "Chile",
    countryCode: "CL",
    isRemote: /remot/i.test(item.location ?? ""),
    rawDescription: `${item.title} · ${source.nombre}`,
    applyUrl: item.url,
    datePosted: item.datePosted,
  }))
  return { status: "ok", jobs, requestsCount: 1 }
}

export async function fetchFromSourceAdapter(source: SeedSource): Promise<AdapterFetchResult> {
  const ats = source.ats.toLowerCase()
  try {
    switch (ats) {
      case "greenhouse":
        return await fetchGreenhouse(source)
      case "lever":
        return await fetchLever(source)
      case "ashby":
        return await fetchAshby(source)
      case "teamtailor":
        return await fetchTeamtailor(source)
      case "workable":
        return await fetchWorkable(source)
      case "recruitee":
        return await fetchRecruitee(source)
      case "personio":
        return await fetchPersonio(source)
      case "bamboohr":
        return await fetchBambooHr(source)
      case "breezy":
        return await fetchBreezy(source)
      case "sap-csb":
        return await fetchSapCsb(source)
      case "genoma":
        return await fetchGenoma(source)
      case "gupy":
        return await fetchGupy(source)
      case "zoho_recruit":
        return await fetchZohoRecruit(source)
      case "adp_csv":
        return await fetchAdpCsv(source)
      case "buk":
        return await fetchBukAuthorized(source)
      case "getonboard":
        return await fetchGetOnBoard(source)
      case "jobicy":
        return await fetchJobicy(source)
      case "himalayas":
        return await fetchHimalayas()
      case "remoteok":
        return await fetchRemoteOk(source)
      case "empleos-publicos":
      case "bne-sence":
      case "omil":
      case "workday":
      case "eightfold":
        return await fetchGatedSource(source)
      case "crawler":
        return await fetchCrawler(source)
      default:
        return {
          status: "error",
          jobs: [],
          requestsCount: 0,
          errorMessage: `Adaptador no soportado: ${source.ats}`,
        }
    }
  } catch (err) {
    return {
      status: "error",
      jobs: [],
      requestsCount: 0,
      errorMessage: err instanceof Error ? err.message : String(err),
    }
  }
}

import { stripHtml } from "./pii"
import { checkRobotsPolicy, getBotUserAgent, withHostPoliteness } from "./robots"
import type { AdapterFetchResult, RawAdapterJob, SeedSource } from "./types"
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
  requestsCount: number
}

async function politeFetchText(
  url: string,
  opts: { accept?: string; etag?: string | null; lastModified?: string | null } = {},
): Promise<PoliteResponse> {
  const robots = await checkRobotsPolicy(url)
  if (!robots.allowed) {
    return {
      kind: robots.skipHostForRun ? "error" : "blocked",
      status: 0,
      reason: robots.reason ?? "Bloqueado por robots.txt",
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

    const body = await res.text()
    if (body.length > MAX_RESPONSE_BYTES) {
      return {
        kind: "error",
        status: res.status,
        reason: `Respuesta excede ${MAX_RESPONSE_BYTES} bytes`,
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
    const parsed = Date.parse(raw.trim())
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
  const res = await politeFetchText(url.toString(), {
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
  const items = extractXmlBlocks(res.body!, "item")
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
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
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

    const companyData = (attrs.company as { data?: { attributes?: { name?: string; logo?: string } } } | undefined)
      ?.data?.attributes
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

async function fetchGetOnBoard(source: SeedSource): Promise<AdapterFetchResult> {
  const baseEndpoint =
    source.endpoint || "https://www.getonbrd.com/api/v0/search/jobs?country_code=CL&per_page=100"
  const url = new URL(baseEndpoint)
  if (!url.searchParams.has("expand")) {
    url.searchParams.set(
      "expand",
      JSON.stringify(["company", "modality", "seniority", "location_cities", "location_regions"]),
    )
  }
  const res = await politeFetchText(url.toString(), {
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
  const data = JSON.parse(res.body!) as { data?: Array<Record<string, unknown>> }
  const jobs = parseGetOnBoardPayload(data)
  return {
    status: "ok",
    jobs,
    requestsCount: res.requestsCount,
    etag: res.etag,
    lastModified: res.lastModified,
  }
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

async function fetchCrawler(source: SeedSource): Promise<AdapterFetchResult> {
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

  const html = res.body!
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

  const jobs: RawAdapterJob[] = []
  for (let i = 0; i < postings.length; i++) {
    const p = postings[i]
    const title = String(p.title ?? "").trim()
    const applyUrl = String(p.url ?? source.endpoint).trim()
    if (!title || !applyUrl) continue

    const org = (p.hiringOrganization ?? {}) as { name?: string }
    const loc = p.jobLocation as { address?: { addressLocality?: string; addressRegion?: string; addressCountry?: string } } | undefined
    const addr = loc?.address
    const locationText = [addr?.addressLocality, addr?.addressRegion, addr?.addressCountry].filter(Boolean).join(", ")
    const isRemote = String(p.jobLocationType ?? "").toUpperCase() === "TELECOMMUTE"
    const id = String((p.identifier as { value?: string } | undefined)?.value ?? `${i + 1}`)

    jobs.push({
      externalId: id,
      title,
      company: org.name?.trim() || source.nombre,
      locationText,
      countryCode: addr?.addressCountry,
      isRemote,
      modalityHint: mapModality(locationText, isRemote),
      scheduleHint: mapSchedule(String(p.employmentType ?? "")),
      rawDescription: String(p.description ?? ""),
      applyUrl,
      datePosted: isoDateOnly(p.datePosted),
      validThrough: isoDateOnly(p.validThrough),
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
      case "getonboard":
        return await fetchGetOnBoard(source)
      case "jobicy":
        return await fetchJobicy(source)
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

import "server-only"

import fs from "node:fs/promises"
import path from "node:path"
import { z } from "zod"
import { cargos, getRegion, regions } from "@/lib/data/official"
import {
  availabilitySchema,
  contracts,
  httpsUrl,
  jobicyIdPattern,
  offerSchema,
  schedules,
  type CatalogOffer,
  type JobAvailability,
} from "./catalog-model"
import {
  cargoForTitle,
  codeForTitle,
  detectSkills,
  listUnique,
  plainText,
  publishDay,
  sanitizeOffer,
  slugifyCompany,
  sourceLink,
} from "./catalog-normalize"
import { normalizeText } from "./match"
import { applyScamFilterToOffer } from "./scam-filter"
import { buildAtsEndpoint, fetchActiveAtsFeedsFromDb } from "./ats-connections"

export interface CatalogConnector {
  source: CatalogOffer["source"]
  load: () => Promise<CatalogOffer[]>
}

export const PROHIBITED_HOSTS_RE =
  /(?:^|\.)(?:computrabajo\.[a-z.]+|laborum\.[a-z.]+|chiletrabajos\.[a-z.]+|trabajando\.[a-z.]+|indeed\.[a-z.]+|linkedin\.[a-z.]+|jooble\.[a-z.]+|jobrapido\.[a-z.]+|opcionempleo\.[a-z.]+|glassdoor\.[a-z.]+|trabajo\.org|jobgether\.[a-z.]+)$/i

export function isProhibitedDomain(hostOrUrl: string): boolean {
  const raw = hostOrUrl.trim()
  if (!raw) return false
  let host = raw.toLowerCase()
  if (raw.includes("://")) {
    try {
      host = new URL(raw).hostname.toLowerCase()
    } catch {
      return false
    }
  }
  return PROHIBITED_HOSTS_RE.test(host)
}

export const jobicySource = { id: "jobicy", name: "Jobicy", terms: "https://jobicy.com/jobs-rss-feed#fair-use", aggregates: true }
const curatedSource = { id: "miapoyo", name: "Empresas verificadas MiApoyo", terms: "https://miapoyo.cl/fuentes", aggregates: false }
const snapshotSource = { id: "snapshot-catalogo", name: "Catálogo verificado MiApoyo", terms: "https://miapoyo.cl/fuentes", aggregates: true }
const publicJobsSource = { id: "ats-publicos", name: "Portales oficiales de empresas", terms: "https://miapoyo.cl/fuentes", aggregates: true }

const tax = cargos.map((cargo) => ({ slug: cargo.slug, name: cargo.name, synonyms: cargo.synonyms, ciuoCode: cargo.ciuo.code }))
const jobicyPage = z.object({ jobs: z.array(z.unknown()).max(100), nextCursor: z.string().max(600).nullable().optional() })
const jobicyItem = z.object({
  id: z.number().int().positive(),
  url: z.string(), jobTitle: z.string(), companyName: z.string(),
  jobGeo: z.string(), jobLevel: z.string().optional(), jobType: z.array(z.string()).optional(),
  jobExcerpt: z.string().optional(), jobDescription: z.string().optional(),
  pubDate: z.string(), salaryMin: z.number().optional(), salaryMax: z.number().optional(),
  salaryCurrency: z.string().optional(), salaryPeriod: z.string().optional(),
})

const levels: Record<string, CatalogOffer["seniority"]> = { junior: "inicial", entry: "inicial", middle: "intermedia", mid: "intermedia", senior: "avanzada", lead: "avanzada" }
const periods: Record<string, "mes" | "ano" | "hora" | "dia" | "semana"> = {
  monthly: "mes", month: "mes", yearly: "ano", annual: "ano", annually: "ano", year: "ano",
  hourly: "hora", hour: "hora", daily: "dia", day: "dia", weekly: "semana", week: "semana",
}

function requirementSections(description: string) {
  let section: "required" | "preferred" | "other" = "other"
  const parts = { required: [] as string[], preferred: [] as string[] }
  for (const line of description.split("\n")) {
    const heading = /^(?:[•*–-]\s*)?([^:\n]{2,75}):\s*(.*)$/.exec(line)
    const title = (heading?.[1] ?? line).toLowerCase().trim()
    if (/^(?:minimum (?:requirements|qualifications)|requirements|what (?:you bring|you.ll bring|you need|we are looking for(?: in you)?|we.re looking for(?: in you)?)|must.haves?|requisitos(?: mínimos| obligatorios)?)(?:\s+for .*)?$/.test(title)) section = "required"
    else if (/^(?:nice.to.haves?(?: skills)?|preferred(?: qualifications| requirements| skills)?|bonus(?: points)?|deseables?|requisitos deseables)$/.test(title)) section = "preferred"
    else if (/^(?:about (?:you|us|the role)|responsibilities|benefits|what (?:we offer(?: colleagues)?|you.ll do)|beneficios|responsabilidades|this role entails|compensation)$/.test(title)) section = "other"
    else {
      if (section !== "other") parts[section].push(line)
      continue
    }
    if (section !== "other" && heading?.[2]) parts[section].push(heading[2])
  }
  const required = parts.required.filter((line) => !/\b(?:or|o|prefer(?:ably|red)|deseable|either|any of|(?:at least )?one of|al menos un[oa] de)\b/i.test(line))
  return { required: required.join("\n"), preferred: parts.preferred.join("\n") }
}

export function normalizeJobicy(value: unknown) {
  const parsed = jobicyItem.safeParse(value)
  if (!parsed.success) return null
  const job = parsed.data
  // El filtro LATAM del proveedor también devuelve países individuales. La elegibilidad viene de jobGeo.
  const geo = job.jobGeo.split(/[,;|/]+/).map((part) => part.trim().toLowerCase())
  if (!geo.some((part) => ["chile", "latam", "latin america", "latin america and caribbean", "anywhere", "worldwide"].includes(part))) return null
  const url = sourceLink(job.url, ["jobicy.com", "www.jobicy.com"])
  const date = publishDay(job.pubDate)
  if (!url || !date || !new URL(url).pathname.startsWith("/jobs/")) return null

  const title = plainText(job.jobTitle).slice(0, 180)
  const company = plainText(job.companyName).slice(0, 160)
  const rawDescription = plainText((job.jobDescription ?? job.jobExcerpt ?? "").slice(0, 45_000))
  const sections = requirementSections(rawDescription)
  const requiredSkills = detectSkills(sections.required)
  const preferredSkills = detectSkills(sections.preferred).filter((skill) => !requiredSkills.includes(skill))
  const skills = listUnique([...requiredSkills, ...preferredSkills, ...detectSkills(rawDescription)]).slice(0, 24)
  const match = /\b(\d{1,2})(?:\s*[-–]\s*\d{1,2}|\+)?\s+(?:(?:years?|años?)(?:\s+(?:of|de))?)\s+(?:(?:relevant|professional|work|demonstrated|hands-on)\s+){0,2}(?:experience|experiencia)\b/i.exec(sections.required)
  const cargo = cargoForTitle(title, tax)
  const kind = (job.jobType ?? []).map((item) => item.toLowerCase().replace(/[\s-]+/g, " "))
  const schedule = kind.includes("full time") ? "completa" : kind.includes("part time") ? "parcial" : kind.includes("internship") ? "practica" : undefined
  const contract = kind.includes("contract") ? "contrato" : kind.includes("freelance") ? "freelance" : kind.includes("temporary") ? "temporal" : undefined
  const period = periods[job.salaryPeriod?.toLowerCase() ?? ""]
  const salary = period && job.salaryCurrency ? offerSchema.shape.salary.safeParse({
    min: job.salaryMin || undefined, max: job.salaryMax || undefined, currency: job.salaryCurrency.toUpperCase(), period,
  }) : null
  const coverage = geo.includes("anywhere") || geo.includes("worldwide") ? "Todo el mundo" : geo.includes("chile") ? "Chile incluido" : "Latinoamérica"
  return sanitizeOffer({
    id: "jobicy:" + job.id, title, company, cargoSlug: cargo?.slug, ciuoCode: cargo?.ciuoCode ?? codeForTitle(title),
    modality: "remoto", coverage, schedule, contract, salary: salary?.success ? salary.data : undefined,
    minYears: match && Number(match[1]) <= 40 ? Number(match[1]) : undefined,
    seniority: levels[job.jobLevel?.toLowerCase() ?? ""], skills, requiredSkills, preferredSkills, description: rawDescription.slice(0, 5500),
    datePosted: date, url, source: jobicySource,
    language: "en",
    isInternationalRemote: true,
    fullDescriptionAllowed: true,
    lastVerifiedAt: new Date().toISOString(),
    employerSlug: slugifyCompany(company),
  })
}

class FeedError extends Error {
  constructor(public retryAt: number) {
    super("Fuente temporalmente no disponible")
  }
}

const retrySchedule = new Map<string, number>()

async function fetchJson(url: string) {
  const endpoint = new URL(url)
  const blockedUntil = retrySchedule.get(endpoint.host) ?? 0
  if (blockedUntil > Date.now()) throw new FeedError(blockedUntil)
  const response = await fetch(endpoint, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(9000), headers: { Accept: "application/json" } })
  if (!response.ok) {
    const value = response.headers.get("Retry-After") ?? ""
    const time = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value)
    const retryAt = time > Date.now() ? time : Date.now() + 300_000
    retrySchedule.set(endpoint.host, retryAt)
    throw new FeedError(retryAt)
  }
  if (!response.headers.get("content-type")?.includes("json")) throw new FeedError(Date.now() + 300_000)
  const raw = await response.text()
  if (raw.length > 5_000_000) throw new FeedError(Date.now() + 300_000)
  return JSON.parse(raw) as unknown
}

const jobicyStatusPayload = z.object({ jobs: z.array(z.object({ id: z.number().int().positive(), status: availabilitySchema })).max(100) })
const jobicyAvailability = new Map<string, { value: JobAvailability; until: number }>()

export async function checkJobicyAvailability(ids: string[]) {
  const requested = [...new Set(ids.filter((id) => jobicyIdPattern.test(id)))].slice(0, 100)
  const now = Date.now()
  for (const [id, item] of jobicyAvailability) if (item.until <= now) jobicyAvailability.delete(id)
  const missing = requested.filter((id) => !jobicyAvailability.has(id))
  if (missing.length) {
    const endpoint = new URL("https://jobicy.com/api/jobs/status")
    endpoint.searchParams.set("ids", missing.map((id) => id.slice(7)).join(","))
    const response = jobicyStatusPayload.parse(await fetchJson(endpoint.href))
    const received = new Map(response.jobs.map(({ id, status }) => ["jobicy:" + id, status]))
    for (const id of missing) {
      const value = received.get(id) ?? "unknown"
      jobicyAvailability.set(id, { value, until: Date.now() + 60 * 60_000 })
    }
  }
  return Object.fromEntries(requested.map((id) => [id, jobicyAvailability.get(id)?.value ?? "unknown"]))
}

const jobicy: CatalogConnector = {
  source: jobicySource,
  async load() {
    const offers: CatalogOffer[] = []
    const endpoint = new URL("https://jobicy.com/api/jobs?count=100&geo=latam")
    for (let page = 0; page < 2; page++) {
      if (page) await new Promise((resolve) => setTimeout(resolve, 1100))
      let result: z.output<typeof jobicyPage>
      try {
        result = jobicyPage.parse(await fetchJson(endpoint.href))
      } catch (error) {
        if (page === 0) throw error
        break
      }
      offers.push(...result.jobs.map(normalizeJobicy).filter((offer) => offer !== null))
      if (!result.nextCursor) break
      endpoint.searchParams.set("cursor", result.nextCursor)
    }
    const verified: CatalogOffer[] = []
    for (let offset = 0; offset < offers.length; offset += 100) {
      const batch = offers.slice(offset, offset + 100)
      const states = await checkJobicyAvailability(batch.map(({ id }) => id)).catch(() => null)
      for (const offer of batch) {
        if (states?.[offer.id] === "closed" || states?.[offer.id] === "unknown") continue
        verified.push({ ...offer, availability: states?.[offer.id] ?? "unknown" })
      }
    }
    return verified
  },
}

const getonboardHosts = /(?:^|\.)(?:getonbrd\.com|getonboard\.com)$/i
const atsAdapters = [
  "json",
  "greenhouse",
  "lever",
  "ashby",
  "workable",
  "smartrecruiters",
  "teamtailor",
  "bamboohr",
  "buk",
  "getonboard",
] as const
type AtsAdapter = (typeof atsAdapters)[number]

const eligibleHost = z.string().toLowerCase().regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/)
  .refine((host) => !isProhibitedDomain(host) && !host.endsWith(".local") && !/^\d+(?:\.\d+){3}$/.test(host))

const connectorConfig = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,40}$/).refine((id) => id !== "jobicy"),
  name: z.string().trim().min(1).max(80),
  adapter: z.enum(atsAdapters).optional(),
  companyName: z.string().trim().min(1).max(160).optional(),
  endpoint: z.string().max(700),
  feedHost: eligibleHost,
  applyHosts: z.array(eligibleHost).min(1).max(20),
  terms: z.string().max(700).refine((url) => Boolean(httpsUrl(url))),
  approvedAt: z.iso.date(),
  // El acta debe cubrir visualización, adaptación de CV y avisos dentro de MiApoyo.
  permission: z.literal("catalogo-calce-alertas-cv"),
  aggregates: z.boolean(),
  fullDescriptionAllowed: z.boolean().optional(),
}).refine((config) => {
  if (!sourceLink(config.endpoint, [config.feedHost])) return false
  if (config.adapter !== "getonboard" && ([config.feedHost, ...config.applyHosts].some((h) => getonboardHosts.test(h)))) {
    return false
  }
  return true
})

const suppliedJob = offerSchema.omit({ id: true, source: true }).extend({ id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/) })

function inferRegionSlug(locationText: string | undefined): string | undefined {
  if (!locationText) return undefined
  const norm = normalizeText(locationText)
  if (norm.includes("santiago") || norm.includes("metropolitana")) return "metropolitana"
  if (norm.includes("valparaiso") || norm.includes("vina del mar")) return "valparaiso"
  if (norm.includes("concepcion") || norm.includes("biobio")) return "biobio"
  const matched = regions.find((r) => norm.includes(normalizeText(r.name)))
  return matched?.slug
}

function inferModality(text: string | undefined, isRemoteFlag?: boolean): CatalogOffer["modality"] | undefined {
  if (isRemoteFlag) return "remoto"
  if (!text) return undefined
  const norm = normalizeText(text)
  if (norm.includes("remoto") || norm.includes("remote") || norm.includes("teletrabajo")) return "remoto"
  if (norm.includes("hibrido") || norm.includes("hybrid")) return "hibrido"
  if (norm.includes("presencial") || norm.includes("onsite")) return "presencial"
  return undefined
}

interface RawAtsItem {
  id: string
  title: string
  company: string
  url: string
  description: string
  datePosted: string
  location?: string
  isRemote?: boolean
}

function extractAtsItems(adapter: AtsAdapter, payload: unknown, defaultCompany: string): RawAtsItem[] {
  const obj = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>
  const items: RawAtsItem[] = []
  const push = (row: Omit<Partial<RawAtsItem>, "id" | "title" | "url"> & { id?: unknown; title?: unknown; url?: unknown }) => {
    const id = String(row.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100)
    const title = typeof row.title === "string" ? plainText(row.title).slice(0, 180) : ""
    const url = typeof row.url === "string" ? row.url : ""
    if (!id || !title || !url) return
    items.push({
      id,
      title,
      company: (row.company || defaultCompany).slice(0, 160),
      url,
      description: plainText(row.description ?? "").slice(0, 5500),
      datePosted: publishDay(row.datePosted ?? new Date().toISOString()) ?? new Date().toISOString().slice(0, 10),
      location: row.location,
      isRemote: row.isRemote,
    })
  }

  if (adapter === "greenhouse" && Array.isArray(obj.jobs)) {
    for (const j of obj.jobs as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined)?.name
      push({ id: j.id, title: j.title, url: j.absolute_url, description: String(j.content ?? ""), datePosted: String(j.updated_at ?? ""), location: typeof loc === "string" ? loc : undefined })
    }
  } else if (adapter === "lever" && Array.isArray(payload)) {
    for (const j of payload as Record<string, unknown>[]) {
      const cat = (j.categories as Record<string, unknown> | undefined) ?? {}
      push({
        id: j.id,
        title: j.text,
        url: j.hostedUrl ?? j.applyUrl,
        description: String(j.descriptionPlain ?? j.description ?? ""),
        datePosted: typeof j.createdAt === "number" ? new Date(j.createdAt).toISOString() : "",
        location: typeof cat.location === "string" ? cat.location : undefined,
      })
    }
  } else if (adapter === "ashby" && Array.isArray(obj.jobs)) {
    for (const j of obj.jobs as Record<string, unknown>[]) {
      push({
        id: j.id,
        title: j.title,
        url: j.jobUrl,
        description: String(j.descriptionPlain ?? j.descriptionHtml ?? ""),
        datePosted: String(j.publishedAt ?? ""),
        location: typeof j.location === "string" ? j.location : undefined,
        isRemote: Boolean(j.isRemote),
      })
    }
  } else if (adapter === "workable") {
    const list = Array.isArray(obj.results) ? obj.results : Array.isArray(obj.jobs) ? obj.jobs : []
    for (const j of list as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined) ?? {}
      push({
        id: j.shortcode ?? j.id,
        title: j.title,
        url: j.url,
        description: String(j.description ?? ""),
        datePosted: String(j.published_on ?? ""),
        location: [loc.city, loc.country].filter(Boolean).join(", "),
        isRemote: Boolean(j.remote),
      })
    }
  } else if (adapter === "smartrecruiters" && Array.isArray(obj.content)) {
    for (const j of obj.content as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined) ?? {}
      push({
        id: j.id,
        title: j.name,
        url: j.ref,
        description: String(j.name ?? ""),
        datePosted: String(j.releasedDate ?? ""),
        location: [loc.city, loc.country].filter(Boolean).join(", "),
        isRemote: Boolean(loc.remote),
      })
    }
  } else if ((adapter === "teamtailor" || adapter === "getonboard") && Array.isArray(obj.data)) {
    for (const j of obj.data as Record<string, unknown>[]) {
      const attrs = (j.attributes as Record<string, unknown> | undefined) ?? {}
      const links = (j.links as Record<string, unknown> | undefined) ?? {}
      push({
        id: j.id,
        title: attrs.title,
        url: links["careersite-job-url"] ?? links.public_url ?? attrs.url,
        description: String(attrs.body ?? attrs.description ?? ""),
        datePosted: String(attrs["created-at"] ?? attrs.published_at ?? ""),
        location: [attrs.city, attrs.country].filter(Boolean).join(", "),
        isRemote: Boolean(attrs.remote || attrs["remote-status"] === "fully"),
      })
    }
  } else if (adapter === "bamboohr" && Array.isArray(obj.result)) {
    for (const j of obj.result as Record<string, unknown>[]) {
      const loc = (j.location as Record<string, unknown> | undefined) ?? {}
      push({
        id: j.id,
        title: j.jobOpeningName,
        url: j.jobOpeningShareUrl,
        description: String(j.jobOpeningName ?? ""),
        datePosted: String(j.datePosted ?? ""),
        location: [loc.city, loc.state, loc.country].filter(Boolean).join(", "),
      })
    }
  } else if (adapter === "buk") {
    const list = Array.isArray(obj.data) ? obj.data : Array.isArray(obj.offers) ? obj.offers : []
    for (const j of list as Record<string, unknown>[]) {
      push({
        id: j.id,
        title: j.title,
        url: j.url,
        description: String(j.description ?? ""),
        datePosted: String(j.published_at ?? j.datePosted ?? ""),
        location: typeof j.location === "string" ? j.location : undefined,
      })
    }
  }
  return items
}

function authorizedFeed(config: z.output<typeof connectorConfig>): CatalogConnector {
  const source = { id: config.id, name: config.name, terms: config.terms, aggregates: config.aggregates }
  const adapter = config.adapter ?? "json"
  const fullAllowed = config.fullDescriptionAllowed ?? false
  return {
    source,
    async load() {
      const rawPayload = await fetchJson(config.endpoint)
      const nowIso = new Date().toISOString()

      if (adapter === "json") {
        const payload = z.object({ offers: z.array(z.unknown()).max(1000) }).parse(rawPayload)
        return payload.offers.flatMap((value) => {
          const parsed = suppliedJob.safeParse(value)
          if (!parsed.success) return []
          const raw = parsed.data
          if (!sourceLink(raw.url, config.applyHosts) || (raw.regionSlug && !getRegion(raw.regionSlug))) return []
          const statedCargo = tax.find((cargo) => cargo.slug === raw.cargoSlug && (!raw.ciuoCode || cargo.ciuoCode === raw.ciuoCode))
          const title = plainText(raw.title)
          const company = plainText(raw.company)
          const cargo = statedCargo ?? cargoForTitle(title, tax)
          const parsedOffer = sanitizeOffer({
            ...raw,
            title,
            company,
            description: plainText(raw.description),
            id: config.id + ":" + raw.id,
            source,
            cargoSlug: cargo?.slug,
            ciuoCode: cargo?.ciuoCode ?? raw.ciuoCode ?? codeForTitle(title),
            skills: listUnique(raw.skills.map(plainText)),
            requiredSkills: raw.requiredSkills && listUnique(raw.requiredSkills.map(plainText)),
            preferredSkills: raw.preferredSkills && listUnique(raw.preferredSkills.map(plainText)),
            language: raw.language ?? "es",
            fullDescriptionAllowed: raw.fullDescriptionAllowed ?? fullAllowed,
            lastVerifiedAt: raw.lastVerifiedAt ?? nowIso,
            employerSlug: raw.employerSlug ?? slugifyCompany(company),
          })
          return parsedOffer ? [parsedOffer] : []
        })
      }

      const atsItems = extractAtsItems(adapter, rawPayload, config.companyName ?? config.name).slice(0, 1000)
      return atsItems.flatMap((item) => {
        if (!sourceLink(item.url, config.applyHosts)) return []
        const cargo = cargoForTitle(item.title, tax)
        const skills = detectSkills(item.description)
        const regionSlug = inferRegionSlug(item.location)
        const modality = inferModality(item.location, item.isRemote)
        const parsedOffer = sanitizeOffer({
          id: config.id + ":" + item.id,
          title: item.title,
          company: item.company,
          cargoSlug: cargo?.slug,
          ciuoCode: cargo?.ciuoCode ?? codeForTitle(item.title),
          regionSlug,
          modality,
          skills,
          description: item.description,
          datePosted: item.datePosted,
          url: item.url,
          source,
          language: "es",
          fullDescriptionAllowed: fullAllowed,
          lastVerifiedAt: nowIso,
          employerSlug: slugifyCompany(item.company),
        })
        return parsedOffer ? [parsedOffer] : []
      })
    },
  }
}

const curatedRowSchema = z.object({
  id: z.string().trim().min(1).max(140),
  title: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160),
  cargo_slug: z.string().nullable().optional(),
  ciuo_code: z.string().nullable().optional(),
  region_slug: z.string().nullable().optional(),
  comuna: z.string().nullable().optional(),
  coverage: z.string().nullable().optional(),
  modality: z.enum(["presencial", "hibrido", "remoto"]).nullable().optional(),
  schedule: z.enum(schedules).nullable().optional(),
  contract: z.enum(contracts).nullable().optional(),
  salary: offerSchema.shape.salary.nullable().optional(),
  min_years: z.union([z.number(), z.string()]).nullable().optional(),
  seniority: z.enum(["inicial", "intermedia", "avanzada"]).nullable().optional(),
  skills: z.array(z.string()).nullable().optional(),
  required_skills: z.array(z.string()).nullable().optional(),
  preferred_skills: z.array(z.string()).nullable().optional(),
  availability: availabilitySchema.nullable().optional(),
  description: z.string(),
  date_posted: z.string(),
  valid_through: z.string().nullable().optional(),
  url: z.string().max(900),
  terms_url: z.string().max(700).nullable().optional(),
  source_name: z.string().max(100).nullable().optional(),
  aggregates: z.boolean().nullable().optional(),
  employer_rut: z.string().nullable().optional(),
  employer_email_domain: z.string().nullable().optional(),
  employer_website: z.string().nullable().optional(),
  verified_employer: z.boolean().nullable().optional(),
  weekly_hours: z.number().int().nullable().optional(),
  inclusion_ley_21015: z.boolean().nullable().optional(),
  no_experience: z.boolean().nullable().optional(),
  first_job: z.boolean().nullable().optional(),
  language: z.string().nullable().optional(),
  last_verified_at: z.string().nullable().optional(),
  full_description_allowed: z.boolean().nullable().optional(),
  apply_mode: z.enum(["external", "internal"]).nullable().optional(),
  show_salary: z.boolean().nullable().optional(),
  workflow_status: z.string().nullable().optional(),
})

function supabaseRestConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  return url && key ? { url: url.replace(/\/$/, ""), key } : null
}

export const curatedOffersConnector: CatalogConnector = {
  source: curatedSource,
  async load() {
    const config = supabaseRestConfig()
    if (!config) return []
    try {
      const endpoint = new URL(`${config.url}/rest/v1/miapoyo_curated_offers`)
      endpoint.searchParams.set("availability", "eq.active")
      endpoint.searchParams.set("moderation_status", "eq.approved")
      endpoint.searchParams.set("limit", "250")
      const response = await fetch(endpoint, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(4000),
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Accept: "application/json",
        },
      })
      if (!response.ok || !response.headers.get("content-type")?.includes("json")) return []
      const payload: unknown = await response.json()
      if (!Array.isArray(payload)) return []
      const offers: CatalogOffer[] = []
      for (const item of payload) {
        const parsed = curatedRowSchema.safeParse(item)
        if (!parsed.success) continue
        const row = parsed.data
        if (row.workflow_status && row.workflow_status !== "published") continue
        const applyUrl = httpsUrl(row.url)
        if (!applyUrl || isProhibitedDomain(applyUrl.hostname)) continue
        const regionSlug = row.region_slug && getRegion(row.region_slug) ? row.region_slug : undefined
        const title = plainText(row.title).slice(0, 180)
        const company = plainText(row.company).slice(0, 160)
        const cargo = (row.cargo_slug ? tax.find((c) => c.slug === row.cargo_slug) : undefined) ?? cargoForTitle(title, tax)
        const rawId = row.id.includes(":") ? row.id : `miapoyo:${row.id}`
        const minYearsNum = row.min_years !== null && row.min_years !== undefined ? Number(row.min_years) : undefined
        const terms = row.terms_url && httpsUrl(row.terms_url) ? row.terms_url : curatedSource.terms
        const isDirect = rawId.startsWith("publicacion-directa:") || (row.source_name?.toLowerCase().includes("directa") ?? false)
        const offer = sanitizeOffer({
          id: rawId,
          title,
          company,
          cargoSlug: cargo?.slug,
          ciuoCode: row.ciuo_code ?? cargo?.ciuoCode ?? codeForTitle(title),
          regionSlug,
          comuna: row.comuna ? plainText(row.comuna).slice(0, 140) : undefined,
          coverage: row.coverage ? plainText(row.coverage).slice(0, 140) : undefined,
          modality: row.modality ?? undefined,
          schedule: row.schedule ?? undefined,
          contract: row.contract ?? undefined,
          salary: row.salary ?? undefined,
          minYears: minYearsNum !== undefined && Number.isFinite(minYearsNum) && minYearsNum >= 0 && minYearsNum <= 40 ? minYearsNum : undefined,
          seniority: row.seniority ?? undefined,
          skills: listUnique((row.skills ?? []).map(plainText)).slice(0, 24),
          requiredSkills: row.required_skills ? listUnique(row.required_skills.map(plainText)).slice(0, 24) : undefined,
          preferredSkills: row.preferred_skills ? listUnique(row.preferred_skills.map(plainText)).slice(0, 24) : undefined,
          availability: row.availability ?? "active",
          description: plainText(row.description).slice(0, 5500),
          datePosted: publishDay(row.date_posted) ?? row.date_posted,
          validThrough: row.valid_through ? (publishDay(row.valid_through) ?? row.valid_through) : undefined,
          url: applyUrl.href,
          language: row.language ?? "es",
          lastVerifiedAt: row.last_verified_at ?? undefined,
          nivel: "directo",
          applyMode: row.apply_mode ?? undefined,
          showSalary: row.show_salary ?? true,
          weeklyHours: row.weekly_hours ?? undefined,
          inclusionLaw21015: Boolean(row.inclusion_ley_21015),
          noExperience: Boolean(row.no_experience),
          firstJob: Boolean(row.first_job),
          verifiedEmployer: Boolean(row.verified_employer),
          fullDescriptionAllowed: row.full_description_allowed ?? true,
          employerSlug: slugifyCompany(company),
          employerWebsite: row.employer_website ? (httpsUrl(row.employer_website)?.href ?? undefined) : undefined,
          source: {
            id: isDirect ? "publicacion-directa" : curatedSource.id,
            name: row.source_name?.trim() || curatedSource.name,
            terms,
            aggregates: Boolean(row.aggregates),
          },
        })
        if (offer) {
          const filtered = applyScamFilterToOffer(offer, {
            employerRut: row.employer_rut,
            employerEmailDomain: row.employer_email_domain,
          })
          if (filtered) offers.push(filtered)
        }
      }
      return offers
    } catch {
      return []
    }
  },
}

const publicJobRowSchema = z.object({
  id: z.string().trim().min(1).max(140),
  source_id: z.string().trim().min(1).max(80),
  nivel: z.enum(["publico", "autorizado", "directo"]).default("publico"),
  title: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160),
  company_slug: z.string().nullable().optional(),
  region_slug: z.string().nullable().optional(),
  comuna: z.string().nullable().optional(),
  modality: z.enum(["presencial", "hibrido", "remoto"]).nullable().optional(),
  schedule: z.enum(schedules).nullable().optional(),
  contract: z.enum(contracts).nullable().optional(),
  weekly_hours: z.number().int().nullable().optional(),
  salary_min: z.number().int().positive().nullable().optional(),
  salary_max: z.number().int().positive().nullable().optional(),
  salary_currency: z.string().nullable().optional(),
  salary_period: z.enum(["mes", "ano", "hora", "dia", "semana"]).nullable().optional(),
  salary_basis: z.enum(["liquido", "bruto"]).nullable().optional(),
  cargo_slug: z.string().nullable().optional(),
  ciuo_code: z.string().nullable().optional(),
  skills: z.array(z.string()).nullable().optional(),
  excerpt: z.string().nullable().optional(),
  apply_url: z.string().max(900),
  full_description_allowed: z.boolean().nullable().optional(),
  is_international_remote: z.boolean().nullable().optional(),
  also_published_on: z.array(z.object({ id: z.string(), name: z.string(), url: z.string() })).nullable().optional(),
  scam_flags: z.array(z.object({ level: z.enum(["medium", "high"]), code: z.string(), message: z.string() })).nullable().optional(),
  availability: z.enum(["active", "closed", "unconfirmed"]).nullable().optional(),
  date_posted: z.string(),
  valid_through: z.string().nullable().optional(),
  first_seen_at: z.string().nullable().optional(),
  last_seen_at: z.string().nullable().optional(),
})

function enforceDescriptionPolicy(offer: CatalogOffer, nivel?: string): CatalogOffer {
  const isRestrictedSource =
    nivel === "publico" ||
    offer.source.id === "getonboard" ||
    offer.source.id === "ats-publicos" ||
    offer.source.id === "himalayas" ||
    offer.source.id === "remoteok"
  const allowed = !isRestrictedSource && Boolean(offer.fullDescriptionAllowed)
  return {
    ...offer,
    fullDescriptionAllowed: allowed,
    description: allowed ? offer.description : plainText(offer.description).slice(0, 280),
  }
}

export const snapshotConnector: CatalogConnector = {
  source: snapshotSource,
  async load() {
    const filePath = path.join(process.cwd(), "data/generated/jobs-snapshot.json")
    try {
      const raw = await fs.readFile(filePath, "utf8")
      const parsed: unknown = JSON.parse(raw)
      const snapshotGeneratedAt =
        parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof (parsed as { generatedAt?: unknown }).generatedAt === "string"
          ? (parsed as { generatedAt: string }).generatedAt
          : undefined
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { offers?: unknown }).offers)
          ? (parsed as { offers: unknown[] }).offers
          : []

      const offers: CatalogOffer[] = []
      for (const rawItem of list) {
        if (!rawItem || typeof rawItem !== "object") continue
        const rec = rawItem as Record<string, unknown>
        const sourceId = typeof rec.sourceId === "string" ? rec.sourceId : undefined
        const sourceName = typeof rec.sourceName === "string" ? rec.sourceName : undefined
        const company = typeof rec.company === "string" ? rec.company.trim() : ""
        const nivel = typeof rec.nivel === "string" ? rec.nivel : undefined
        const normalized = rec.source
          ? rec
          : {
              ...rec,
              company,
              url: rec.url ?? rec.applyUrl,
              description: rec.description ?? rec.excerpt ?? "",
              employerSlug: company ? (rec.employerSlug ?? rec.companySlug) : "",
              nivel,
              lastVerifiedAt: typeof rec.lastVerifiedAt === "string" ? rec.lastVerifiedAt : snapshotGeneratedAt,
              firstSeenAt: typeof rec.firstSeenAt === "string" ? rec.firstSeenAt : undefined,
              source: {
                id: sourceId ?? "ats-publicos",
                name: sourceName ?? "Fuente pública",
                terms:
                  sourceId === "getonboard"
                    ? "https://www.getonbrd.com/about/tos"
                    : sourceId === "himalayas"
                      ? "https://himalayas.app/terms"
                      : sourceId === "remoteok"
                        ? "https://remoteok.com/terms"
                        : "https://miapoyo.cl/fuentes",
                aggregates: true,
              },
            }
        const offer = sanitizeOffer(normalized)
        if (!offer) continue
        if (isProhibitedDomain(offer.url)) continue
        const matchedTax = offer.cargoSlug ? tax.find((c) => c.slug === offer.cargoSlug) : undefined
        const inferred = matchedTax ?? cargoForTitle(offer.title, tax)
        const enriched =
          inferred && (!matchedTax || !offer.ciuoCode)
            ? {
                ...offer,
                cargoSlug: inferred.slug,
                ciuoCode: offer.ciuoCode ?? inferred.ciuoCode ?? codeForTitle(offer.title),
              }
            : offer
        offers.push(enforceDescriptionPolicy(enriched, nivel))
      }
      return offers
    } catch {
      return []
    }
  },
}

export const publicJobsConnector: CatalogConnector = {
  source: publicJobsSource,
  async load() {
    const config = supabaseRestConfig()
    if (!config) return []
    try {
      const endpoint = new URL(`${config.url}/rest/v1/miapoyo_public_jobs`)
      endpoint.searchParams.set("order", "date_posted.desc")
      endpoint.searchParams.set("limit", "1500")
      const response = await fetch(endpoint, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Accept: "application/json",
        },
      })
      if (!response.ok || !response.headers.get("content-type")?.includes("json")) return []
      const payload: unknown = await response.json()
      if (!Array.isArray(payload)) return []

      const offers: CatalogOffer[] = []
      for (const item of payload) {
        const parsed = publicJobRowSchema.safeParse(item)
        if (!parsed.success) continue
        const row = parsed.data
        const applyUrl = httpsUrl(row.apply_url)
        if (!applyUrl || isProhibitedDomain(applyUrl.hostname)) continue

        const salary =
          (row.salary_min || row.salary_max) && row.salary_currency && row.salary_period
            ? offerSchema.shape.salary.safeParse({
                min: row.salary_min ?? undefined,
                max: row.salary_max ?? undefined,
                currency: row.salary_currency.toUpperCase(),
                period: row.salary_period,
                basis: row.salary_basis ?? undefined,
              })
            : null

        const rawId = row.id.includes(":") ? row.id : `${row.source_id}:${row.id}`
        const title = plainText(row.title).slice(0, 180)
        const company = plainText(row.company).slice(0, 160)
        const cargo = (row.cargo_slug ? tax.find((c) => c.slug === row.cargo_slug) : undefined) ?? cargoForTitle(title, tax)
        const regionSlug = row.region_slug && getRegion(row.region_slug) ? row.region_slug : undefined
        const availability: JobAvailability =
          row.availability === "closed" ? "closed" : row.availability === "unconfirmed" ? "unknown" : "active"

        const isGetOnBoard = row.source_id === "getonboard"
        const isDirect = row.nivel === "directo"
        const fullAllowed = row.nivel !== "publico" && !isGetOnBoard && Boolean(row.full_description_allowed)
        const description = plainText(row.excerpt ?? "").slice(0, fullAllowed ? 5500 : 280)

        const offer = sanitizeOffer({
          id: rawId,
          title,
          company,
          cargoSlug: cargo?.slug,
          ciuoCode: row.ciuo_code ?? cargo?.ciuoCode ?? codeForTitle(title),
          regionSlug,
          comuna: row.comuna ? plainText(row.comuna).slice(0, 140) : undefined,
          modality: row.modality ?? undefined,
          schedule: row.schedule ?? undefined,
          contract: row.contract ?? undefined,
          weeklyHours: row.weekly_hours ?? undefined,
          salary: salary?.success ? salary.data : undefined,
          skills: listUnique((row.skills ?? []).map(plainText)).slice(0, 24),
          availability,
          description,
          datePosted: publishDay(row.date_posted) ?? row.date_posted,
          validThrough: row.valid_through ? (publishDay(row.valid_through) ?? row.valid_through) : undefined,
          url: applyUrl.href,
          language: row.is_international_remote ? "en" : "es",
          isInternationalRemote: Boolean(row.is_international_remote),
          verifiedEmployer: row.nivel === "autorizado" || isDirect,
          fullDescriptionAllowed: fullAllowed,
          nivel: row.nivel,
          firstSeenAt: row.first_seen_at ?? undefined,
          lastVerifiedAt: row.last_seen_at ?? undefined,
          alsoPublishedOn: row.also_published_on ?? undefined,
          scamFlags: row.scam_flags ?? undefined,
          employerSlug: row.company_slug ?? slugifyCompany(company),
          source: {
            id: row.source_id,
            name: isGetOnBoard ? "Get on Board" : isDirect ? "Publicación directa" : company || "Portal oficial",
            terms: isGetOnBoard ? "https://www.getonbrd.com/about/tos" : "https://miapoyo.cl/fuentes",
            aggregates: !isDirect,
          },
        })

        if (offer) {
          offers.push(enforceDescriptionPolicy(offer, row.nivel))
        }
      }
      return offers
    } catch {
      return []
    }
  },
}

const dbAtsSource = {
  id: "ats-autorizados",
  name: "ATS autorizados por empresas",
  terms: "https://miapoyo.cl/empresas/conectar",
  aggregates: false,
}

const dbAtsFeedsConnector: CatalogConnector = {
  source: dbAtsSource,
  async load() {
    // Nunca ejecutar fetch a ATS en tiempo de ejecución en Vercel/API routes salvo que el worker lo habilite explícitamente.
    if (process.env.MIAPOYO_RUNTIME_ATS_FETCH !== "true") return []
    const connections = await fetchActiveAtsFeedsFromDb()
    if (connections.length === 0) return []

    const results = await Promise.allSettled(
      connections.map(async (conn) => {
        const built = buildAtsEndpoint(conn.provider, conn.portal_slug_or_token)
        if (!built) return []
        const endpointUrl = new URL(built.endpoint)
        const parsedConfig = connectorConfig.safeParse({
          id: `ats-${conn.provider}-${conn.company_slug}`.slice(0, 40),
          name: conn.company_name.slice(0, 80),
          adapter: conn.provider,
          companyName: conn.company_name,
          endpoint: built.endpoint,
          feedHost: endpointUrl.hostname,
          applyHosts: built.applyHosts,
          terms: "https://miapoyo.cl/empresas/conectar",
          approvedAt: (conn.verified_at ?? conn.created_at).slice(0, 10),
          permission: "catalogo-calce-alertas-cv",
          aggregates: false,
          fullDescriptionAllowed: true,
        })
        if (!parsedConfig.success) return []
        const offers = await authorizedFeed(parsedConfig.data).load()
        return offers.map((offer) => ({
          ...offer,
          verifiedEmployer: true,
          employerSlug: conn.company_slug,
        }))
      }),
    )

    const merged: CatalogOffer[] = []
    for (const res of results) {
      if (res.status === "fulfilled") merged.push(...res.value)
    }
    return merged
  },
}

export function catalogConnectors(options?: { includeInternational?: boolean }): CatalogConnector[] {
  const connectors: CatalogConnector[] =
    options?.includeInternational === false ? [snapshotConnector] : [snapshotConnector, jobicy]

  if (supabaseRestConfig()) {
    connectors.unshift(publicJobsConnector)
    connectors.unshift(curatedOffersConnector)
  }

  if (process.env.MIAPOYO_RUNTIME_ATS_FETCH === "true") {
    const feeds: CatalogConnector[] = []
    try {
      const configs = z.array(connectorConfig).max(12).safeParse(JSON.parse(process.env.MIAPOYO_JOB_FEEDS ?? "[]"))
      if (configs.success) {
        const ids = new Set<string>()
        for (const config of configs.data) {
          if (ids.has(config.id) || config.approvedAt > (publishDay(new Date().toISOString()) ?? "")) continue
          ids.add(config.id)
          feeds.push(authorizedFeed(config))
        }
      }
    } catch {
      // No se contacta ningún feed con configuración inválida.
    }
    connectors.push(...feeds, dbAtsFeedsConnector)
  }

  return connectors
}

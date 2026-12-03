import "server-only"

import { z } from "zod"
import { cargos, getRegion } from "@/lib/data/official"
import { availabilitySchema, httpsUrl, jobicyIdPattern, offerSchema, type CatalogOffer, type JobAvailability } from "./catalog-model"
import { cargoForTitle, codeForTitle, detectSkills, listUnique, plainText, publishDay, sanitizeOffer, sourceLink } from "./catalog-normalize"

export interface CatalogConnector {
  source: CatalogOffer["source"]
  load: () => Promise<CatalogOffer[]>
}

export const jobicySource = { id: "jobicy", name: "Jobicy", terms: "https://jobicy.com/jobs-rss-feed#fair-use", aggregates: true }
const curatedSource = { id: "miapoyo", name: "Empresas verificadas MiApoyo", terms: "https://miapoyo.cl/fuentes", aggregates: false }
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

const prohibited = /(?:^|\.)(?:computrabajo\.(?:com|cl)|laborum\.(?:com|cl)|linkedin\.com|chiletrabajos\.cl|trabajando\.(?:com|cl)|indeed\.(?:com|cl)|getonbrd\.com|getonboard\.com)$/i
const eligibleHost = z.string().toLowerCase().regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/)
  .refine((host) => !prohibited.test(host) && !host.endsWith(".local") && !/^\d+(?:\.\d+){3}$/.test(host))

const connectorConfig = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,40}$/).refine((id) => id !== "jobicy"),
  name: z.string().trim().min(1).max(80),
  endpoint: z.string().max(700),
  feedHost: eligibleHost,
  applyHosts: z.array(eligibleHost).min(1).max(20),
  terms: z.string().max(700).refine((url) => Boolean(httpsUrl(url))),
  approvedAt: z.iso.date(),
  // El acta debe cubrir visualización, adaptación de CV y avisos dentro de MiApoyo.
  permission: z.literal("catalogo-calce-alertas-cv"),
  aggregates: z.boolean(),
}).refine((config) => Boolean(sourceLink(config.endpoint, [config.feedHost])))

const suppliedJob = offerSchema.omit({ id: true, source: true }).extend({ id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/) })

function authorizedJson(config: z.output<typeof connectorConfig>): CatalogConnector {
  const source = { id: config.id, name: config.name, terms: config.terms, aggregates: config.aggregates }
  return {
    source,
    async load() {
      const payload = z.object({ offers: z.array(z.unknown()).max(1000) }).parse(await fetchJson(config.endpoint))
      return payload.offers.flatMap((value) => {
        const parsed = suppliedJob.safeParse(value)
        if (!parsed.success) return []
        const raw = parsed.data
        if (!sourceLink(raw.url, config.applyHosts) || (raw.regionSlug && !getRegion(raw.regionSlug))) return []
        const statedCargo = tax.find((cargo) => cargo.slug === raw.cargoSlug && (!raw.ciuoCode || cargo.ciuoCode === raw.ciuoCode))
        const title = plainText(raw.title)
        const cargo = statedCargo ?? cargoForTitle(title, tax)
        const parsedOffer = sanitizeOffer({
          ...raw, title, company: plainText(raw.company), description: plainText(raw.description),
          id: config.id + ":" + raw.id, source, cargoSlug: cargo?.slug, ciuoCode: cargo?.ciuoCode ?? raw.ciuoCode ?? codeForTitle(title),
          skills: listUnique(raw.skills.map(plainText)),
          requiredSkills: raw.requiredSkills && listUnique(raw.requiredSkills.map(plainText)),
          preferredSkills: raw.preferredSkills && listUnique(raw.preferredSkills.map(plainText)),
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
  schedule: z.enum(["completa", "parcial", "turnos", "practica"]).nullable().optional(),
  contract: z.enum(["contrato", "freelance", "temporal"]).nullable().optional(),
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
        const applyUrl = httpsUrl(row.url)
        if (!applyUrl || prohibited.test(applyUrl.hostname)) continue
        const regionSlug = row.region_slug && getRegion(row.region_slug) ? row.region_slug : undefined
        const title = plainText(row.title).slice(0, 180)
        const company = plainText(row.company).slice(0, 160)
        const cargo = (row.cargo_slug ? tax.find((c) => c.slug === row.cargo_slug) : undefined) ?? cargoForTitle(title, tax)
        const rawId = row.id.includes(":") ? row.id : `miapoyo:${row.id}`
        const minYearsNum = row.min_years !== null && row.min_years !== undefined ? Number(row.min_years) : undefined
        const terms = row.terms_url && httpsUrl(row.terms_url) ? row.terms_url : curatedSource.terms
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
          source: {
            id: curatedSource.id,
            name: row.source_name?.trim() || curatedSource.name,
            terms,
            aggregates: Boolean(row.aggregates),
          },
        })
        if (offer) offers.push(offer)
      }
      return offers
    } catch {
      return []
    }
  },
}

export function catalogConnectors(): CatalogConnector[] {
  const feeds: CatalogConnector[] = []
  try {
    const configs = z.array(connectorConfig).max(12).safeParse(JSON.parse(process.env.MIAPOYO_JOB_FEEDS ?? "[]"))
    if (configs.success) {
      const ids = new Set<string>()
      for (const config of configs.data) {
        if (ids.has(config.id) || config.approvedAt > (publishDay(new Date().toISOString()) ?? "")) continue
        ids.add(config.id)
        feeds.push(authorizedJson(config))
      }
    }
  } catch {
    // No se contacta ningún feed con configuración inválida.
  }
  const connectors: CatalogConnector[] = [...feeds, jobicy]
  if (supabaseRestConfig()) connectors.unshift(curatedOffersConnector)
  return connectors
}

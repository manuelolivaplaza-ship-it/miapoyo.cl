import { z } from "zod"

export const modalities = ["presencial", "hibrido", "remoto"] as const
export const catalogModalities = ["presencial", "hibrido", "remoto", "no_informada"] as const
export type CatalogModality = (typeof catalogModalities)[number]
export const schedules = ["completa", "parcial", "turnos", "4x3", "7x7", "practica"] as const
export type CatalogSchedule = (typeof schedules)[number]
export const catalogScheduleLabels: Record<CatalogSchedule, string> = {
  completa: "Jornada completa",
  parcial: "Jornada parcial",
  turnos: "Por turnos",
  "4x3": "Turnos 4x3",
  "7x7": "Turnos 7x7",
  practica: "Práctica profesional",
} as const
export const contracts = ["indefinido", "plazo-fijo", "obra", "honorarios", "practica", "contrato", "freelance", "temporal"] as const
export type CatalogContract = (typeof contracts)[number]
export const contractLabels: Record<CatalogContract, string> = {
  indefinido: "Indefinido",
  "plazo-fijo": "Plazo fijo",
  obra: "Por obra o faena",
  honorarios: "Honorarios",
  practica: "Práctica",
  contrato: "Por contrato",
  freelance: "Independiente",
  temporal: "Temporal",
} as const
export const locationModes = ["local", "remoto", "ambas"] as const
export const seniorities = ["inicial", "intermedia", "avanzada"] as const
export const seniorityLabels = { inicial: "Inicial", intermedia: "Intermedia", avanzada: "Avanzada" } as const
export const offerIdPattern = /^[a-z0-9-]{2,40}:[a-zA-Z0-9_-]{1,100}$/
export const jobicyIdPattern = /^jobicy:[1-9]\d{0,14}$/
export const availabilitySchema = z.enum(["active", "closed", "unknown"])
export type JobAvailability = z.infer<typeof availabilitySchema>

export function httpsUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url : null
  } catch {
    return null
  }
}

const date = z.iso.date()
const amount = z.number().int().positive().max(100_000_000_000)
const optionalLabel = z.string().trim().min(1).max(140).optional()
export const salarySchema = z.object({
  min: amount.optional(), max: amount.optional(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  period: z.enum(["mes", "ano", "hora", "dia", "semana"]),
  basis: z.enum(["liquido", "bruto"]).optional(),
}).refine((salary) => Boolean(salary.min || salary.max) && !(salary.min && salary.max && salary.min > salary.max))

export const scamFlagSchema = z.object({
  level: z.enum(["medium", "high"]),
  code: z.string().trim().min(1).max(60),
  message: z.string().trim().min(1).max(200),
})

export type ScamFlag = z.infer<typeof scamFlagSchema>

export const alsoPublishedSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(100),
  url: z.string().max(900).refine((value) => Boolean(httpsUrl(value))),
})

export const offerSchema = z.object({
  id: z.string().regex(offerIdPattern),
  title: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160),
  cargoSlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  ciuoCode: z.string().regex(/^\d{4}$/).optional(),
  regionSlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  comuna: optionalLabel,
  coverage: optionalLabel,
  modality: z.enum(catalogModalities).optional(),
  schedule: z.enum(schedules).optional(),
  contract: z.enum(contracts).optional(),
  salary: salarySchema.optional(),
  minYears: z.number().min(0).max(40).optional(),
  seniority: z.enum(seniorities).optional(),
  skills: z.array(z.string().trim().min(1).max(70)).max(24),
  requiredSkills: z.array(z.string().trim().min(1).max(70)).max(24).optional(),
  preferredSkills: z.array(z.string().trim().min(1).max(70)).max(24).optional(),
  availability: availabilitySchema.optional(),
  description: z.string().max(5500),
  datePosted: date,
  validThrough: date.optional(),
  source: z.object({ id: z.string(), name: z.string(), terms: z.string(), aggregates: z.boolean() }),
  url: z.string().max(900).refine((value) => Boolean(httpsUrl(value))),
  language: z.string().trim().min(2).max(10).optional(),
  requiresEnglish: z.boolean().optional(),
  sourceListingUrl: z.string().max(900).refine((value) => Boolean(httpsUrl(value))).optional(),
  lastVerifiedAt: z.string().max(40).optional(),
  firstSeenAt: z.string().max(40).optional(),
  nivel: z.enum(["publico", "autorizado", "directo"]).optional(),
  applyMode: z.enum(["external", "internal"]).optional(),
  showSalary: z.boolean().optional(),
  weeklyHours: z.number().int().min(1).max(60).optional(),
  inclusionLaw21015: z.boolean().optional(),
  noExperience: z.boolean().optional(),
  firstJob: z.boolean().optional(),
  verifiedEmployer: z.boolean().optional(),
  fullDescriptionAllowed: z.boolean().optional(),
  isInternationalRemote: z.boolean().optional(),
  alsoPublishedOn: z.array(alsoPublishedSchema).max(10).optional(),
  scamFlags: z.array(scamFlagSchema).max(10).optional(),
  employerSlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  employerWebsite: z.string().max(400).optional(),
  companyLogoUrl: z.string().max(400).optional(),
  companyLogoUrl192: z.string().max(400).optional(),
})

export type CatalogOffer = z.infer<typeof offerSchema>
export type OfferSalary = z.infer<typeof salarySchema>

export interface SearchCatalog {
  offers: CatalogOffer[]
  sources: { id: string; name: string; terms: string; state: "ok" | "error" }[]
  checkedAt: string
}

export const searchProfileSchema = z.object({
  roles: z.array(z.string().trim().min(1).max(90)).max(6),
  region: z.string().max(50),
  comuna: z.string().trim().max(85),
  locationMode: z.enum(locationModes),
  schedule: z.enum(schedules).or(z.literal("")),
  minSalary: z.number().int().min(0).max(50_000_000).nullable(),
  years: z.number().min(0).max(60).nullable(),
  skills: z.array(z.string().trim().min(1).max(70)).max(30),
  alerts: z.boolean(),
})

export type SearchProfile = z.infer<typeof searchProfileSchema>

export function emptySearchProfile(): SearchProfile {
  return { roles: [], region: "", comuna: "", locationMode: "ambas", schedule: "", minSalary: null, years: null, skills: [], alerts: true }
}

export const jobStatusLabels = { guardada: "Guardada", postule: "Postulé", entrevista: "Entrevista", descartada: "Descartada" } as const
export type JobStatus = keyof typeof jobStatusLabels
export const JOB_SEARCH_KEY = "miapoyo:busqueda-empleo:v1"
export const HIGH_MATCH = 80
export const JOB_MATCH_VERSION = 2

export const savedJobSchema = z.object({
  status: z.enum(["guardada", "postule", "entrevista", "descartada"]),
  title: z.string(), company: z.string(), source: z.string(), url: offerSchema.shape.url,
})

export const notificationSchema = z.object({
  id: z.string().regex(offerIdPattern), title: z.string(), company: z.string(),
  score: z.number().int().min(HIGH_MATCH).max(100), foundAt: z.iso.datetime(), read: z.boolean(),
})

export const personalJobsSchema = z.object({
  owner: z.string(),
  profile: searchProfileSchema,
  applications: z.record(z.string(), savedJobSchema),
  seen: z.array(z.string()).max(750),
  notifications: z.array(notificationSchema).max(40),
  matchVersion: z.number().int().optional(),
})

export type PersonalJobs = z.infer<typeof personalJobsSchema>
export type JobNotice = z.infer<typeof notificationSchema>
export type SavedJob = z.infer<typeof savedJobSchema>

import { z } from "zod"
import {
  httpsUrl,
  locationModes,
  modalities,
  offerIdPattern,
  salarySchema,
  schedules,
  seniorities,
} from "@/lib/jobs/catalog-model"

export const applicationStatuses = ["guardada", "postule", "entrevista", "oferta", "descartada"] as const
export type ApplicationStatus = (typeof applicationStatuses)[number]

export const applicationStatusLabels: Record<ApplicationStatus, string> = {
  guardada: "Guardada",
  postule: "Postulé",
  entrevista: "Entrevista",
  oferta: "Oferta recibida",
  descartada: "Descartada",
}

export const alertFrequencies = ["diaria", "semanal", "inmediata"] as const
export type RadarAlertFrequency = (typeof alertFrequencies)[number]

export const radarPreferencesSchema = z.object({
  roles: z.array(z.string().trim().min(1).max(90)).max(6).default([]),
  region: z.string().max(50).default(""),
  comuna: z.string().trim().max(85).default(""),
  locationMode: z.enum(locationModes).default("ambas"),
  schedule: z.enum(schedules).or(z.literal("")).default(""),
  minSalary: z.number().int().min(0).max(50_000_000).nullable().default(null),
  years: z.number().min(0).max(60).nullable().default(null),
  skills: z.array(z.string().trim().min(1).max(70)).max(30).default([]),
  alerts: z.boolean().default(true),
  alertFrequency: z.enum(alertFrequencies).default("diaria"),
  excludedCompanies: z.array(z.string().trim().min(1).max(120)).max(40).default([]),
  excludedKeywords: z.array(z.string().trim().min(1).max(80)).max(40).default([]),
})

export type RadarPreferences = z.infer<typeof radarPreferencesSchema>

export const profileWorkEntrySchema = z.object({
  id: z.string().trim().min(1).max(60),
  role: z.string().trim().min(1).max(120),
  company: z.string().trim().min(1).max(120),
  from: z.string().trim().max(40).default(""),
  to: z.string().trim().max(40).default(""),
  current: z.boolean().default(false),
  achievements: z.string().trim().max(1000).default(""),
})

export type ProfileWorkEntry = z.infer<typeof profileWorkEntrySchema>

export const educationStatuses = ["Titulado", "En curso", "Certificación", "Egresado"] as const
export type EducationStatus = (typeof educationStatuses)[number]

export const profileEducationEntrySchema = z.object({
  id: z.string().trim().min(1).max(60),
  degree: z.string().trim().min(1).max(140),
  institution: z.string().trim().min(1).max(140),
  year: z.string().trim().max(40).default(""),
  status: z.enum(educationStatuses).default("Titulado"),
})

export type ProfileEducationEntry = z.infer<typeof profileEducationEntrySchema>

export function defaultRadarPreferences(): RadarPreferences {
  return radarPreferencesSchema.parse({})
}

export const offerSnapshotSchema = z.object({
  id: z.string().regex(offerIdPattern),
  title: z.string().trim().min(1).max(180),
  company: z.string().trim().max(160),
  cargoSlug: z.string().max(90).optional(),
  regionSlug: z.string().max(60).optional(),
  modality: z.enum(modalities).optional(),
  schedule: z.enum(schedules).optional(),
  seniority: z.enum(seniorities).optional(),
  salary: salarySchema.optional(),
  skills: z.array(z.string().trim().min(1).max(70)).max(24).default([]),
  requiredSkills: z.array(z.string().trim().min(1).max(70)).max(24).optional(),
  excerpt: z.string().max(1200).default(""),
  datePosted: z.string().max(30).optional(),
  sourceName: z.string().trim().min(1).max(80),
  url: z.string().max(900).refine((v) => Boolean(httpsUrl(v))),
})

export type OfferSnapshot = z.infer<typeof offerSnapshotSchema>

export const applicationRecordSchema = z.object({
  offerId: z.string().regex(offerIdPattern),
  status: z.enum(applicationStatuses),
  snapshot: offerSnapshotSchema,
  notes: z.string().max(1000).default(""),
  pitch: z.string().max(1500).nullable().default(null),
  appliedAt: z.string().nullable().default(null),
  followUpAt: z.string().nullable().default(null),
  updatedAt: z.string(),
})

export type ApplicationRecord = z.infer<typeof applicationRecordSchema>

export interface SyncedResumeSummary {
  hasResume: boolean
  updatedAt: string | null
  extractedSkills: string[]
  extractedYears: number | null
}

export interface PlatformBootstrap {
  /** Cuenta dueña de estos datos: permite usar una respuesta pedida antes de conocer la sesión. */
  ownerId?: string
  applications: Record<string, ApplicationRecord>
  resumeSummary: SyncedResumeSummary
  persistedInCloud: boolean
}

const SAFE_APP_PREFIXES = ["/app", "/panel", "/asistente"] as const

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/app"
  const trimmed = raw.trim()
  if (trimmed === "panel" || trimmed === "/panel" || trimmed === "app") return "/app"
  if (trimmed === "asistente" || trimmed === "/asistente") return "/app/asistente"
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return "/app"
  if (trimmed === "/app" || trimmed.startsWith("/app/")) return trimmed.slice(0, 180)
  if (SAFE_APP_PREFIXES.some((p) => trimmed === p)) return "/app"
  return "/app"
}

import { z } from "zod"
import type { Modality, NormalizedOffer, Schedule } from "@/lib/jobs/types"
import {
  profileEducationEntrySchema,
  profileWorkEntrySchema,
  radarPreferencesSchema,
} from "@/lib/platform/types"

// Modelo de alertas. Ya guarda canal y frecuencia para que el correo y el push
// se sumen después sin migrar datos.

export const FREQUENCIES = ["inmediata", "diaria", "semanal"] as const
export type AlertFrequency = (typeof FREQUENCIES)[number]

export const CHANNELS = ["app", "correo", "push"] as const
export type AlertChannel = (typeof CHANNELS)[number]

export const frequencyLabels: Record<AlertFrequency, string> = {
  inmediata: "Apenas aparezca",
  diaria: "Un resumen al día",
  semanal: "Un resumen a la semana",
}

export const channelLabels: Record<AlertChannel, string> = {
  app: "En la app",
  correo: "Correo",
  push: "Notificaciones en el navegador",
}

/** Canales habilitados para alertas de empleo. */
export const ENABLED_CHANNELS: AlertChannel[] = ["app", "correo", "push"]

export const MAX_CARGOS_PER_ALERT = 5

export const jobAlertSchema = z.object({
  id: z.string().min(1),
  /** Slugs de data/official/cargos.json. Vacío: cualquier cargo. */
  cargos: z.array(z.string()),
  /** Slugs de regiones. Vacío: todo Chile. */
  regions: z.array(z.string()),
  modalities: z.array(z.enum(["presencial", "hibrido", "remoto"])),
  schedules: z.array(z.enum(["completa", "parcial", "turnos", "4x3", "7x7", "practica"])),
  minSalary: z.number().int().positive().optional(),
  frequency: z.enum(FREQUENCIES),
  channel: z.enum(CHANNELS),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export interface JobAlert {
  id: string
  cargos: string[]
  regions: string[]
  modalities: Modality[]
  schedules: Schedule[]
  minSalary?: number
  frequency: AlertFrequency
  channel: AlertChannel
  active: boolean
  createdAt: string
  updatedAt: string
}

/** Coincidencia en el centro de avisos. Hoy no se genera ninguna: no hay fuente con permiso. */
export interface InboxItem {
  id: string
  alertId: string
  offer: NormalizedOffer
  score: number
  reasons: string
  foundAt: string
  read: boolean
  archived: boolean
}

export const inboxItemSchema = z.object({
  id: z.string().min(1),
  alertId: z.string().min(1),
  offer: z.custom<NormalizedOffer>((v) => typeof v === "object" && v !== null && typeof (v as { id?: unknown }).id === "string"),
  score: z.number(),
  reasons: z.string(),
  foundAt: z.string(),
  read: z.boolean(),
  archived: z.boolean(),
})

/**
 * Vista del perfil autenticado que usa la aplicación.
 * Se completa por niveles progresivos (lib/account/levels.ts):
 * 1 = cuenta (correo y contraseña); 2 = contacto; 3 = especialidad; 4 = trayectoria laboral y estudios.
 */
export const profileSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  email: z.string().optional(),
  name: z.string().optional(),
  phone: z.string().optional(),
  region: z.string().optional(),
  linkedinUrl: z.string().optional(),
  cargo: z.string().optional(),
  headline: z.string().optional(),
  experience: z.string().optional(),
  education: z.string().optional(),
  modality: z.string().optional(),
  summary: z.string().optional(),
  workHistory: z.array(profileWorkEntrySchema).optional(),
  educationHistory: z.array(profileEducationEntrySchema).optional(),
  radar: radarPreferencesSchema.optional(),
  onboardingCompleted: z.boolean().optional(),
})
export type LocalProfile = z.infer<typeof profileSchema>

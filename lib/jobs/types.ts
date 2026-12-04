// Oferta normalizada. Hoy ninguna fuente alimenta este tipo: no hay fuente con permiso escrito.

import type { CatalogModality } from "./catalog-model"

export type Modality = "presencial" | "hibrido" | "remoto"
export type Schedule = "completa" | "parcial" | "turnos" | "4x3" | "7x7" | "practica"

export const modalityLabels: Record<CatalogModality, string> = {
  presencial: "Presencial",
  hibrido: "Híbrida",
  remoto: "Remota",
  no_informada: "Modalidad no informada",
}

export const scheduleLabels: Record<Schedule, string> = {
  completa: "Jornada completa",
  parcial: "Jornada parcial",
  turnos: "Por turnos",
  "4x3": "Turno 4x3",
  "7x7": "Turno 7x7",
  practica: "Práctica profesional",
}

export interface NormalizedOffer {
  /** Id estable: `${source.id}:${idEnLaFuente}`. */
  id: string
  title: string
  /** Código CIUO-08.CL del cargo, si se pudo mapear. */
  ciuoCode?: string
  /** Slug del cargo en data/official/cargos.json, si se pudo mapear. */
  cargoSlug?: string
  regionSlug: string
  comuna?: string
  modality: Modality
  schedule: Schedule
  /** Sueldo declarado por la oferta, en CLP mensuales. Nunca se estima. */
  salaryMin?: number
  salaryMax?: number
  /** Habilidades pedidas, en texto libre. */
  skills: string[]
  /** AAAA-MM-DD */
  datePosted: string
  /** AAAA-MM-DD. Pasada esta fecha la oferta se oculta. */
  validThrough?: string
  source: { id: string; name: string }
  /** Enlace a la oferta original. */
  url: string
}

export interface CargoRef {
  slug: string
  name: string
  synonyms: string[]
  ciuoCode?: string
}

export type SourceStatus = "activa" | "pendiente" | "excluida"

export interface OfferSource {
  id: string
  name: string
  url: string
  termsUrl: string
  status: SourceStatus
  termsAcceptedAt: string | null
  attribution: string | null
  fullDescriptionAllowed: boolean
  maxFrequency: string | null
  notes: string
}

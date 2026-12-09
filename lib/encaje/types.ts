// Tipos del puntaje de encaje perfil–oferta. Sin dependencias: lo usan la ingesta (Node),
// el servidor de Next y los scripts. Nada de esto debe llegar al bundle del navegador.

export const EDUCATION_LEVELS = ["", "basica", "media", "tecnica", "universitaria", "postgrado"] as const
export type EducationLevel = (typeof EDUCATION_LEVELS)[number]

export const ENGLISH_LEVELS = ["", "basico", "intermedio", "avanzado"] as const
export type EnglishLevel = (typeof ENGLISH_LEVELS)[number]

export const SENIORITY_LEVELS = ["practica", "junior", "semi", "senior", "lider"] as const
export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number]

export type WorkModality = "presencial" | "hibrido" | "remoto"
export type RemoteScope = "chile" | "latam" | "global" | "extranjero"

/** Campos estructurados de una oferta. Se calculan una vez en la ingesta (versión EXTRACTOR_VERSION). */
export interface OfferFeatures {
  /** Versión del extractor que produjo estos campos. */
  v: number
  /** Ocupación normalizada a CIUO-08 (equivalente a ISCO-08, la base de ESCO). */
  occupation: { code: string | null; label: string | null; source: "cargo" | "titulo" | "llm" | null; alt?: string | null }
  /** Claves canónicas (ver lib/encaje/dictionary.ts). */
  required: string[]
  preferred: string[]
  /** Habilidades marcadas como excluyentes. */
  mustHave: string[]
  minYears: number | null
  yearsMandatory: boolean
  seniority: SeniorityLevel | null
  modality: WorkModality | null
  regionSlug: string | null
  comuna: string | null
  remoteScope: RemoteScope | null
  /** Sueldo mensual en CLP. */
  salary: { min: number | null; max: number | null } | null
  education: EducationLevel
  educationMandatory: boolean
  english: EnglishLevel
  englishMandatory: boolean
  /** Se completó con el LLM barato (solo cuando el diccionario no alcanzó). */
  llm: boolean
  /** El diccionario no bastó: candidata a revisión con LLM. */
  ambiguous: boolean
}

/** Entrada mínima para extraer campos de una oferta (sirve para IngestedJob, CatalogOffer y la instantánea). */
export interface OfferInput {
  id: string
  title: string
  text: string
  sourceId?: string
  modality?: string | null
  regionSlug?: string | null
  comuna?: string | null
  salary?: { min?: number; max?: number; currency?: string; period?: string } | null
  seniority?: string | null
  minYears?: number | null
  cargoSlug?: string | null
  ciuoCode?: string | null
  skills?: string[]
  requiredSkills?: string[]
  preferredSkills?: string[]
  isInternationalRemote?: boolean
  language?: string | null
  requiresEnglish?: boolean
}

/** Perfil con los mismos campos que la oferta. */
export interface ProfileFeatures {
  occupations: { code: string | null; label: string; topic: string[] }[]
  roles: string[]
  skills: string[]
  years: number | null
  regionSlug: string
  comuna: string
  locationMode: "local" | "remoto" | "ambas"
  modality: "" | WorkModality
  minSalary: number | null
  education: EducationLevel
  english: EnglishLevel
}

export type FitComponent = "skills" | "occupation" | "seniority" | "location" | "salary" | "education"

export interface FitMissingSkill {
  skill: string
  label: string
  required: boolean
}

export interface FitResult {
  /** 0–100. */
  score: number
  /** Motivo del filtro duro; si no es null la oferta queda fuera del orden «Mejor para ti». */
  filtered: string | null
  components: Record<FitComponent, number>
  have: string[]
  missing: FitMissingSkill[]
  total: number
  /** «Encajas 82%: tienes 5 de 7 habilidades; te faltan Power BI y SQL». */
  explanation: string
  /** Bajo el umbral (40) no se muestra el porcentaje. */
  showPercent: boolean
}

/** Resultado compacto que recibe el navegador (sin pesos ni componentes). */
export interface FitEntry {
  id: string
  /** Puntaje 0–100. */
  s: number
  /** Mostrar el porcentaje (≥ 40 y sin filtro duro). */
  p: boolean
  /** Explicación lista para mostrar. */
  e: string
  /** Habilidades que tiene / total pedidas. */
  h: number
  t: number
  /** Habilidades faltantes (máximo 4) con su curso de ProgramBI si existe. */
  m: { l: string; r: boolean; c?: { id: string; path: string } }[]
}

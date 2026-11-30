// Tipos de dominio de MiApoyo. Los datos de /data/mock cumplen estos contratos,
// así que reemplazarlos por una fuente real no debería tocar los componentes.

export interface Region {
  slug: string
  /** Nombre corto para gráficos y filtros. */
  name: string
  /** Nombre oficial completo. */
  officialName: string
}

export type Modality = "presencial" | "hibrido" | "remoto"
export type Schedule = "completa" | "parcial" | "turnos" | "practica"

export interface Job {
  slug: string
  title: string
  company: string
  sector: string
  regionSlug: string
  city: string
  modality: Modality
  schedule: Schedule
  /** Sueldo bruto mensual en CLP. Opcional: muchas ofertas no lo publican. */
  salaryMin?: number
  salaryMax?: number
  postedDaysAgo: number
  /** Sitio donde se publicó la oferta original. */
  source: string
  summary: string
  responsibilities: string[]
  requirements: string[]
  skills: string[]
  /** Cargo de referencia en /sueldos, si existe. */
  roleSlug?: string
}

export interface SalaryByRegion {
  regionSlug: string
  median: number
  p25: number
  p75: number
}

export type CourseId = "power-bi" | "excel" | "sql" | "python" | "analisis-de-datos"

export interface RoleSkill {
  name: string
  /** "base": se pide casi siempre. "diferencial": sube el sueldo o abre más ofertas. */
  kind: "base" | "diferencial"
  courseId?: CourseId
}

export interface LearningStep {
  title: string
  detail: string
  courseId?: CourseId
}

export interface Role {
  slug: string
  name: string
  area: string
  description: string
  /** Sueldo bruto mensual nacional en CLP. */
  median: number
  p25: number
  p75: number
  byRegion: SalaryByRegion[]
  skills: RoleSkill[]
  learningPath: LearningStep[]
  relatedCareers: string[]
  relatedGuides: string[]
}

export type InstitutionType = "Universidad" | "Instituto Profesional" | "CFT"

export interface Career {
  slug: string
  name: string
  area: string
  institutionTypes: InstitutionType[]
  durationSemesters: number
  /** Arancel anual promedio en CLP. */
  tuitionYear: number
  /** Proporción titulada con empleo al primer año (0 a 1). */
  employability1y: number
  /** Ingreso bruto mensual promedio al cuarto año, en CLP. */
  salary4y: number
  description: string
  relatedRoles: string[]
}

export interface UnemploymentPoint {
  /** Trimestre móvil, por ejemplo "Ago-Oct 2025". */
  period: string
  rate: number
}

export interface RegionalUnemployment {
  regionSlug: string
  rate: number
  /** Variación en puntos porcentuales contra el mismo trimestre del año anterior. */
  yearChange: number
}

export interface Course {
  id: CourseId
  /** Nombre del curso tal como aparece en programbi.com. */
  title: string
  /** Ruta en programbi.com, sin UTM. */
  path: string
  skill: string
  /** Para qué sirve la habilidad en el trabajo. */
  useCase: string
  /** Cargos de /sueldos que piden esta habilidad. */
  roles: string[]
}

export interface GuideSection {
  heading: string
  paragraphs: string[]
  list?: string[]
}

export interface Guide {
  slug: string
  title: string
  description: string
  status: "publicada" | "proximamente"
  readingMinutes?: number
  sections?: GuideSection[]
  relatedRoles?: string[]
}

export type AlertFrequency = "diaria" | "semanal"
/** "app" es el único canal activo. "correo" y "push" llegan en una fase posterior. */
export type AlertChannel = "app" | "correo" | "push"

export interface JobAlert {
  id: string
  query: string
  regionSlug: string | "todas"
  frequency: AlertFrequency
  channel: AlertChannel
}

export interface AlertMatch {
  id: string
  alertId: string
  jobSlug: string
  foundHoursAgo: number
  read: boolean
}

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
}

export interface CvAnalysis {
  targetRole: string
  /** Coincidencia con el cargo, de 0 a 100. */
  score: number
  matched: string[]
  missing: { skill: string; courseId?: CourseId }[]
  suggestions: string[]
}

export interface FaqItem {
  question: string
  answer: string
}

export interface SavedChat {
  id: string
  title: string
  updatedDaysAgo: number
}

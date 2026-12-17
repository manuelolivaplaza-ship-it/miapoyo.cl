import type { EmployerPermission } from "@/lib/empresas/roles"
import type {
  AuditLogItem,
  EmployerCompanySummary,
  EmployerFeedItem,
  EmployerRole,
  ImportBatchItem,
} from "@/components/jobs/employer-panel/types"

export type { AuditLogItem, EmployerCompanySummary, EmployerFeedItem, EmployerRole, ImportBatchItem }

export interface EmployerProfile extends EmployerCompanySummary {
  verification_reason?: string | null
  verification_rule?: string | null
  verified_mode?: "auto" | "manual" | null
  verified_at?: string | null
}

export type PanelView =
  | "resumen"
  | "avisos"
  | "postulantes"
  | "publicar"
  | "talento"
  | "carga"
  | "integraciones"
  | "equipo"
  | "empresa"
  | "actividad"

export interface PanelOffer {
  id: string
  title: string
  company: string
  comuna: string | null
  region_slug: string | null
  modality: string | null
  schedule: string | null
  contract: string | null
  salary: { min?: number; max?: number; basis?: string } | null
  show_salary: boolean | null
  apply_mode: string | null
  url: string | null
  description: string
  skills: string[] | null
  availability: string
  workflow_status: string | null
  moderation_status: string | null
  moderation_reason: string | null
  date_posted: string
  valid_through: string | null
  renewal_count: number | null
  employer_id: string | null
  views: number
  apply_clicks: number
  direct_applications_count: number
}

export type ApplicationStatus = "recibida" | "en_revision" | "entrevista" | "contratada" | "descartada"

export interface PanelApplication {
  id: string
  offer_id: string
  applicant_name: string
  applicant_email: string
  applicant_phone: string | null
  cover_message: string | null
  cv_payload: Record<string, unknown> | null
  match_score: number | null
  status: ApplicationStatus
  first_status_change_at: string | null
  created_at: string
}

export interface PanelAtsConnection {
  id: string
  company_name: string
  provider: string
  portal_slug_or_token: string
  status: string
  verified_at: string | null
}

export interface PanelData {
  email: string
  companyName: string
  companySlug: string | null
  activeEmployer: EmployerProfile | null
  companies: Array<{ employer: EmployerProfile; role: EmployerRole }>
  myRole: EmployerRole | null
  permissions: EmployerPermission[]
  limits: { offerTtlDays: number; maxRenewals: number; unverifiedMaxOffers: number }
  offers: PanelOffer[]
  applications: PanelApplication[]
  atsConnections: PanelAtsConnection[]
  companyNote: string
  feeds: EmployerFeedItem[]
  batches: ImportBatchItem[]
  auditLogs: AuditLogItem[]
}

/* ---------- Estados de un aviso, en palabras simples ---------- */

export type OfferStage =
  | "live"
  | "review"
  | "changes"
  | "unconfirmed"
  | "rejected"
  | "draft"
  | "paused"
  | "closed"
  | "expired"

export function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function offerStage(o: PanelOffer, today = todayIso()): OfferStage {
  if (o.workflow_status === "draft") return "draft"
  if (o.moderation_status === "pending_verification") return "unconfirmed"
  if (o.moderation_status === "rejected") return "rejected"
  if (o.moderation_status === "changes_requested") return "changes"
  if (o.workflow_status === "paused") return "paused"
  if (o.workflow_status === "closed" || o.workflow_status === "expired") return o.workflow_status === "expired" ? "expired" : "closed"
  if (o.valid_through && o.valid_through < today && o.availability !== "closed") return "expired"
  if (o.moderation_status === "pending_review" || o.workflow_status === "pending_review") return "review"
  if (o.availability === "active") return o.valid_through && o.valid_through < today ? "expired" : "live"
  return "closed"
}

export const STAGE_META: Record<OfferStage, { label: string; tone: "live" | "wait" | "alert" | "muted"; hint: string }> = {
  live: { label: "Publicado", tone: "live", hint: "Visible en MiApoyo y recibiendo postulaciones." },
  review: { label: "En revisión", tone: "wait", hint: "Lo revisamos antes de mostrarlo. Suele tomar menos de un día hábil." },
  changes: { label: "Requiere cambios", tone: "alert", hint: "Revisa el comentario de moderación, edítalo y se revisa de nuevo." },
  unconfirmed: { label: "Confirma tu correo", tone: "wait", hint: "Abre el enlace que te enviamos para pasarlo a revisión." },
  rejected: { label: "No publicado", tone: "alert", hint: "No cumplió las reglas para empleadores." },
  draft: { label: "Borrador", tone: "muted", hint: "Solo lo ves tú. Publícalo cuando esté listo." },
  paused: { label: "Pausado", tone: "muted", hint: "Oculto temporalmente. Puedes volver a publicarlo." },
  closed: { label: "Cerrado", tone: "muted", hint: "Ya no recibe postulaciones." },
  expired: { label: "Vencido", tone: "muted", hint: "Cumplió su vigencia. Renuévalo para volver a mostrarlo." },
}

export type OfferFilter = "todos" | "activos" | "revision" | "borradores" | "cerrados"

export const OFFER_FILTERS: Array<{ key: OfferFilter; label: string; stages: OfferStage[] | null }> = [
  { key: "todos", label: "Todos", stages: null },
  { key: "activos", label: "Publicados", stages: ["live"] },
  { key: "revision", label: "En revisión", stages: ["review", "changes", "unconfirmed", "rejected"] },
  { key: "borradores", label: "Borradores y pausados", stages: ["draft", "paused"] },
  { key: "cerrados", label: "Cerrados", stages: ["closed", "expired"] },
]

export function daysUntil(dateIso: string | null, today = todayIso()) {
  if (!dateIso) return null
  const a = Date.parse(`${today}T00:00:00Z`)
  const b = Date.parse(`${dateIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return Math.round((b - a) / 86_400_000)
}

/** Avisos creados desde el panel (con empresa registrada) usan las acciones nuevas; los antiguos, las de dominio. */
export function isManagedOffer(o: PanelOffer) {
  return Boolean(o.employer_id)
}

/* ---------- Postulaciones ---------- */

export const PIPELINE: Array<{ key: ApplicationStatus; label: string; short: string; color: string; soft: string }> = [
  { key: "recibida", label: "Nuevas", short: "Nueva", color: "var(--app-sky)", soft: "var(--app-sky-soft)" },
  { key: "en_revision", label: "En revisión", short: "En revisión", color: "var(--app-orange)", soft: "var(--app-orange-soft)" },
  { key: "entrevista", label: "Entrevista", short: "Entrevista", color: "var(--app-violet)", soft: "var(--app-violet-soft)" },
  { key: "contratada", label: "Contratadas", short: "Contratada", color: "var(--app-mint)", soft: "var(--app-mint-soft)" },
  { key: "descartada", label: "Descartadas", short: "Descartada", color: "#9a9a9a", soft: "#f1f1f1" },
]

export function pipelineMeta(status: string) {
  return PIPELINE.find((p) => p.key === status) ?? PIPELINE[0]
}

export interface CvView {
  role: string
  location: string
  profile: string
  experience: Array<{ title: string; organization: string; period: string; description: string }>
  education: Array<{ title: string; organization: string; period: string }>
  skills: string[]
  languages: string[]
}

function str(v: unknown) {
  return typeof v === "string" ? v.trim() : ""
}

function entries(v: unknown) {
  return Array.isArray(v) ? (v.filter((e) => e && typeof e === "object") as Record<string, unknown>[]) : []
}

/** Lee el CV que el postulante adjuntó (el mismo formato del editor de CV de MiApoyo). */
export function readCv(payload: Record<string, unknown> | null): CvView | null {
  if (!payload || typeof payload !== "object") return null
  const content = (payload.content && typeof payload.content === "object" ? payload.content : payload) as Record<string, unknown>
  const basics = (content.basics && typeof content.basics === "object" ? content.basics : {}) as Record<string, unknown>
  const period = (e: Record<string, unknown>) => [str(e.from), str(e.to)].filter(Boolean).join(" – ")
  const view: CvView = {
    role: str(basics.role),
    location: str(basics.location),
    profile: str(content.profile),
    experience: entries(content.experience).map((e) => ({
      title: str(e.title),
      organization: str(e.organization),
      period: period(e),
      description: str(e.description),
    })),
    education: entries(content.education).map((e) => ({ title: str(e.title), organization: str(e.organization), period: period(e) })),
    skills: Array.isArray(content.skills) ? content.skills.map(str).filter(Boolean) : [],
    languages: entries(content.languages).map((e) => [str(e.title), str(e.organization)].filter(Boolean).join(" · ")),
  }
  const empty =
    !view.role && !view.profile && view.experience.length === 0 && view.education.length === 0 && view.skills.length === 0
  return empty ? null : view
}

/* ---------- Formato ---------- */

const num = new Intl.NumberFormat("es-CL")
export const fmtNumber = (n: number) => num.format(n)

export function fmtSalary(salary: PanelOffer["salary"]) {
  if (!salary || (!salary.min && !salary.max)) return null
  const short = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 2 })} M` : `$${Math.round(n / 1000)} mil`)
  const range = salary.min && salary.max ? `${short(salary.min)} – ${short(salary.max)}` : short((salary.min ?? salary.max) as number)
  return `${range} ${salary.basis === "bruto" ? "brutos" : "líquidos"}`
}

export function fmtRelative(iso: string | null) {
  if (!iso) return ""
  const ms = Date.now() - Date.parse(iso)
  if (!Number.isFinite(ms)) return ""
  const h = Math.floor(ms / 3_600_000)
  if (h < 1) return "recién"
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  if (d === 1) return "ayer"
  if (d < 30) return `hace ${d} días`
  return new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "short" })
}

export function fmtDate(iso: string | null) {
  if (!iso) return "—"
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" })
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? "")).toUpperCase() || "?"
}

export const MODALITY_LABEL: Record<string, string> = { presencial: "Presencial", hibrido: "Híbrido", remoto: "Remoto" }

export const ROLE_LABEL: Record<EmployerRole, string> = {
  propietario: "Propietario",
  administrador: "Administrador",
  reclutador: "Reclutador",
  lector: "Solo lectura",
}

export const ROLE_HINT: Record<EmployerRole, string> = {
  propietario: "Todo, incluida la actividad del equipo.",
  administrador: "Todo menos ver la actividad.",
  reclutador: "Avisos, postulantes y talento.",
  lector: "Solo mira las cifras.",
}

export const EMPLOYER_STATUS_META: Record<EmployerCompanySummary["status"], { label: string; tone: "live" | "wait" | "alert" }> = {
  pending_review: { label: "En verificación", tone: "wait" },
  verified: { label: "Verificada", tone: "live" },
  trusted: { label: "Verificada", tone: "live" },
  suspended: { label: "Suspendida", tone: "alert" },
}

/* ---------- Borrador de aviso (publicar y editar) ---------- */

export interface OfferDraft {
  title: string
  description: string
  regionSlug: string
  comuna: string
  modality: "presencial" | "hibrido" | "remoto"
  schedule: "completa" | "parcial" | "turnos" | "practica"
  contract: "indefinido" | "plazo-fijo" | "obra" | "honorarios" | "practica"
  salaryMin: number | null
  salaryMax: number | null
  salaryBasis: "liquido" | "bruto"
  showSalary: boolean
  applyMode: "internal" | "external"
  applyUrl: string
  skills: string[]
  requirements: string[]
}

export const EMPTY_DRAFT: OfferDraft = {
  title: "",
  description: "",
  regionSlug: "metropolitana",
  comuna: "",
  modality: "presencial",
  schedule: "completa",
  contract: "indefinido",
  salaryMin: null,
  salaryMax: null,
  salaryBasis: "liquido",
  showSalary: true,
  applyMode: "internal",
  applyUrl: "",
  skills: [],
  requirements: [],
}

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T): T =>
  value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback

export function offerToDraft(o: PanelOffer): OfferDraft {
  return {
    title: o.title,
    description: o.description,
    regionSlug: o.region_slug ?? "",
    comuna: o.comuna ?? "",
    modality: pick(o.modality, ["presencial", "hibrido", "remoto"] as const, "presencial"),
    schedule: pick(o.schedule, ["completa", "parcial", "turnos", "practica"] as const, "completa"),
    contract: pick(o.contract, ["indefinido", "plazo-fijo", "obra", "honorarios", "practica"] as const, "indefinido"),
    salaryMin: o.salary?.min ?? null,
    salaryMax: o.salary?.max ?? null,
    salaryBasis: o.salary?.basis === "bruto" ? "bruto" : "liquido",
    showSalary: o.show_salary !== false,
    applyMode: o.apply_mode === "external" ? "external" : "internal",
    applyUrl: o.apply_mode === "external" ? (o.url ?? "") : "",
    skills: o.skills ?? [],
    requirements: [],
  }
}

export const SCHEDULE_LABEL: Record<OfferDraft["schedule"], string> = {
  completa: "Jornada completa",
  parcial: "Jornada parcial",
  turnos: "Por turnos",
  practica: "Práctica",
}

export const CONTRACT_LABEL: Record<OfferDraft["contract"], string> = {
  indefinido: "Indefinido",
  "plazo-fijo": "Plazo fijo",
  obra: "Por obra o faena",
  honorarios: "Honorarios",
  practica: "Práctica",
}

export type OfferAction = "pause" | "publish" | "close" | "renew"

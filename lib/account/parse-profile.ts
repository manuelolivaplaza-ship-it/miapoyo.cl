import type { LocalProfile } from "@/lib/alerts/types"

// Validación liviana del perfil que llega de /api/cuenta. Replica profileSchema (lib/alerts/types.ts)
// sin cargar zod en el bundle de todas las páginas: mismos tipos, mismos límites, mismos valores por
// defecto y mismas claves descartadas. Si cambias ese esquema, cambia también este archivo.

type Obj = Record<string, unknown>

const FAIL = Symbol("fail")
type Parsed<T> = T | typeof FAIL

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v)

const LOCATION_MODES = ["local", "remoto", "ambas"]
const SCHEDULES = ["completa", "parcial", "turnos", "4x3", "7x7", "practica"]
const ALERT_FREQUENCIES = ["diaria", "semanal", "inmediata"]
const EDUCATION_STATUSES = ["Titulado", "En curso", "Certificación", "Egresado"]

/** Campo con valor por defecto: solo undefined activa el valor por defecto, cualquier otro valor se valida. */
function withDefault<T>(value: unknown, fallback: T, parse: (v: unknown) => Parsed<T>): Parsed<T> {
  return value === undefined ? fallback : parse(value)
}

function str(min: number, max: number, trim: boolean) {
  return (v: unknown): Parsed<string> => {
    if (typeof v !== "string") return FAIL
    const out = trim ? v.trim() : v
    return out.length >= min && out.length <= max ? out : FAIL
  }
}

const anyString = (v: unknown): Parsed<string> => (typeof v === "string" ? v : FAIL)

function num(opts: { int?: boolean; min: number; max: number }) {
  return (v: unknown): Parsed<number> => {
    if (typeof v !== "number" || !Number.isFinite(v)) return FAIL
    if (opts.int && !Number.isSafeInteger(v)) return FAIL
    return v >= opts.min && v <= opts.max ? v : FAIL
  }
}

function nullable<T>(parse: (v: unknown) => Parsed<T>) {
  return (v: unknown): Parsed<T | null> => (v === null ? null : parse(v))
}

function oneOf(values: readonly string[]) {
  return (v: unknown): Parsed<string> => (typeof v === "string" && values.includes(v) ? v : FAIL)
}

function bool(v: unknown): Parsed<boolean> {
  return typeof v === "boolean" ? v : FAIL
}

function list<T>(parse: (v: unknown) => Parsed<T>, max?: number) {
  return (v: unknown): Parsed<T[]> => {
    if (!Array.isArray(v)) return FAIL
    if (max !== undefined && v.length > max) return FAIL
    const out: T[] = []
    for (const item of v) {
      const parsed = parse(item)
      if (parsed === FAIL) return FAIL
      out.push(parsed)
    }
    return out
  }
}

function parseRadar(v: unknown): Parsed<NonNullable<LocalProfile["radar"]>> {
  if (!isObj(v)) return FAIL
  const roles = withDefault<string[]>(v.roles, [], list(str(1, 90, true), 6))
  const region = withDefault(v.region, "", str(0, 50, false))
  const comuna = withDefault(v.comuna, "", str(0, 85, true))
  const locationMode = withDefault(v.locationMode, "ambas", oneOf(LOCATION_MODES))
  const schedule = withDefault(v.schedule, "", (x) => (x === "" ? "" : oneOf(SCHEDULES)(x)))
  const minSalary = withDefault<number | null>(v.minSalary, null, nullable(num({ int: true, min: 0, max: 50_000_000 })))
  const years = withDefault<number | null>(v.years, null, nullable(num({ min: 0, max: 60 })))
  const skills = withDefault<string[]>(v.skills, [], list(str(1, 70, true), 30))
  const alerts = withDefault(v.alerts, true, bool)
  const alertFrequency = withDefault(v.alertFrequency, "diaria", oneOf(ALERT_FREQUENCIES))
  const excludedCompanies = withDefault<string[]>(v.excludedCompanies, [], list(str(1, 120, true), 40))
  const excludedKeywords = withDefault<string[]>(v.excludedKeywords, [], list(str(1, 80, true), 40))
  const fields = [roles, region, comuna, locationMode, schedule, minSalary, years, skills, alerts, alertFrequency, excludedCompanies, excludedKeywords]
  if (fields.includes(FAIL as never)) return FAIL
  return {
    roles, region, comuna, locationMode, schedule, minSalary, years, skills, alerts, alertFrequency, excludedCompanies, excludedKeywords,
  } as NonNullable<LocalProfile["radar"]>
}

function parseWork(v: unknown): Parsed<NonNullable<LocalProfile["workHistory"]>[number]> {
  if (!isObj(v)) return FAIL
  const id = str(1, 60, true)(v.id)
  const role = str(1, 120, true)(v.role)
  const company = str(1, 120, true)(v.company)
  const from = withDefault(v.from, "", str(0, 40, true))
  const to = withDefault(v.to, "", str(0, 40, true))
  const current = withDefault(v.current, false, bool)
  const achievements = withDefault(v.achievements, "", str(0, 1000, true))
  if ([id, role, company, from, to, current, achievements].includes(FAIL as never)) return FAIL
  return { id, role, company, from, to, current, achievements } as NonNullable<LocalProfile["workHistory"]>[number]
}

function parseEducation(v: unknown): Parsed<NonNullable<LocalProfile["educationHistory"]>[number]> {
  if (!isObj(v)) return FAIL
  const id = str(1, 60, true)(v.id)
  const degree = str(1, 140, true)(v.degree)
  const institution = str(1, 140, true)(v.institution)
  const year = withDefault(v.year, "", str(0, 40, true))
  const status = withDefault(v.status, "Titulado", oneOf(EDUCATION_STATUSES))
  if ([id, degree, institution, year, status].includes(FAIL as never)) return FAIL
  return { id, degree, institution, year, status } as NonNullable<LocalProfile["educationHistory"]>[number]
}

const OPTIONAL_STRINGS = [
  "updatedAt", "email", "name", "phone", "region", "linkedinUrl", "cargo", "headline", "experience", "education", "modality", "summary",
] as const

/** Devuelve el perfil validado o null si no cumple profileSchema. */
export function parseProfile(input: unknown): LocalProfile | null {
  if (!isObj(input)) return null
  const id = str(1, Infinity, false)(input.id)
  const createdAt = anyString(input.createdAt)
  if (id === FAIL || createdAt === FAIL) return null
  const out: Obj = { id, createdAt }
  for (const key of OPTIONAL_STRINGS) {
    const value = input[key]
    if (value === undefined) continue
    const parsed = anyString(value)
    if (parsed === FAIL) return null
    out[key] = parsed
  }
  if (input.workHistory !== undefined) {
    const parsed = list(parseWork)(input.workHistory)
    if (parsed === FAIL) return null
    out.workHistory = parsed
  }
  if (input.educationHistory !== undefined) {
    const parsed = list(parseEducation)(input.educationHistory)
    if (parsed === FAIL) return null
    out.educationHistory = parsed
  }
  if (input.radar !== undefined) {
    const parsed = parseRadar(input.radar)
    if (parsed === FAIL) return null
    out.radar = parsed
  }
  if (input.onboardingCompleted !== undefined) {
    const parsed = bool(input.onboardingCompleted)
    if (parsed === FAIL) return null
    out.onboardingCompleted = parsed
  }
  return out as LocalProfile
}

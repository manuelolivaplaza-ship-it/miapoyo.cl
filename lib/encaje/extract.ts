import encajeConfig from "@/data/config/encaje.json"
import { canonicalSkill, findSkills, normalize } from "./dictionary"
import { cleanTitle, occupationForCargoSlug, occupationForTitle, secondaryOccupationForTitle } from "./occupations"
import type {
  EducationLevel,
  EnglishLevel,
  OfferFeatures,
  OfferInput,
  RemoteScope,
  SeniorityLevel,
  WorkModality,
} from "./types"

// Extracción determinista de campos estructurados de una oferta: diccionario + reglas.
// Sin red ni LLM. Si no alcanza, marca la oferta como «ambigua» para que la ingesta la mande
// al LLM barato (lib/encaje/llm.ts), que corre una sola vez por oferta y queda en caché.

export const EXTRACTOR_VERSION = 1

const EDUCATION_ORDER: EducationLevel[] = ["", "basica", "media", "tecnica", "universitaria", "postgrado"]
const ENGLISH_ORDER: EnglishLevel[] = ["", "basico", "intermedio", "avanzado"]

export function educationRank(level: EducationLevel): number {
  return EDUCATION_ORDER.indexOf(level)
}
export function englishRank(level: EnglishLevel): number {
  return ENGLISH_ORDER.indexOf(level)
}

const PREFERRED_CUE = /\b(deseable|deseables|valorable|valorables|se valora|valoraremos|plus|nice to have|idealmente|preferentemente|preferible|bonus|sera un plus|es un plus|ojala|optional|preferred)\b/
const MANDATORY_CUE = /\b(excluyente|excluyentes|indispensable|indispensables|imprescindible|obligatorio|obligatoria|must have|mandatory|required|requisito excluyente)\b/
const REQUIRED_HEADER = /\b(requisitos|requerimientos|requirements|que buscamos|buscamos|perfil del cargo|perfil requerido|lo que necesitas|what you bring|qualifications)\b/
const PREFERRED_HEADER = /^(deseable|deseables|valorable|valorables|nice to have|plus|bonus|se valorara|suma puntos)\b/
const OTHER_HEADER = /\b(ofrecemos|beneficios|benefits|we offer|que ofrecemos|condiciones)\b/

function clauses(raw: string): string[] {
  return raw
    .split(/[\n\r•·;]+|(?<=[.!?])\s+|\s[-–]\s/)
    .map((c) => normalize(c))
    .filter(Boolean)
}

function seniorityFromTitle(title: string): SeniorityLevel | null {
  const t = ` ${cleanTitle(title)} `
  if (/ (practica|practicante|intern|internship|trainee|pasantia|alumno en practica) /.test(t)) return "practica"
  if (/ (head|director|directora|gerente|subgerente|manager|jefe|jefa|lead|lider|principal|staff|chief) /.test(t)) return "lider"
  if (/ (semi senior|semisenior|semi sr|ssr|mid|mid level|semi) /.test(t)) return "semi"
  if (/ (senior|sr|experto|experta|expert) /.test(t)) return "senior"
  if (/ (junior|jr|entry level|recien titulado|recien titulada|sin experiencia) /.test(t)) return "junior"
  return null
}

function seniorityFromSource(raw: string | null | undefined): SeniorityLevel | null {
  if (raw === "inicial") return "junior"
  if (raw === "intermedia") return "semi"
  if (raw === "avanzada") return "senior"
  return null
}

/** Años de experiencia pedidos y si son excluyentes. */
function extractYears(parts: string[]): { years: number | null; mandatory: boolean } {
  let best: { years: number; mandatory: boolean } | null = null
  const patterns = [
    /(?:al menos|minimo|minima|min|mas de|sobre|desde)?\s*(\d{1,2})\s*(?:\+|o mas)?\s*anos?\s*(?:de\s+)?(?:experiencia|exp)\b/,
    /experiencia\s+(?:laboral\s+)?(?:minima\s+)?(?:de\s+)?(?:al menos\s+)?(\d{1,2})\s*(?:\+|o mas)?\s*anos?/,
    /(\d{1,2})\s*\+?\s*years?\s*(?:of\s+)?(?:professional\s+|relevant\s+|hands on\s+)?experience/,
    /(\d{1,2})\s*(?:a|-)\s*\d{1,2}\s*anos?\s*(?:de\s+)?experiencia/,
  ]
  for (const part of parts) {
    for (const re of patterns) {
      const m = part.match(re)
      if (!m) continue
      const years = Number(m[1])
      if (!Number.isFinite(years) || years > 25) continue
      const preferred = PREFERRED_CUE.test(part)
      const mandatory = MANDATORY_CUE.test(part)
      // Si el aviso dice «deseable», no sube el requisito mínimo.
      if (preferred && !mandatory) continue
      if (!best || years > best.years) best = { years, mandatory }
    }
    if (/\b(sin experiencia|no se requiere experiencia|no requiere experiencia|no excluyente la experiencia)\b/.test(part)) {
      best = best ?? { years: 0, mandatory: false }
    }
  }
  return best ? { years: best.years, mandatory: best.mandatory } : { years: null, mandatory: false }
}

function extractEducation(parts: string[]): { level: EducationLevel; mandatory: boolean } {
  const found: { level: EducationLevel; mandatory: boolean }[] = []
  for (const part of parts) {
    const mandatory = MANDATORY_CUE.test(part)
    if (/\b(magister|master|mba|doctorado|phd|postgrado|postitulo)\b/.test(part) && !PREFERRED_CUE.test(part)) found.push({ level: "postgrado", mandatory })
    if (/\b(titulo profesional|titulado|titulada|profesional titulado|universitari[oa]|licenciad[oa]|bachelor|degree in|carrera profesional|ingenieria civil|ingenieria comercial|egresad[oa] de (?:la carrera de )?ingenieria)\b/.test(part)) found.push({ level: "universitaria", mandatory })
    if (/\b(tecnico de nivel superior|tecnico profesional|titulo tecnico|carrera tecnica|tecnico titulado|tecnica titulada|instituto profesional|cft|centro de formacion tecnica|tecnico en)\b/.test(part)) found.push({ level: "tecnica", mandatory })
    if (/\b(ensenanza media|cuarto medio|4 medio|4to medio|educacion media|licencia de ensenanza media)\b/.test(part)) found.push({ level: "media", mandatory })
  }
  if (found.length === 0) return { level: "", mandatory: false }
  // «Técnico o profesional»: vale el nivel más bajo aceptado.
  const lowest = found.reduce((a, b) => (educationRank(a.level) <= educationRank(b.level) ? a : b))
  return { level: lowest.level, mandatory: found.some((f) => f.mandatory && f.level === lowest.level) }
}

function extractEnglish(parts: string[], title: string, language: string | null | undefined, requiresEnglish?: boolean): { level: EnglishLevel; mandatory: boolean } {
  const t = cleanTitle(title)
  let level: EnglishLevel = ""
  let mandatory = false
  const bump = (l: EnglishLevel, m: boolean) => {
    if (englishRank(l) > englishRank(level)) level = l
    mandatory = mandatory || m
  }
  if (/\b(bilingue|bilingual|english required|ingles requerido|ingles avanzado)\b/.test(t)) bump("avanzado", true)
  for (const part of parts) {
    if (!/\b(ingles|english)\b/.test(part)) continue
    const m = MANDATORY_CUE.test(part)
    const pref = PREFERRED_CUE.test(part)
    if (/\b(avanzado|fluido|fluent|bilingue|bilingual|nativo|native|c1|c2|proficient|advanced|conversacional avanzado)\b/.test(part)) bump("avanzado", m && !pref)
    else if (/\b(intermedio|intermediate|b1|b2|conversacional|tecnico|lectura tecnica)\b/.test(part)) bump("intermedio", m && !pref)
    else if (/\b(basico|basic|a2)\b/.test(part)) bump("basico", m && !pref)
    else bump(pref ? "basico" : "intermedio", m && !pref)
  }
  // Aviso escrito en inglés para trabajar en Chile o remoto: se necesita inglés de trabajo.
  if (language === "en") bump("avanzado", false)
  if (requiresEnglish) bump("intermedio", true)
  return { level, mandatory }
}

function remoteScope(input: OfferInput, text: string): RemoteScope | null {
  if (input.modality !== "remoto") return null
  if (!input.isInternationalRemote) return "chile"
  const t = ` ${normalize(`${input.title} ${text}`)} `
  if (/ (us only|usa only|united states only|mexico only|europe only|eu only|uk only|canada only|must reside in the us|based in the us|based in europe|us based|us residents|solo mexico|residir en mexico|residencia en mexico) /.test(t)) return "extranjero"
  if (/ (latam|latin america|latinoamerica|south america|chile|americas) /.test(t)) return "latam"
  return "global"
}

function monthlyClp(salary: OfferInput["salary"]): { min: number | null; max: number | null } | null {
  if (!salary || (salary.min === undefined && salary.max === undefined)) return null
  const rate = salary.currency === "USD" ? encajeConfig.salary.usdClp : salary.currency === "CLP" || !salary.currency ? 1 : null
  if (rate === null) return null
  const factor = salary.period === "hora" ? 180 : salary.period === "año" || salary.period === "anual" ? 1 / 12 : 1
  const conv = (v: number | undefined) => (typeof v === "number" && v > 0 ? Math.round(v * rate * factor) : null)
  const min = conv(salary.min)
  const max = conv(salary.max)
  return min === null && max === null ? null : { min, max }
}

function asModality(raw: string | null | undefined): WorkModality | null {
  return raw === "presencial" || raw === "hibrido" || raw === "remoto" ? raw : null
}

export function extractOfferFeatures(input: OfferInput): OfferFeatures {
  const fullText = `${input.title}\n${input.text ?? ""}`
  const parts = clauses(fullText)

  // Habilidades: obligatorias o deseables según la frase y la sección donde aparecen.
  const required = new Set<string>()
  const preferred = new Set<string>()
  const mustHave = new Set<string>()
  let mode: "required" | "preferred" | "other" = "required"
  for (const part of parts) {
    if (PREFERRED_HEADER.test(part)) mode = "preferred"
    else if (REQUIRED_HEADER.test(part)) mode = "required"
    else if (OTHER_HEADER.test(part)) mode = "other"
    const skills = findSkills(part)
    if (skills.length === 0) continue
    const isPreferred = PREFERRED_CUE.test(part) || (mode === "preferred" && !MANDATORY_CUE.test(part))
    const isMandatory = MANDATORY_CUE.test(part) && !PREFERRED_CUE.test(part)
    for (const s of skills) {
      if (isPreferred) preferred.add(s)
      else if (mode !== "other" || isMandatory) required.add(s)
      else preferred.add(s)
      if (isMandatory) mustHave.add(s)
    }
  }
  for (const s of input.requiredSkills ?? []) {
    const k = canonicalSkill(s)
    if (k) required.add(k)
  }
  for (const s of input.preferredSkills ?? []) {
    const k = canonicalSkill(s)
    if (k && !required.has(k)) preferred.add(k)
  }
  for (const s of input.skills ?? []) {
    const k = canonicalSkill(s)
    if (k && !required.has(k) && !preferred.has(k)) required.add(k)
  }
  for (const s of required) preferred.delete(s)

  // Ocupación: taxonomía del conector, después el título.
  const byCargo = occupationForCargoSlug(input.cargoSlug)
  const byTitle = occupationForTitle(input.title)
  const alt = secondaryOccupationForTitle(input.title)
  const occupation = byTitle
    ? { code: byTitle.code, label: byTitle.label, source: byTitle.source, alt }
    : byCargo
      ? { code: byCargo.code, label: byCargo.label, source: "cargo" as const }
      : input.ciuoCode
        ? { code: input.ciuoCode, label: null, source: "cargo" as const }
        : { code: null, label: null, source: null }

  const years = extractYears(parts)
  const minYears = input.minYears ?? years.years
  const education = extractEducation(parts)
  const english = extractEnglish(parts, input.title, input.language, input.requiresEnglish)
  const seniority =
    seniorityFromTitle(input.title) ??
    seniorityFromSource(input.seniority) ??
    (minYears === null ? null : minYears === 0 ? "junior" : minYears <= 2 ? "junior" : minYears <= 4 ? "semi" : minYears <= 8 ? "senior" : "lider")

  const textLength = (input.text ?? "").length
  // Ambigua: el diccionario no reconoce el cargo, o hay texto de sobra y ninguna habilidad.
  const ambiguous = occupation.code === null || (required.size + preferred.size === 0 && textLength >= 400)

  return {
    v: EXTRACTOR_VERSION,
    occupation,
    required: [...required].slice(0, 24),
    preferred: [...preferred].slice(0, 16),
    mustHave: [...mustHave].slice(0, 8),
    minYears: minYears ?? null,
    yearsMandatory: years.mandatory,
    seniority,
    modality: asModality(input.modality),
    regionSlug: input.regionSlug ?? null,
    comuna: input.comuna ?? null,
    remoteScope: remoteScope(input, input.text ?? ""),
    salary: monthlyClp(input.salary ?? null),
    education: education.level,
    educationMandatory: education.mandatory,
    english: english.level,
    englishMandatory: english.mandatory,
    llm: false,
    ambiguous,
  }
}

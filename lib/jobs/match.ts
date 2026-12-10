import calceConfig from "@/data/config/calce.json"
import habilidadesSinonimos from "@/data/config/habilidades-sinonimos.json"
import type { CatalogOffer, SearchProfile } from "./catalog-model"
import type { CargoRef, Modality, NormalizedOffer, Schedule } from "./types"

// Motor unificado de calce explicable. Función pura, sin efectos secundarios.

export const CALCE_CONFIG = calceConfig
export const UNIFIED_HIGH_MATCH = calceConfig.highMatchThreshold
export const UNIFIED_PARTIAL_CAP = calceConfig.partialCap
export const MIN_COMPARABLE_OFFERS = calceConfig.minComparableOffers

export interface AlertCriteria {
  /** Slugs de cargos. Vacío: cualquier cargo. */
  cargos: string[]
  /** Slugs de regiones. Vacío: todo Chile. */
  regions: string[]
  modalities: Modality[]
  schedules: Schedule[]
  /** Sueldo mínimo mensual en CLP. */
  minSalary?: number
}

export interface MatchContext {
  /** Taxonomía de cargos (data/official/cargos.json). */
  cargos: CargoRef[]
  /** Habilidades del CV guardado, si existe. */
  cvSkills?: string[]
}

export type Dimension = "cargo" | "región" | "modalidad" | "jornada" | "sueldo" | "habilidades"
type Verdict = "ok" | "fail" | "unknown" | "na"

export interface MatchResult {
  /** 0 a 100, sobre las dimensiones que la alerta usa. */
  score: number
  /** true si ninguna dimensión pedida falla. */
  matches: boolean
  matched: Dimension[]
  failed: Dimension[]
  /** Dimensiones pedidas que la oferta no declara (por ejemplo, sueldo). */
  unknown: Dimension[]
  /** Habilidades de la oferta que el CV no tiene. */
  missingSkills: string[]
  /** «calza: cargo y región; falta: Power BI» */
  reasons: string
  partial: boolean
  calza: string[]
  teFalta: string[]
  noSabemos: string[]
  missingRequired: string[]
  presentSkills: string[]
  high: boolean
}

export interface UnifiedMatchResult {
  score: number
  partial: boolean
  lacksRequirements: boolean
  calza: string[]
  teFalta: string[]
  noSabemos: string[]
  missingRequired: string[]
  presentSkills: string[]
  high: boolean
  located: boolean
  fitsRole: boolean
  relatedRole: boolean
  experienceFits: boolean
  missingMentioned: string[]
  missing: string[]
  differences: string[]
}

// El radar normaliza los mismos t\u00edtulos y habilidades miles de veces por c\u00e1lculo: se memoiza el
// resultado (funci\u00f3n pura) en un mapa acotado que se vac\u00eda al llenarse.
const NORMALIZED_CACHE_LIMIT = 20_000
const normalizedCache = new Map<string, string>()

export function normalizeText(s: string): string {
  const cached = normalizedCache.get(s)
  if (cached !== undefined) return cached
  const normalized = s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9+#. ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  if (s.length <= 400) {
    if (normalizedCache.size >= NORMALIZED_CACHE_LIMIT) normalizedCache.clear()
    normalizedCache.set(s, normalized)
  }
  return normalized
}

const SYNONYM_TO_CANONICAL = new Map<string, string>()
for (const [canonical, variants] of Object.entries(habilidadesSinonimos.synonyms)) {
  const canonKey = normalizeText(canonical)
  if (canonKey) SYNONYM_TO_CANONICAL.set(canonKey, canonKey)
  for (const variant of variants) {
    const varKey = normalizeText(variant)
    if (varKey) SYNONYM_TO_CANONICAL.set(varKey, canonKey)
  }
}

export function canonicalSkillKey(skill: string): string {
  const norm = normalizeText(skill)
  if (!norm) return ""
  return SYNONYM_TO_CANONICAL.get(norm) ?? norm
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const h = ` ${normalizeText(haystack).replace(/[.]+(?=\s|$)/g, "")} `
  const p = normalizeText(phrase)
  return p.length > 0 && h.includes(` ${p} `)
}

const DIRECT_ROLE_ALIASES: Record<string, string[]> = {
  "analista-de-datos": ["data analyst", "analytics analyst", "analista de datos"],
  "analista-bi": ["business intelligence analyst", "bi analyst", "analista de inteligencia de negocios", "analista bi"],
  "desarrollador-de-software": [
    "desarrollador de software",
    "desarrolladora de software",
    "software developer",
    "software engineer",
    "ingeniero de software",
    "ingeniera de software",
  ],
  "contador-auditor": ["contador auditor", "contadora auditora", "accountant", "auditor contable"],
  enfermeria: ["enfermero", "enfermera", "registered nurse", "staff nurse", "enfermería"],
  "ejecutivo-comercial": [
    "ejecutivo comercial",
    "ejecutiva comercial",
    "ejecutivo de ventas",
    "sales executive",
    "sales representative",
    "account executive",
  ],
}

function similarRoleTitle(title: string, goal: string): boolean {
  if (containsPhrase(title, goal)) return true
  const words = normalizeText(goal)
    .split(" ")
    .filter((word) => word.length > 3)
  return words.length >= 2 && words.every((word) => containsPhrase(title, word))
}

function roleMatchesOffer(title: string, cargoSlug: string | undefined, goal: string): boolean {
  if (similarRoleTitle(title, goal) || normalizeText(goal).replace(/ /g, "-") === cargoSlug) return true
  return Object.values(DIRECT_ROLE_ALIASES).some(
    (aliases) =>
      aliases.some((alias) => normalizeText(goal) === normalizeText(alias)) &&
      aliases.some((alias) => containsPhrase(title, alias)),
  )
}

export function allowedOfferLocation(
  profile: Pick<SearchProfile, "locationMode" | "region" | "comuna">,
  offer: Pick<CatalogOffer, "modality" | "regionSlug" | "comuna">,
): boolean {
  if (offer.modality === "remoto") return profile.locationMode !== "local"
  if (profile.locationMode === "remoto") return false
  if (profile.region && offer.regionSlug !== profile.region) return false
  return !profile.comuna || normalizeText(offer.comuna ?? "") === normalizeText(profile.comuna)
}

// Un solo formateador: crearlo por oferta era lo más caro del radar.
const listFormatEs = new Intl.ListFormat("es-CL", { type: "conjunction" })
const listEs = (items: string[]) => listFormatEs.format(items)

/**
 * Motor unificado de calce usando pesos de data/config/calce.json y sinónimos de data/config/habilidades-sinonimos.json.
 */
export function evaluateUnifiedMatch(
  profile: SearchProfile,
  offer: CatalogOffer,
  opts: { codeForTitle?: (title: string) => string | undefined } = {},
): UnifiedMatchResult {
  const weights = calceConfig.weights
  const factors: {
    weight: number
    value: number
    mustMatch?: boolean
    positive?: string
    negative?: string
    unknown?: string
  }[] = []

  const fitsRole = profile.roles.some((role) => roleMatchesOffer(offer.title, offer.cargoSlug, role))
  const relatedRole =
    !fitsRole &&
    Boolean(
      offer.ciuoCode &&
        opts.codeForTitle &&
        profile.roles.some((role) => opts.codeForTitle?.(role) === offer.ciuoCode),
    )

  if (profile.roles.length > 0) {
    factors.push({
      weight: weights.role,
      value: fitsRole ? 1 : relatedRole ? 0.35 : 0,
      positive: "cargo objetivo",
      negative: "cargo distinto",
    })
  }

  const located = allowedOfferLocation(profile, offer)
  const haveLocation = offer.modality === "remoto" || Boolean(offer.regionSlug || offer.comuna)
  factors.push({
    weight: weights.location,
    value: located && haveLocation ? 1 : 0,
    positive: offer.modality === "remoto" ? "modalidad remota" : "ubicación",
    negative: !located ? "ubicación o modalidad" : undefined,
    unknown: located && !haveLocation ? "ubicación" : undefined,
  })

  if (profile.schedule) {
    factors.push({
      weight: weights.schedule,
      value: profile.schedule === offer.schedule ? 1 : 0,
      mustMatch: true,
      positive: "jornada",
      negative: offer.schedule ? "jornada distinta" : undefined,
      unknown: !offer.schedule ? "jornada" : undefined,
    })
  }

  if (profile.minSalary !== null) {
    const salary = offer.salary
    const comparable = salary?.currency === "CLP" && salary.period === "mes"
    const ceiling = comparable ? (salary.max ?? salary.min) : undefined
    factors.push({
      weight: weights.salary,
      value: ceiling !== undefined && ceiling >= profile.minSalary ? 1 : 0,
      mustMatch: true,
      positive: "rango de sueldo",
      negative: ceiling !== undefined ? "sueldo bajo tu objetivo" : undefined,
      unknown: ceiling === undefined ? "sueldo mensual en CLP" : undefined,
    })
  }

  const expectedYears = offer.minYears
  const hasExperienceInput = profile.years !== null && expectedYears !== undefined
  const experienceFits = profile.years !== null && expectedYears !== undefined && profile.years >= expectedYears
  if (expectedYears !== undefined) {
    factors.push({
      weight: weights.experience,
      value: experienceFits ? 1 : 0,
      mustMatch: true,
      positive: "experiencia requerida",
      negative: hasExperienceInput ? "experiencia solicitada" : undefined,
      unknown: !hasExperienceInput ? "años de experiencia" : undefined,
    })
  }

  const possessed = new Set(profile.skills.map(canonicalSkillKey).filter(Boolean))
  const reqList = offer.requiredSkills?.length ? offer.requiredSkills : offer.skills
  const prefList = offer.preferredSkills ?? []
  const requiredKeys = new Set(reqList.map(canonicalSkillKey).filter(Boolean))

  const uniqueSkillsMap = new Map<string, string>()
  for (const s of [...reqList, ...prefList, ...offer.skills]) {
    const k = canonicalSkillKey(s)
    if (k && !uniqueSkillsMap.has(k)) uniqueSkillsMap.set(k, s)
  }
  const allClaimed = [...uniqueSkillsMap.values()]
  const presentSkills = allClaimed.filter((s) => possessed.has(canonicalSkillKey(s)))
  const missing = profile.skills.length > 0 ? allClaimed.filter((s) => !possessed.has(canonicalSkillKey(s))) : []
  const missingRequired = missing.filter((s) => requiredKeys.has(canonicalSkillKey(s)))
  const missingMentioned = missing.filter((s) => !requiredKeys.has(canonicalSkillKey(s)))

  if (reqList.length > 0) {
    const reqMatched = reqList.filter((s) => possessed.has(canonicalSkillKey(s))).length
    factors.push({
      weight: weights.requiredSkills,
      value: reqMatched / reqList.length,
      positive: reqMatched > 0 ? listEs(presentSkills.slice(0, 3)) : undefined,
      unknown: profile.skills.length === 0 ? "habilidades de tu perfil" : undefined,
    })
  }

  if (prefList.length > 0) {
    const prefMatched = prefList.filter((s) => possessed.has(canonicalSkillKey(s))).length
    factors.push({
      weight: weights.preferredSkills,
      value: prefMatched / prefList.length,
    })
  }

  const lacksRequirements = reqList.length === 0 && prefList.length === 0 && expectedYears === undefined
  const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0)
  const unknowns = factors.flatMap((f) => (f.unknown ? [f.unknown] : []))
  const noSabemos =
    profile.years !== null && expectedYears === undefined ? [...new Set([...unknowns, "años de experiencia"])] : unknowns

  const hasEvidence = experienceFits || presentSkills.some((s) => requiredKeys.has(canonicalSkillKey(s)))
  const partial = Boolean(lacksRequirements || unknowns.length > 0 || !hasEvidence || offer.availability === "unknown")

  const rawScore =
    totalWeight > 0 && (profile.roles.length > 0 || profile.skills.length > 0)
      ? Math.round((100 * factors.reduce((sum, f) => sum + f.weight * f.value, 0)) / totalWeight)
      : 0

  const maxAllowed = !fitsRole && profile.roles.length > 0
    ? calceConfig.highMatchThreshold - 1
    : partial
      ? calceConfig.partialCap
      : 100
  const score = Math.min(maxAllowed, rawScore)

  const respectsPreferences = factors.every((f) => !f.mustMatch || f.value > 0)
  const high =
    (profile.roles.length === 0 || fitsRole) &&
    located &&
    !partial &&
    score >= calceConfig.highMatchThreshold &&
    offer.availability !== "closed" &&
    respectsPreferences

  const positives = factors.flatMap((f) => (f.value > 0.65 && f.positive ? [f.positive] : []))
  if (presentSkills.length > 0 && !positives.some((p) => presentSkills.some((s) => p.includes(s)))) {
    positives.push(listEs(presentSkills.slice(0, 3)))
  }
  const differences = factors.flatMap((f) => (f.value === 0 && f.negative ? [f.negative] : []))

  const calza = [
    ...positives.slice(0, 2).map((p) => `Calza en ${p}.`),
    ...(relatedRole ? ["Ocupación relacionada por CIUO."] : []),
    ...(experienceFits ? ["Cumples los años de experiencia."] : []),
  ].slice(0, 3)

  const teFalta = [
    ...(missingRequired.length > 0 ? [`Faltan requeridas: ${listEs(missingRequired.slice(0, 3))}.`] : []),
    ...(missingMentioned.length > 0 ? [`También menciona: ${listEs(missingMentioned.slice(0, 3))}.`] : []),
    ...differences.map((d) => `Por revisar: ${d}.`),
  ].slice(0, 3)

  return {
    score,
    partial,
    lacksRequirements,
    calza,
    teFalta,
    noSabemos: noSabemos.slice(0, 4),
    missingRequired,
    presentSkills,
    high,
    located,
    fitsRole,
    relatedRole,
    experienceFits,
    missingMentioned,
    missing: missing.slice(0, 3),
    differences,
  }
}

/**
 * Calcula percentil local solo si hay >= minComparableOffers (20) ofertas comparables.
 * Nunca muestra percentil con menos de 20 ofertas.
 */
export function computeLocalPercentile(
  score: number,
  comparableScores: number[],
  minComparable = calceConfig.minComparableOffers,
): number | null {
  if (comparableScores.length < minComparable) return null
  const belowOrEqual = comparableScores.filter((s) => s <= score).length
  return Math.max(1, Math.min(99, Math.round((belowOrEqual / comparableScores.length) * 100)))
}

// --- Compatibilidad con AlertCriteria / NormalizedOffer ---

const ALERT_WEIGHTS: Record<Dimension, number> = {
  cargo: calceConfig.weights.role,
  región: calceConfig.weights.location,
  modalidad: Math.round(calceConfig.weights.location / 2),
  jornada: calceConfig.weights.schedule,
  sueldo: calceConfig.weights.salary,
  habilidades: calceConfig.weights.requiredSkills,
}

function cargoVerdict(criteria: AlertCriteria, offer: NormalizedOffer, ctx: MatchContext): Verdict {
  if (criteria.cargos.length === 0) return "na"
  for (const slug of criteria.cargos) {
    if (offer.cargoSlug === slug) return "ok"
    const cargo = ctx.cargos.find((c) => c.slug === slug)
    if (!cargo) continue
    if (offer.ciuoCode && cargo.ciuoCode && offer.ciuoCode === cargo.ciuoCode) return "ok"
    if ([cargo.name, ...cargo.synonyms].some((t) => containsPhrase(offer.title, t))) return "ok"
  }
  return "fail"
}

function salaryVerdict(criteria: AlertCriteria, offer: NormalizedOffer): Verdict {
  if (!criteria.minSalary) return "na"
  const top = offer.salaryMax ?? offer.salaryMin
  if (top === undefined) return "unknown"
  return top >= criteria.minSalary ? "ok" : "fail"
}

function skillsAnalysis(offer: NormalizedOffer, ctx: MatchContext): { verdict: Verdict; missing: string[]; present: string[] } {
  if (!ctx.cvSkills || ctx.cvSkills.length === 0 || offer.skills.length === 0) {
    return { verdict: "na", missing: [], present: [] }
  }
  const have = new Set(ctx.cvSkills.map(canonicalSkillKey).filter(Boolean))
  const present = offer.skills.filter((s) => have.has(canonicalSkillKey(s)))
  const missing = offer.skills.filter((s) => !have.has(canonicalSkillKey(s)))
  return { verdict: missing.length === 0 ? "ok" : "unknown", missing, present }
}

export function matchOffer(criteria: AlertCriteria, offer: NormalizedOffer, ctx: MatchContext): MatchResult {
  const skills = skillsAnalysis(offer, ctx)
  const verdicts: Record<Dimension, Verdict> = {
    cargo: cargoVerdict(criteria, offer, ctx),
    región: criteria.regions.length === 0 ? "na" : criteria.regions.includes(offer.regionSlug) ? "ok" : "fail",
    modalidad: criteria.modalities.length === 0 ? "na" : criteria.modalities.includes(offer.modality) ? "ok" : "fail",
    jornada: criteria.schedules.length === 0 ? "na" : criteria.schedules.includes(offer.schedule) ? "ok" : "fail",
    sueldo: salaryVerdict(criteria, offer),
    habilidades: skills.verdict,
  }

  const dims = Object.keys(ALERT_WEIGHTS) as Dimension[]
  const applicable = dims.filter((d) => verdicts[d] !== "na")
  const matched = applicable.filter((d) => verdicts[d] === "ok")
  const failed = applicable.filter((d) => verdicts[d] === "fail")
  const unknown = applicable.filter((d) => verdicts[d] === "unknown")

  const total = applicable.reduce((sum, d) => sum + ALERT_WEIGHTS[d], 0)
  const got = matched.reduce((sum, d) => sum + ALERT_WEIGHTS[d], 0)
  const partial = unknown.length > 0 || offer.skills.length === 0
  const rawScore = total === 0 ? 0 : Math.round((got / total) * 100)
  const score = partial ? Math.min(calceConfig.partialCap, rawScore) : rawScore

  const parts: string[] = []
  const shown = matched.filter((d) => d !== "habilidades")
  if (shown.length > 0) parts.push(`calza: ${listEs(shown)}`)
  const lacking = [...failed.filter((d) => d !== "habilidades"), ...skills.missing]
  if (lacking.length > 0) parts.push(`falta: ${listEs(lacking)}`)
  if (unknown.includes("sueldo")) parts.push("sueldo no declarado")

  return {
    score,
    matches: total > 0 && failed.length === 0,
    matched,
    failed,
    unknown,
    missingSkills: skills.missing,
    reasons: parts.join("; "),
    partial,
    calza: matched.slice(0, 3).map((d) => `Calza en ${d}.`),
    teFalta: lacking.slice(0, 3).map((d) => `Falta: ${d}.`),
    noSabemos: unknown,
    missingRequired: skills.missing,
    presentSkills: skills.present,
    high: !partial && failed.length === 0 && score >= calceConfig.highMatchThreshold,
  }
}

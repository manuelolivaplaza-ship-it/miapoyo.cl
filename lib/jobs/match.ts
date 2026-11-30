import type { CargoRef, Modality, NormalizedOffer, Schedule } from "./types"

// Calce explicable entre una alerta y una oferta normalizada. Función pura, sin datos ni efectos.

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
}

const WEIGHTS: Record<Dimension, number> = {
  cargo: 40,
  región: 20,
  modalidad: 10,
  jornada: 10,
  sueldo: 10,
  habilidades: 10,
}

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#. ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const h = ` ${normalizeText(haystack)} `
  const p = normalizeText(phrase)
  return p.length > 0 && h.includes(` ${p} `)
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

function skillsAnalysis(offer: NormalizedOffer, ctx: MatchContext): { verdict: Verdict; missing: string[] } {
  if (!ctx.cvSkills || ctx.cvSkills.length === 0 || offer.skills.length === 0) return { verdict: "na", missing: [] }
  const have = ctx.cvSkills.map(normalizeText)
  const missing = offer.skills.filter((s) => !have.includes(normalizeText(s)))
  return { verdict: missing.length === 0 ? "ok" : "unknown", missing }
}

function list(words: string[]): string {
  if (words.length <= 1) return words.join("")
  return `${words.slice(0, -1).join(", ")} y ${words[words.length - 1]}`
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

  const dims = Object.keys(WEIGHTS) as Dimension[]
  const applicable = dims.filter((d) => verdicts[d] !== "na")
  const matched = applicable.filter((d) => verdicts[d] === "ok")
  const failed = applicable.filter((d) => verdicts[d] === "fail")
  const unknown = applicable.filter((d) => verdicts[d] === "unknown")

  const total = applicable.reduce((sum, d) => sum + WEIGHTS[d], 0)
  const got = matched.reduce((sum, d) => sum + WEIGHTS[d], 0)
  // Sin criterios no hay contra qué calzar: puntaje 0 y sin coincidencia.
  const score = total === 0 ? 0 : Math.round((got / total) * 100)

  const parts: string[] = []
  const shown = matched.filter((d) => d !== "habilidades")
  if (shown.length > 0) parts.push(`calza: ${list(shown)}`)
  const lacking = [...failed.filter((d) => d !== "habilidades"), ...skills.missing]
  if (lacking.length > 0) parts.push(`falta: ${list(lacking)}`)
  if (unknown.includes("sueldo")) parts.push("sueldo no declarado")

  return {
    score,
    matches: total > 0 && failed.length === 0,
    matched,
    failed,
    unknown,
    missingSkills: skills.missing,
    reasons: parts.join("; "),
  }
}

import encajeConfig from "@/data/config/encaje.json"
import { normalize, skillLabel } from "./dictionary"
import { educationRank, englishRank } from "./extract"
import { adjacentOccupations, cleanTitle, topicStem, topicWords } from "./occupations"
import {
  SENIORITY_LEVELS,
  type FitComponent,
  type FitMissingSkill,
  type FitResult,
  type OfferFeatures,
  type ProfileFeatures,
  type SeniorityLevel,
} from "./types"

// Puntaje de encaje 0–100 entre un perfil y una oferta. Función pura: primero filtros duros,
// después la suma ponderada con los pesos de data/config/encaje.json y al final la explicación.

export type EncajeWeights = Record<FitComponent, number>

export interface ScoreContext {
  /** Rareza de cada habilidad (1 = normal; las raras pesan más). */
  rarity: (skill: string) => number
  /** Título del aviso, para comparar el tema del cargo. */
  offerTitle: string
  /** Similitud semántica perfil–oferta (coseno 0–1), si hay embeddings. */
  semantic?: number | null
  /** Pesos a usar (por defecto, los del archivo de configuración). */
  weights?: EncajeWeights
}

const C = encajeConfig
export const DEFAULT_WEIGHTS: EncajeWeights = C.weights

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const listFormat = new Intl.ListFormat("es-CL", { type: "conjunction" })
const listEs = (items: string[]) => listFormat.format(items)

// Lo que depende solo de la oferta se calcula una vez y se reutiliza para todos los perfiles.
const offerCache = new WeakMap<OfferFeatures, { title: string; topics: Set<string>; titleTopics: Set<string> }>()
function offerFacts(offer: OfferFeatures, offerTitle: string) {
  const cached = offerCache.get(offer)
  if (cached) return cached
  const facts = {
    title: cleanTitle(offerTitle),
    titleTopics: new Set(topicWords(offerTitle)),
    topics: new Set([
      ...topicWords(offerTitle),
      ...[...offer.required, ...offer.preferred].flatMap((s) => normalize(skillLabel(s)).split(" ").map(topicStem)),
    ]),
  }
  offerCache.set(offer, facts)
  return facts
}

/** Rareza a partir de la frecuencia de la habilidad en el catálogo (IDF normalizado). */
export function rarityFromFrequency(docFreq: number, totalOffers: number): number {
  if (totalOffers <= 0) return 1
  const idf = Math.log((totalOffers + 1) / (docFreq + 1))
  const reference = Math.log((totalOffers + 1) / (totalOffers * 0.05 + 1))
  return clamp(idf / reference, C.skills.rarityFloor, C.skills.rarityCeil)
}

export function seniorityForYears(years: number | null): SeniorityLevel | null {
  if (years === null) return null
  if (years < 2) return "junior"
  if (years < 5) return "semi"
  if (years < 8) return "senior"
  return "lider"
}

const levelIndex = (l: SeniorityLevel) => SENIORITY_LEVELS.indexOf(l)

function codeCloseness(a: string, b: string): number {
  if (a === b) return C.occupation.sameUnitGroup
  if (adjacentOccupations(a, b)) return C.occupation.adjacent
  if (a.slice(0, 3) === b.slice(0, 3)) return C.occupation.sameMinorGroup
  if (a.slice(0, 2) === b.slice(0, 2)) return C.occupation.sameSubMajorGroup
  if (a[0] === b[0]) return C.occupation.sameMajorGroup
  return 0
}

function occupationValue(profile: ProfileFeatures, offer: OfferFeatures, ctx: ScoreContext): number {
  const { title, topics: offerTopics, titleTopics } = offerFacts(offer, ctx.offerTitle)
  let best = profile.occupations.length > 0 ? C.occupation.unknown : 0
  for (const occ of profile.occupations) {
    const role = cleanTitle(occ.label)
    let v = C.occupation.unknown
    if (role && ` ${title} `.includes(` ${role} `)) v = C.occupation.titleMatch
    else if (occ.code && offer.occupation.code) {
      v = codeCloseness(occ.code, offer.occupation.code)
      // El resto del título nombra otra ocupación: cuenta, pero menos.
      if (offer.occupation.alt) v = Math.max(v, 0.85 * codeCloseness(occ.code, offer.occupation.alt))
    }
    // Mismo cargo pero otro tema (docente de electricidad frente a docente de logística): solo si el
    // título trae su propio tema y no comparte ninguno con lo que busca la persona.
    if (occ.topic.length > 0 && v >= C.occupation.sameUnitGroup && titleTopics.size > 0 && !occ.topic.some((t) => offerTopics.has(t))) {
      v *= C.occupation.offTopicFactor
    }
    // Sin código en la oferta: el tema compartido en el título sirve de pista.
    if (!offer.occupation.code && occ.topic.length > 0 && occ.topic.some((t) => offerTopics.has(t))) {
      v = Math.max(v, 0.55)
    }
    best = Math.max(best, v)
  }
  if (typeof ctx.semantic === "number") {
    best = Math.max(best, clamp((ctx.semantic - 0.3) / 0.5, 0, 0.9))
  }
  return clamp(best)
}

function seniorityValue(profile: ProfileFeatures, offer: OfferFeatures): number | null {
  const wantsInternship = profile.roles.some((r) => /practic|intern|trainee/.test(normalize(r)))
  const level: SeniorityLevel | null = wantsInternship ? "practica" : seniorityForYears(profile.years)
  if (level === null) return null
  const values: number[] = []
  if (offer.minYears !== null && profile.years !== null) {
    values.push(profile.years >= offer.minYears ? 1 : clamp(1 - C.seniority.perMissingYear * (offer.minYears - profile.years)))
  }
  if (offer.seniority) {
    const gap = levelIndex(offer.seniority) - levelIndex(level)
    if (gap > 0) values.push(C.seniority.aboveCurve[Math.min(gap, C.seniority.aboveCurve.length - 1)])
    else if (gap < 0) values.push(C.seniority.belowCurve[Math.min(-gap, C.seniority.belowCurve.length - 1)])
    else values.push(1)
  }
  return values.length > 0 ? Math.min(...values) : C.seniority.unknown
}

function locationValue(profile: ProfileFeatures, offer: OfferFeatures): number {
  let v: number
  if (offer.modality === "remoto") v = profile.locationMode === "local" ? C.location.remoteForLocal : C.location.remote
  else if (profile.locationMode === "remoto") v = C.location.unknownForRemote
  else if (!profile.regionSlug) v = C.location.unknown
  else if (!offer.regionSlug) v = C.location.unknown
  else if (offer.regionSlug === profile.regionSlug) {
    v = profile.comuna && offer.comuna && normalize(profile.comuna) === normalize(offer.comuna) ? C.location.sameComuna : C.location.sameRegion
  } else v = 0
  if (profile.modality && offer.modality && profile.modality !== offer.modality) v *= C.location.modalityMismatch
  return v
}

function salaryValue(profile: ProfileFeatures, offer: OfferFeatures): number | null {
  if (profile.minSalary === null) return null
  const ceiling = offer.salary?.max ?? offer.salary?.min ?? null
  if (ceiling === null) return C.salary.unknown
  if (ceiling >= profile.minSalary) return 1
  if (ceiling >= profile.minSalary * (1 - C.salary.toleranceBelow)) return C.salary.nearValue
  return 0
}

function educationValue(profile: ProfileFeatures, offer: OfferFeatures): number {
  const values: number[] = []
  if (offer.education) {
    if (!profile.education) values.push(C.education.unknown)
    else {
      const gap = educationRank(offer.education) - educationRank(profile.education)
      values.push(gap <= 0 ? 1 : gap === 1 ? C.education.oneLevelBelow : 0.15)
    }
  } else values.push(1)
  if (offer.english) {
    if (!profile.english) values.push(offer.english === "avanzado" ? 0.35 : offer.english === "intermedio" ? 0.55 : 0.75)
    else {
      const gap = englishRank(offer.english) - englishRank(profile.english)
      values.push(gap <= 0 ? 1 : gap === 1 ? 0.45 : 0.1)
    }
  }
  return values.reduce((a, b) => a + b, 0) / values.length
}

const ENGLISH_LABEL = { "": "", basico: "básico", intermedio: "intermedio", avanzado: "avanzado" } as const
const EDUCATION_LABEL = { "": "", basica: "educación básica", media: "enseñanza media", tecnica: "título técnico", universitaria: "título profesional", postgrado: "postgrado" } as const

/** Filtros duros: ubicación o remoto, modalidad y requisitos excluyentes. */
export function hardFilter(profile: ProfileFeatures, offer: OfferFeatures): string | null {
  if (offer.remoteScope === "extranjero") return "pide vivir fuera de Chile"
  if (offer.modality !== "remoto") {
    if (profile.locationMode === "remoto" && offer.modality) return "no es remoto"
    if (profile.modality === "hibrido" && offer.modality === "presencial") return "es 100 % presencial"
    if (profile.regionSlug && offer.regionSlug && offer.regionSlug !== profile.regionSlug) return "es en otra región"
  }
  if (offer.yearsMandatory && offer.minYears !== null && profile.years !== null && profile.years < offer.minYears) {
    return `pide ${offer.minYears} años de experiencia (excluyente)`
  }
  if (offer.englishMandatory && offer.english && profile.english && englishRank(profile.english) < englishRank(offer.english)) {
    return `pide inglés ${ENGLISH_LABEL[offer.english]} (excluyente)`
  }
  if (offer.educationMandatory && offer.education && profile.education && educationRank(profile.education) < educationRank(offer.education)) {
    return `pide ${EDUCATION_LABEL[offer.education]} (excluyente)`
  }
  if (profile.skills.length >= 3) {
    const have = new Set(profile.skills)
    const lacking = offer.mustHave.filter((s) => !have.has(s))
    if (lacking.length > 0) return `pide ${skillLabel(lacking[0])} (excluyente)`
  }
  return null
}

export function scoreFit(profile: ProfileFeatures, offer: OfferFeatures, ctx: ScoreContext): FitResult {
  const weights = ctx.weights ?? DEFAULT_WEIGHTS
  const have = new Set(profile.skills)
  const all = [...offer.required.map((s) => ({ s, req: true })), ...offer.preferred.map((s) => ({ s, req: false }))]
  const weightOf = (s: string, req: boolean) => (req ? C.skills.requiredFactor : C.skills.preferredFactor) * ctx.rarity(s)

  const occupation = occupationValue(profile, offer, ctx)

  let skills: number | null
  if (profile.skills.length === 0) skills = null
  else if (all.length === 0) skills = clamp(C.skills.unknownBase + C.skills.unknownFromOccupation * occupation, 0, 0.9)
  else {
    let got = 0
    let total = 0
    for (const { s, req } of all) {
      const w = weightOf(s, req)
      total += w
      if (have.has(s)) got += w
    }
    // Suavizado: con pocas habilidades listadas, una sola no vale el 100 %.
    skills = (got + 0.5) / (total + 1)
  }

  const components: Record<FitComponent, number | null> = {
    skills,
    occupation: profile.occupations.length > 0 ? occupation : null,
    seniority: seniorityValue(profile, offer),
    location: locationValue(profile, offer),
    salary: salaryValue(profile, offer),
    education: educationValue(profile, offer),
  }

  let num = 0
  let den = 0
  for (const key of Object.keys(components) as FitComponent[]) {
    const value = components[key]
    if (value === null) continue
    num += weights[key] * value
    den += weights[key]
  }
  const score = den > 0 ? Math.round((100 * num) / den) : 0
  const filtered = hardFilter(profile, offer)

  const haveList = all.filter(({ s }) => have.has(s)).map(({ s }) => s)
  const missing: FitMissingSkill[] =
    profile.skills.length === 0
      ? []
      : all
          .filter(({ s }) => !have.has(s))
          .sort((a, b) => weightOf(b.s, b.req) - weightOf(a.s, a.req))
          .map(({ s, req }) => ({ skill: s, label: skillLabel(s), required: req }))

  const showPercent = !filtered && score >= C.display.hidePercentBelow
  const explanation = explain({ score, showPercent, filtered, have: haveList.length, total: all.length, missing, occupation, hasSkills: profile.skills.length > 0 })

  return {
    score,
    filtered,
    components: Object.fromEntries(
      Object.entries(components).map(([k, v]) => [k, v === null ? -1 : Math.round(v * 1000) / 1000]),
    ) as Record<FitComponent, number>,
    have: haveList,
    missing,
    total: all.length,
    explanation,
    showPercent,
  }
}

function explain(p: {
  score: number
  showPercent: boolean
  filtered: string | null
  have: number
  total: number
  missing: FitMissingSkill[]
  occupation: number
  hasSkills: boolean
}): string {
  if (p.filtered) return `Fuera de tu búsqueda: ${p.filtered}.`
  const head = p.showPercent ? `Encajas ${p.score}%` : "Encaje bajo"
  const max = C.display.maxMissingInText
  if (p.total > 0 && p.hasSkills) {
    const names = p.missing.slice(0, max).map((m) => m.label)
    const extra = p.missing.length - names.length
    const faltan =
      names.length === 0
        ? ""
        : `; te ${p.missing.length === 1 ? "falta" : "faltan"} ${extra > 0 ? `${names.join(", ")} y ${extra} más` : listEs(names)}`
    return `${head}: tienes ${p.have} de ${p.total} habilidades${faltan}`
  }
  if (p.occupation >= 0.7) return `${head}: el cargo calza con lo que buscas`
  return `${head}: el aviso no detalla habilidades`
}

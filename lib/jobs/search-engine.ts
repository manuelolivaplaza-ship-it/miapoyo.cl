import sinonimosData from "@/data/config/sinonimos-empleo.json"

export type SourceKind = "directa" | "ats" | "getonboard" | "consultora"

export interface SearchableOffer {
  id: string
  title: string
  company: string
  cargoSlug?: string
  comuna?: string
  regionSlug?: string
  skills: string[]
  datePosted: string
  source: { id: string; name: string; terms: string; aggregates: boolean }
  employerSlug?: string
  salary?: {
    min?: number
    max?: number
    currency: string
    period: "mes" | "ano" | "hora" | "dia" | "semana"
  }
}

export interface SearchableCargo {
  slug: string
  name: string
  synonyms: string[]
}

const ATS_PROVIDERS: Record<string, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  workable: "Workable",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  bamboohr: "BambooHR",
  teamtailor: "Teamtailor",
  workday: "Workday",
  breezy: "Breezy",
  recruitee: "Recruitee",
  personio: "Personio",
}

const CONSULTORA_PATTERN =
  /\b(consultora|adecco|randstad|manpower|michael page|hays|robert half|kibernum|acl|grupo expro|xinerlink|alternattiva|cygnus|ecrgroup|ecr|selección|seleccion|headhunter|confidencial|empresa confidencial)\b/i

export function isProgramBiGetOnBoardCoursesEnabled(): boolean {
  if (typeof process === "undefined") return false
  return process.env.MIAPOYO_PROGRAMBI_GETONBOARD_COURSES?.trim().toLowerCase() === "on"
}

export function classifyOfferSource(
  offer: Pick<SearchableOffer, "source" | "company" | "employerSlug"> & { id?: string; applyUrl?: string; url?: string },
): SourceKind {
  const sid = offer.source.id.toLowerCase()
  const sname = offer.source.name.toLowerCase()
  const oid = (offer.id ?? "").toLowerCase()
  const link = (offer.applyUrl ?? offer.url ?? "").toLowerCase()
  if (
    sid === "getonboard" ||
    sid.includes("getonboard") ||
    sid.startsWith("gob-") ||
    oid.startsWith("getonboard:") ||
    oid.startsWith("gob-") ||
    sname.includes("get on board") ||
    link.includes("getonbrd.com") ||
    link.includes("getonboard.com")
  ) {
    return "getonboard"
  }
  if (
    sid.includes("consultora") ||
    sname.includes("consultora") ||
    CONSULTORA_PATTERN.test(offer.company) ||
    !offer.company.trim()
  ) {
    return "consultora"
  }
  if (sid === "miapoyo" || sid === "directa" || sid === "empresa" || !offer.source.aggregates) {
    return "directa"
  }
  for (const key of Object.keys(ATS_PROVIDERS)) {
    if (sid.includes(key) || sname.includes(key)) {
      return "ats"
    }
  }
  return offer.employerSlug ? "directa" : "ats"
}

export function isConsultoraOffer(offer: Pick<SearchableOffer, "source" | "company" | "employerSlug">): boolean {
  return classifyOfferSource(offer) === "consultora"
}

export function formatSourceChipLabel(offer: Pick<SearchableOffer, "source" | "company">): string {
  const sid = offer.source.id.toLowerCase()
  const sname = offer.source.name.toLowerCase()
  if (sid === "getonboard" || sid.includes("getonboard") || sname.includes("get on board")) {
    return "Get on Board"
  }
  if (sid === "miapoyo" || sid === "directa" || sid === "empresa") {
    return "Publicado en MiApoyo"
  }
  for (const [key, label] of Object.entries(ATS_PROVIDERS)) {
    if (sid.includes(key) || sname.includes(key)) {
      const company = offer.company.trim()
      return company ? `${label} de ${company}` : label
    }
  }
  return offer.source.name
}

/**
 * Normaliza acentos, mayúsculas y signos manteniendo caracteres útiles como +#..
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)/g, (match) => {
      const inner = match.slice(1, -1).trim()
      if (inner === "a" || inner === "o" || inner === "as" || inner === "os") return ""
      return ` ${inner} `
    })
    .replace(/\/(?:a|o|as|os)\b/g, "")
    .replace(/-(?:a|o|as|os)\b/g, "")
    .replace(/[^a-z0-9+#. ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const INVARIANT_FEMININE_WORDS = new Set([
  "analista",
  "especialista",
  "jornada",
  "bodega",
  "limpieza",
  "practica",
  "logistica",
  "empresa",
  "faena",
  "persona",
  "semana",
  "oficina",
  "tienda",
  "clinica",
  "farmacia",
  "mineria",
  "informatica",
  "tecnologia",
  "enfermeria",
  "parvularia",
  "pasantia",
  "licencia",
  "seguridad",
  "gestion",
  "cuenta",
  "venta",
  "banca",
  "caja",
  "ruta",
  "planta",
  "obra",
  "area",
  "zona",
  "media",
  "completa",
  "remota",
])

/**
 * Normaliza terminaciones de género en español para un token ya sin tildes.
 */
export function normalizeSpanishGenderToken(token: string): string {
  if (token.length < 4 || INVARIANT_FEMININE_WORDS.has(token)) return token
  if (token.endsWith("ora") && token.length >= 5) return token.slice(0, -1)
  if (token.endsWith("ona") && token.length >= 5) return token.slice(0, -1)
  if (token.endsWith("era") && token.length >= 5) return `${token.slice(0, -1)}o`
  if (token.endsWith("iva") && token.length >= 5) return `${token.slice(0, -1)}o`
  if (token.endsWith("aria") && token.length >= 6) return `${token.slice(0, -1)}o`
  if (token.endsWith("ica") || token.endsWith("ista")) return token
  if (token.endsWith("as") && token.length >= 6) {
    const singular = token.slice(0, -1)
    if (!INVARIANT_FEMININE_WORDS.has(singular)) return normalizeSpanishGenderToken(singular)
  }
  return token
}

export function normalizeSpanishGender(text: string): string {
  const norm = normalizeSearchText(text)
  if (!norm) return ""
  return norm
    .split(" ")
    .map((t) => normalizeSpanishGenderToken(t))
    .join(" ")
}

/**
 * Distancia Damerau-Levenshtein (transposiciones adyacentes cuentan como 1 edición).
 */
export function damerauLevenshtein(a: string, b: string, maxDist = 2): number {
  const la = a.length
  const lb = b.length
  if (Math.abs(la - lb) > maxDist) return maxDist + 1
  if (la === 0) return lb
  if (lb === 0) return la

  const d: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0))
  for (let i = 0; i <= la; i++) d[i][0] = i
  for (let j = 0; j <= lb; j++) d[0][j] = j

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let val = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, d[i - 2][j - 2] + 1)
      }
      d[i][j] = val
      if (val < rowMin) rowMin = val
    }
    if (rowMin > maxDist && i < la - 1) {
      // Corte temprano conservador solo si excede ampliamente.
      if (rowMin > maxDist + 1) return maxDist + 1
    }
  }
  return d[la][lb]
}

interface SynonymGroupEntry {
  rawTerms: string[]
  normalizedTerms: string[]
  genderTerms: string[]
}

const SYNONYM_GROUPS: SynonymGroupEntry[] = sinonimosData.groups.map((group) => {
  const rawTerms = group.filter((t) => t.trim().length > 0)
  const normalizedTerms = [...new Set(rawTerms.map((t) => normalizeSearchText(t)).filter(Boolean))]
  const genderTerms = [...new Set(rawTerms.map((t) => normalizeSpanishGender(t)).filter(Boolean))]
  return { rawTerms, normalizedTerms, genderTerms }
})

// Mapa de término normalizado -> grupo(s) de sinónimos.
const PHRASE_TO_GROUPS = new Map<string, SynonymGroupEntry[]>()
for (const group of SYNONYM_GROUPS) {
  const allKeys = new Set([...group.normalizedTerms, ...group.genderTerms])
  for (const key of allKeys) {
    const existing = PHRASE_TO_GROUPS.get(key)
    if (existing) existing.push(group)
    else PHRASE_TO_GROUPS.set(key, [group])
  }
}

const MULTI_WORD_PHRASES = [...PHRASE_TO_GROUPS.keys()]
  .filter((k) => k.includes(" "))
  .sort((a, b) => b.length - a.length)

const STOP_WORDS = new Set(["de", "en", "con", "para", "por", "el", "la", "los", "las", "y", "o", "un", "una"])

export interface IndexedOfferMeta {
  id: string
  paddedText: string
  tokenSet: Set<string>
  publishedClp: number | null
  postedMs: number
  sourceKind: SourceKind
  cargoSlug?: string
}

export interface JobSearchIndex {
  offersById: Map<string, IndexedOfferMeta>
  vocabularyByLength: Map<number, string[]>
  vocabularySet: Set<string>
  vocabDisplayLabel: Map<string, string>
  cargos: SearchableCargo[]
  cargoCounts: Map<string, number>
  companyCounts: Map<string, number>
  skillCounts: Map<string, number>
}

function computeMonthlyClp(salary: SearchableOffer["salary"]): number | null {
  if (!salary || salary.currency !== "CLP") return null
  const factor =
    salary.period === "mes"
      ? 1
      : salary.period === "ano"
        ? 1 / 12
        : salary.period === "semana"
          ? 4.33
          : salary.period === "dia"
            ? 22
            : salary.period === "hora"
              ? 176
              : 1
  const val = salary.max ?? salary.min
  return val !== undefined ? Math.round(val * factor) : null
}

function addVocabWord(
  word: string,
  display: string,
  vocabularySet: Set<string>,
  vocabularyByLength: Map<number, string[]>,
  vocabDisplayLabel: Map<string, string>,
) {
  if (word.length < 3 || STOP_WORDS.has(word)) return
  if (!vocabDisplayLabel.has(word)) {
    vocabDisplayLabel.set(word, display)
  }
  if (vocabularySet.has(word)) return
  vocabularySet.add(word)
  const bucket = vocabularyByLength.get(word.length)
  if (bucket) bucket.push(word)
  else vocabularyByLength.set(word.length, [word])
}

export function createJobSearchIndex(
  offers: SearchableOffer[],
  cargosIndex: SearchableCargo[],
): JobSearchIndex {
  const offersById = new Map<string, IndexedOfferMeta>()
  const vocabularySet = new Set<string>()
  const vocabularyByLength = new Map<number, string[]>()
  const vocabDisplayLabel = new Map<string, string>()
  const cargoCounts = new Map<string, number>()
  const companyCounts = new Map<string, number>()
  const skillCounts = new Map<string, number>()

  // 1. Sembrar vocabulario con sinónimos oficiales y cargos base.
  for (const group of SYNONYM_GROUPS) {
    for (const raw of group.rawTerms) {
      const norm = normalizeSearchText(raw)
      for (const token of norm.split(" ")) {
        addVocabWord(token, token, vocabularySet, vocabularyByLength, vocabDisplayLabel)
        const gToken = normalizeSpanishGenderToken(token)
        addVocabWord(gToken, gToken, vocabularySet, vocabularyByLength, vocabDisplayLabel)
      }
    }
  }

  for (const cargo of cargosIndex) {
    const terms = [cargo.name, ...cargo.synonyms]
    for (const t of terms) {
      const norm = normalizeSearchText(t)
      for (const token of norm.split(" ")) {
        addVocabWord(token, token, vocabularySet, vocabularyByLength, vocabDisplayLabel)
        const gToken = normalizeSpanishGenderToken(token)
        addVocabWord(gToken, gToken, vocabularySet, vocabularyByLength, vocabDisplayLabel)
      }
    }
  }

  // 2. Indexar ofertas en una sola pasada lineal O(N).
  for (const offer of offers) {
    const rawCombined = `${offer.title} ${offer.company} ${offer.skills.join(" ")} ${offer.comuna ?? ""}`
    const normRaw = normalizeSearchText(rawCombined)
    const normGender = normalizeSpanishGender(rawCombined)
    const tokenSet = new Set<string>()

    for (const t of normRaw.split(" ")) {
      if (t) tokenSet.add(t)
    }
    for (const t of normGender.split(" ")) {
      if (t) tokenSet.add(t)
    }

    for (const titleToken of normalizeSearchText(offer.title).split(" ")) {
      addVocabWord(titleToken, titleToken, vocabularySet, vocabularyByLength, vocabDisplayLabel)
      const gt = normalizeSpanishGenderToken(titleToken)
      addVocabWord(gt, gt, vocabularySet, vocabularyByLength, vocabDisplayLabel)
    }

    if (offer.cargoSlug) {
      cargoCounts.set(offer.cargoSlug, (cargoCounts.get(offer.cargoSlug) ?? 0) + 1)
    }
    const cleanCompany = offer.company.trim()
    if (cleanCompany && !CONSULTORA_PATTERN.test(cleanCompany)) {
      companyCounts.set(cleanCompany, (companyCounts.get(cleanCompany) ?? 0) + 1)
    }
    for (const skill of offer.skills) {
      const s = skill.trim()
      if (s) skillCounts.set(s, (skillCounts.get(s) ?? 0) + 1)
    }

    offersById.set(offer.id, {
      id: offer.id,
      paddedText: ` ${normRaw} ${normGender} `,
      tokenSet,
      publishedClp: computeMonthlyClp(offer.salary),
      postedMs: Date.parse(`${offer.datePosted}T12:00:00Z`),
      sourceKind: classifyOfferSource(offer),
      cargoSlug: offer.cargoSlug,
    })
  }

  return {
    offersById,
    vocabularyByLength,
    vocabularySet,
    vocabDisplayLabel,
    cargos: cargosIndex,
    cargoCounts,
    companyCounts,
    skillCounts,
  }
}

function findClosestVocabWord(word: string, index: JobSearchIndex): string | null {
  if (word.length < 4 || index.vocabularySet.has(word)) return null
  const maxDist = word.length >= 8 ? 2 : 1

  let bestWord: string | null = null
  let bestDist = maxDist + 1

  for (let len = Math.max(3, word.length - maxDist); len <= word.length + maxDist; len++) {
    const candidates = index.vocabularyByLength.get(len)
    if (!candidates) continue
    for (const cand of candidates) {
      const dist = damerauLevenshtein(word, cand, maxDist)
      if (dist <= maxDist && dist < bestDist) {
        bestDist = dist
        bestWord = cand
        if (dist === 1 && cand[0] === word[0]) return cand
      }
    }
  }
  return bestWord
}

export interface SearchQueryAnalysis {
  rawQuery: string
  normalizedQuery: string
  appliedSynonyms: string[]
  synonymBanner: string | null
  didYouMean: string | null
  matchedCargoSlugs: Set<string>
  /** Cada cláusula es una lista de alternativas (OR); todas las cláusulas deben cumplirse (AND). */
  clauses: string[][]
}

export function analyzeSearchQuery(query: string, index: JobSearchIndex): SearchQueryAnalysis {
  const trimmed = query.trim()
  if (!trimmed) {
    return {
      rawQuery: "",
      normalizedQuery: "",
      appliedSynonyms: [],
      synonymBanner: null,
      didYouMean: null,
      matchedCargoSlugs: new Set(),
      clauses: [],
    }
  }

  const normRaw = normalizeSearchText(trimmed)
  const normGender = normalizeSpanishGender(trimmed)
  const workingNorm = normGender || normRaw

  // 1. Detectar typos en palabras que no están en el vocabulario ni en sinónimos.
  const rawTokens = workingNorm.split(" ").filter(Boolean)
  const correctedTokens: string[] = []
  let hasCorrection = false

  for (const token of rawTokens) {
    if (STOP_WORDS.has(token) || index.vocabularySet.has(token) || PHRASE_TO_GROUPS.has(token)) {
      correctedTokens.push(token)
      continue
    }
    const suggestion = findClosestVocabWord(token, index)
    if (suggestion && suggestion !== token) {
      correctedTokens.push(suggestion)
      hasCorrection = true
    } else {
      correctedTokens.push(token)
    }
  }

  const effectiveQuery = correctedTokens.join(" ")
  const didYouMean = hasCorrection && effectiveQuery !== normRaw ? effectiveQuery : null

  // 2. Extraer frases multi-palabra de sinónimos antes de tokenizar palabras sueltas.
  const clauses: string[][] = []
  const appliedSynonyms: string[] = []
  const seenApplied = new Set<string>()
  let remaining = ` ${effectiveQuery} `

  for (const phrase of MULTI_WORD_PHRASES) {
    const needle = ` ${phrase} `
    if (remaining.includes(needle)) {
      const groups = PHRASE_TO_GROUPS.get(phrase) ?? []
      const variants = new Set<string>([phrase])
      for (const g of groups) {
        for (const t of g.normalizedTerms) variants.add(t)
        for (const gt of g.genderTerms) variants.add(gt)
        for (const rawTerm of g.rawTerms) {
          const n = normalizeSearchText(rawTerm)
          if (n !== phrase && !seenApplied.has(rawTerm) && appliedSynonyms.length < 3) {
            seenApplied.add(rawTerm)
            appliedSynonyms.push(rawTerm)
          }
        }
      }
      clauses.push([...variants])
      remaining = remaining.split(needle).join(" ")
    }
  }

  // 3. Procesar tokens restantes.
  const leftoverTokens = remaining
    .trim()
    .split(" ")
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t))

  for (const token of leftoverTokens) {
    const groups = PHRASE_TO_GROUPS.get(token)
    if (groups && groups.length > 0) {
      const variants = new Set<string>([token])
      for (const g of groups) {
        for (const t of g.normalizedTerms) variants.add(t)
        for (const gt of g.genderTerms) variants.add(gt)
        for (const rawTerm of g.rawTerms) {
          const n = normalizeSearchText(rawTerm)
          if (n !== token && !seenApplied.has(rawTerm) && appliedSynonyms.length < 3) {
            seenApplied.add(rawTerm)
            appliedSynonyms.push(rawTerm)
          }
        }
      }
      clauses.push([...variants])
    } else {
      clauses.push([token])
    }
  }

  // 4. Coincidencia de cargos base para boosting/match directo.
  const matchedCargoSlugs = new Set<string>()
  for (const cargo of index.cargos) {
    const cNorm = normalizeSpanishGender(cargo.name)
    if (cNorm === effectiveQuery || cargo.synonyms.some((s) => normalizeSpanishGender(s) === effectiveQuery)) {
      matchedCargoSlugs.add(cargo.slug)
    }
  }

  const synonymBanner =
    appliedSynonyms.length > 0 ? `Mostrando también «${appliedSynonyms[0]}»` : null

  return {
    rawQuery: trimmed,
    normalizedQuery: effectiveQuery,
    appliedSynonyms,
    synonymBanner,
    didYouMean,
    matchedCargoSlugs,
    clauses,
  }
}

export function offerMatchesAnalyzedQuery(
  offerId: string,
  cargoSlug: string | undefined,
  analysis: SearchQueryAnalysis,
  index: JobSearchIndex,
): boolean {
  if (analysis.clauses.length === 0) return true
  if (cargoSlug && analysis.matchedCargoSlugs.has(cargoSlug)) return true

  const meta = index.offersById.get(offerId)
  if (!meta) return false

  for (const clauseAlternatives of analysis.clauses) {
    let matchedClause = false
    for (const alt of clauseAlternatives) {
      if (!alt.includes(" ")) {
        if (meta.tokenSet.has(alt)) {
          matchedClause = true
          break
        }
      }
      if (meta.paddedText.includes(` ${alt} `)) {
        matchedClause = true
        break
      }
    }
    if (!matchedClause) return false
  }

  return true
}

export function getAutocompleteSuggestions(
  query: string,
  index: JobSearchIndex,
  limit = 6,
): {
  cargos: { slug: string; name: string; count: number }[]
  companies: { name: string; count: number }[]
  skills: { name: string; count: number }[]
} {
  const norm = normalizeSpanishGender(query.trim())

  const cargosList = index.cargos
    .map((c) => ({
      slug: c.slug,
      name: c.name,
      count: index.cargoCounts.get(c.slug) ?? 0,
      matchText: normalizeSpanishGender(`${c.name} ${c.synonyms.join(" ")}`),
    }))
    .filter((c) => (!norm ? c.count > 0 : c.matchText.includes(norm)))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es-CL"))
    .slice(0, limit)
    .map(({ slug, name, count }) => ({ slug, name, count }))

  const companiesList = [...index.companyCounts.entries()]
    .filter(([name]) => !norm || normalizeSearchText(name).includes(norm))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es-CL"))
    .slice(0, 4)
    .map(([name, count]) => ({ name, count }))

  const skillsList = [...index.skillCounts.entries()]
    .filter(([name]) => Boolean(norm) && normalizeSearchText(name).includes(norm))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es-CL"))
    .slice(0, 4)
    .map(([name, count]) => ({ name, count }))

  return {
    cargos: cargosList,
    companies: companiesList,
    skills: skillsList,
  }
}

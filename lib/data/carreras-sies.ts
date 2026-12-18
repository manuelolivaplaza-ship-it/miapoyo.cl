import { z } from "zod"
import indexacionJson from "@/data/config/indexacion.json"
import umbralesJson from "@/data/config/umbrales.json"
import jobsSnapshotJson from "@/data/generated/jobs-snapshot.json"
import cargosJson from "@/data/official/cargos.json"
import carrerasJson from "@/data/official/carreras.json"
import ocupadosJson from "@/data/official/ocupados.json"
import publicacionJson from "@/data/official/publicacion.json"
import siesCarrerasJson from "@/data/official/sies-carreras.json"
import { courses as programbiCourses } from "@/data/programbi/cursos"
import { cargoForTitle } from "@/lib/jobs/catalog-normalize"
import type { Course } from "@/types"
import {
  cargoSchema,
  careerSchema,
  employedSchema,
  indexingConfigSchema,
  publicationSchema,
  siesDatasetSchema,
  thresholdsSchema,
  type Cargo,
  type Career,
  type Employed,
  type IndexingConfig,
  type Publication,
  type SiesDataset,
  type SiesGenericCareer,
  type SiesInstitutionType,
  type SiesStatRow,
  type Thresholds,
} from "./schema"

// ---------- Validated data loaders (usable in Next.js server & tsx CLI scripts) ----------

let cachedData: {
  thresholds: Thresholds
  indexingConfig: IndexingConfig
  siesDataset: SiesDataset
  careers: Career[]
  cargos: Cargo[]
  employed: Employed[]
  publication: Publication[]
  activeChileOffers: SnapshotOfferRow[]
} | null = null

export interface SnapshotOfferRow {
  id: string
  title: string
  cargoSlug?: string
  availability?: string
  sourceId?: string
  source?: { id?: string }
  isInternationalRemote?: boolean
}

export function filterActiveChileSnapshotOffers(rawSnapshot: unknown): SnapshotOfferRow[] {
  const offers = Array.isArray(rawSnapshot)
    ? rawSnapshot
    : rawSnapshot && typeof rawSnapshot === "object" && Array.isArray((rawSnapshot as { offers?: unknown }).offers)
      ? (rawSnapshot as { offers: unknown[] }).offers
      : []

  const active: SnapshotOfferRow[] = []
  for (const item of offers) {
    if (!item || typeof item !== "object") continue
    const rec = item as Record<string, unknown>
    const availability = typeof rec.availability === "string" ? rec.availability : undefined
    const sourceId =
      typeof rec.sourceId === "string"
        ? rec.sourceId
        : rec.source && typeof rec.source === "object" && typeof (rec.source as { id?: unknown }).id === "string"
          ? ((rec.source as { id: string }).id)
          : undefined
    const isIntl = Boolean(rec.isInternationalRemote)
    if (availability === "closed" || sourceId === "jobicy" || isIntl) continue
    if (typeof rec.id !== "string" || typeof rec.title !== "string") continue
    active.push({
      id: rec.id,
      title: rec.title,
      cargoSlug: typeof rec.cargoSlug === "string" ? rec.cargoSlug : undefined,
      availability,
      sourceId,
      isInternationalRemote: isIntl,
    })
  }
  return active
}

function getBaseData() {
  if (cachedData) return cachedData
  cachedData = {
    thresholds: thresholdsSchema.parse(umbralesJson),
    indexingConfig: indexingConfigSchema.parse(indexacionJson),
    siesDataset: siesDatasetSchema.parse(siesCarrerasJson),
    careers: z.array(careerSchema).parse(carrerasJson),
    cargos: z.array(cargoSchema).parse(cargosJson),
    employed: z.array(employedSchema).parse(ocupadosJson),
    publication: z.array(publicationSchema).parse(publicacionJson),
    activeChileOffers: filterActiveChileSnapshotOffers(jobsSnapshotJson),
  }
  return cachedData
}

// ---------- Freshness & text quality helpers ----------

export interface SiesFreshnessStatus {
  downloadedAt: string
  ageDays: number
  warnAgeDays: number
  failAgeDays: number
  maxAgeDays: number
  isWarning: boolean
  isFail: boolean
  isFresh: boolean
}

export function computeSiesFreshness(
  downloadedAt: string,
  thresholds: Pick<Thresholds, "siesWarnAgeDays" | "siesFailAgeDays" | "siesMaxAgeDays">,
  now: Date = new Date(),
): SiesFreshnessStatus {
  const parsedMs = Date.parse(`${downloadedAt}T00:00:00Z`)
  const ageDays = Number.isNaN(parsedMs) ? Number.POSITIVE_INFINITY : Math.max(0, Math.floor((now.getTime() - parsedMs) / 86_400_000))
  return {
    downloadedAt,
    ageDays,
    warnAgeDays: thresholds.siesWarnAgeDays,
    failAgeDays: thresholds.siesFailAgeDays,
    maxAgeDays: thresholds.siesMaxAgeDays,
    isWarning: ageDays > thresholds.siesWarnAgeDays,
    isFail: ageDays > thresholds.siesFailAgeDays,
    isFresh: ageDays <= thresholds.siesMaxAgeDays,
  }
}

export function countAnalysisWords(text: string): number {
  const cleaned = text.trim()
  if (!cleaned) return 0
  return cleaned.split(/\s+/).filter(Boolean).length
}

export function shingleSet(text: string, k = 5): Set<string> {
  const words = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9áéíóúñü]+/gi, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const set = new Set<string>()
  for (let i = 0; i + k <= words.length; i++) {
    set.add(words.slice(i, i + k).join(" "))
  }
  return set
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let intersection = 0
  for (const item of a) {
    if (b.has(item)) intersection++
  }
  return intersection / (a.size + b.size - intersection)
}

// ---------- Matching helpers ----------

export function matchCareerToSies(career: Pick<Career, "slug" | "siesSlug">, siesDataset?: SiesDataset): SiesGenericCareer | null {
  const ds = siesDataset ?? getBaseData().siesDataset
  const targetSlug = career.siesSlug ?? career.slug
  return ds.careers.find((c) => c.slug === targetSlug) ?? null
}

export function matchCareerCourses(career: Pick<Career, "cargoSlugs">, cargosList?: Cargo[]): Course[] {
  const allCargos = cargosList ?? getBaseData().cargos
  const courseIds = new Set<string>()
  for (const slug of career.cargoSlugs) {
    const cargo = allCargos.find((c) => c.slug === slug)
    if (cargo) {
      for (const courseId of cargo.courses) courseIds.add(courseId)
    }
  }
  for (const course of programbiCourses) {
    if (course.roles.some((r) => career.cargoSlugs.includes(r))) {
      courseIds.add(course.id)
    }
  }
  return programbiCourses.filter((c) => courseIds.has(c.id))
}

export interface CareerEneGroupCount {
  ciuoCode: string
  period: string
  employed: number
  yearChangePct: number | null
}

export interface CareerEneMatch {
  totalEmployed: number
  groups: CareerEneGroupCount[]
}

export function matchCareerEneOccupied(
  career: Pick<Career, "cargoSlugs">,
  cargosList?: Cargo[],
  employedList?: Employed[],
  publishQualities?: Thresholds["publishQualities"],
): CareerEneMatch {
  const allCargos = cargosList ?? getBaseData().cargos
  const allEmployed = employedList ?? getBaseData().employed
  const qualities = publishQualities ?? getBaseData().thresholds.publishQualities

  const groupCodes = new Set<string>()
  for (const slug of career.cargoSlugs) {
    const cargo = allCargos.find((c) => c.slug === slug)
    if (cargo) groupCodes.add(cargo.dataGroup.code)
  }

  const groups: CareerEneGroupCount[] = []
  let totalEmployed = 0
  for (const code of [...groupCodes].sort()) {
    const row = allEmployed.find((e) => e.ciuoCode === code && e.region === "nacional")
    if (!row || !qualities.includes(row.employed.quality)) continue
    totalEmployed += row.employed.value
    groups.push({
      ciuoCode: code,
      period: row.period,
      employed: row.employed.value,
      yearChangePct: row.yearChangePct,
    })
  }
  return { totalEmployed, groups }
}

export function buildCargoJobsCountMap(activeChileOffers?: SnapshotOfferRow[], cargosList?: Cargo[]): Map<string, number> {
  const offers = activeChileOffers ?? getBaseData().activeChileOffers
  const allCargos = cargosList ?? getBaseData().cargos
  const tax = allCargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    synonyms: c.synonyms,
    ciuoCode: c.ciuo.code,
  }))
  const validCargoSlugs = new Set(allCargos.map((c) => c.slug))

  const map = new Map<string, number>()
  for (const offer of offers) {
    const matchedSlug =
      offer.cargoSlug && validCargoSlugs.has(offer.cargoSlug)
        ? offer.cargoSlug
        : cargoForTitle(offer.title, tax)?.slug
    if (!matchedSlug) continue
    map.set(matchedSlug, (map.get(matchedSlug) ?? 0) + 1)
  }
  return map
}

export function matchCareerActiveJobs(
  career: Pick<Career, "cargoSlugs">,
  activeChileOffers?: SnapshotOfferRow[],
  cargosList?: Cargo[],
): { count: number; matchingOfferIds: string[] } {
  const offers = activeChileOffers ?? getBaseData().activeChileOffers
  const allCargos = cargosList ?? getBaseData().cargos
  const tax = allCargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    synonyms: c.synonyms,
    ciuoCode: c.ciuo.code,
  }))
  const validCargoSlugs = new Set(allCargos.map((c) => c.slug))
  const targetCargos = new Set(career.cargoSlugs)

  const matchingOfferIds: string[] = []
  for (const offer of offers) {
    const matchedSlug =
      offer.cargoSlug && validCargoSlugs.has(offer.cargoSlug)
        ? offer.cargoSlug
        : cargoForTitle(offer.title, tax)?.slug
    if (matchedSlug && targetCargos.has(matchedSlug)) {
      matchingOfferIds.push(offer.id)
    }
  }
  return { count: matchingOfferIds.length, matchingOfferIds }
}

// ---------- SIES career representative summaries ----------

export interface CareerSiesSummary {
  institutionTypes: SiesInstitutionType[]
  employability1yPct: number | null
  employability2yPct: number | null
  income1yClp: number | null
  income4yClp: number | null
  income5yClp: number | null
  tuitionMedian2026Clp: number | null
  formalDurationSemesters: number | null
  realDurationSemesters: number | null
  ipCft: {
    hasIpCft: boolean
    institutionTypes: ("cft" | "ip")[]
    employability1yPct: number | null
    income4yClp: number | null
  }
}

function rowWeight(row: SiesStatRow): number {
  return row.graduates2025.total ?? row.enrollmentTotal2026.total ?? 1
}

function weightedAverage(rows: SiesStatRow[], pick: (row: SiesStatRow) => number | null): number | null {
  let num = 0
  let den = 0
  for (const row of rows) {
    const val = pick(row)
    if (val === null) continue
    const w = rowWeight(row)
    num += val * w
    den += w
  }
  return den > 0 ? num / den : null
}

function primaryStatRow(rows: SiesStatRow[]): SiesStatRow | null {
  if (rows.length === 0) return null
  return [...rows].sort((a, b) => rowWeight(b) - rowWeight(a))[0] ?? null
}

export function summarizeCareerSies(siesCareer: SiesGenericCareer | null): CareerSiesSummary | null {
  if (!siesCareer) return null
  const rows = siesCareer.byInstitutionType
  const emp1y = weightedAverage(rows, (r) => r.employability1y)
  const emp2y = weightedAverage(rows, (r) => r.employability2y)
  const inc1y = weightedAverage(rows, (r) => r.incomeAvgGrossMonthlyClp.year1)
  const inc4y = weightedAverage(rows, (r) => r.incomeAvgGrossMonthlyClp.year4)
  const inc5y = weightedAverage(rows, (r) => r.incomeAvgGrossMonthlyClp.year5)

  const ipCftRows = rows.filter((r): r is SiesStatRow & { institutionType: "cft" | "ip" } =>
    r.institutionType === "cft" || r.institutionType === "ip",
  )
  const ipCftEmp1y = weightedAverage(ipCftRows, (r) => r.employability1y)
  const ipCftInc4y = weightedAverage(ipCftRows, (r) => r.incomeAvgGrossMonthlyClp.year4)
  const primary = primaryStatRow(rows)

  return {
    institutionTypes: rows.map((r) => r.institutionType),
    employability1yPct: emp1y !== null ? Math.round(emp1y * 1000) / 10 : null,
    employability2yPct: emp2y !== null ? Math.round(emp2y * 1000) / 10 : null,
    income1yClp: inc1y !== null ? Math.round(inc1y) : null,
    income4yClp: inc4y !== null ? Math.round(inc4y) : null,
    income5yClp: inc5y !== null ? Math.round(inc5y) : null,
    tuitionMedian2026Clp: siesCareer.tuition2026?.medianClp ?? primary?.tuition2026?.medianClp ?? null,
    formalDurationSemesters: primary?.formalDurationSemesters ?? null,
    realDurationSemesters: primary?.realDurationSemesters ?? null,
    ipCft: {
      hasIpCft: ipCftRows.length > 0,
      institutionTypes: ipCftRows.map((r) => r.institutionType),
      employability1yPct: ipCftEmp1y !== null ? Math.round(ipCftEmp1y * 1000) / 10 : null,
      income4yClp: ipCftInc4y !== null ? Math.round(ipCftInc4y) : null,
    },
  }
}

// ---------- A4 block-by-block evaluation + hysteresis ----------

export interface CareerA4Blocks {
  /** (a) Detalle por institución SIES (>= minInstitutionDetailForBlock). */
  institutions: { present: boolean; count: number; minRequired: number }
  /** (b) Arancel anual 2026 y duración formal/real en SIES. */
  tuitionAndDuration: { present: boolean; hasTuition: boolean; hasDuration: boolean }
  /** (c) Avisos laborales activos en Chile (>= minActiveJobsForBlock). */
  activeJobs: { present: boolean; count: number; minRequired: number }
  /** (d) Ocupados fiables INE ENE para los grupos CIUO de la carrera. */
  eneOccupied: { present: boolean; totalEmployed: number; groupsCount: number }
  /** (e) Cursos relacionados de ProgramBI. */
  programbiCourses: { present: boolean; count: number; courseIds: string[] }
}

export interface CareerA4Evaluation {
  slug: string
  name: string
  hasSiesMatch: boolean
  hasSiesEmp1y: boolean
  hasSiesInc4y: boolean
  hasCargos: boolean
  analysisWordCount: number
  meetsAnalysisWords: boolean
  siesFresh: boolean
  blocks: CareerA4Blocks
  blocksCount: number
  minBlocksRequired: number
  meetsMinBlocks: boolean
  meetsAllCoreGates: boolean
  hysteresis: {
    previouslyIndexed: boolean
    inHysteresis: boolean
    daysSincePrevious: number | null
  }
  indexable: boolean
  failureReasons: string[]
  summary: CareerSiesSummary | null
  activeJobsCount: number
}

export interface CareerEvalContext {
  siesDataset?: SiesDataset
  cargos?: Cargo[]
  employed?: Employed[]
  activeChileOffers?: SnapshotOfferRow[]
  cargoJobsMap?: Map<string, number>
  thresholds?: Thresholds
  indexingConfig?: IndexingConfig
  previousPublicacion?: Publication[]
  now?: Date
}

export function evaluateCareerA4(career: Career, ctx: CareerEvalContext = {}): CareerA4Evaluation {
  const siesDataset = ctx.siesDataset ?? getBaseData().siesDataset
  const cargosList = ctx.cargos ?? getBaseData().cargos
  const employedList = ctx.employed ?? getBaseData().employed
  const thresholds = ctx.thresholds ?? getBaseData().thresholds
  const cfg = ctx.indexingConfig ?? getBaseData().indexingConfig
  const now = ctx.now ?? new Date()
  const prevPub = ctx.previousPublicacion ?? getBaseData().publication

  const siesCareer = matchCareerToSies(career, siesDataset)
  const summary = summarizeCareerSies(siesCareer)
  const freshness = computeSiesFreshness(siesDataset.downloadedAt, thresholds, now)

  const hasSiesMatch = siesCareer !== null
  const hasSiesEmp1y = Boolean(siesCareer?.byInstitutionType.some((r) => r.employability1y !== null))
  const hasSiesInc4y = Boolean(siesCareer?.byInstitutionType.some((r) => r.incomeAvgGrossMonthlyClp.year4 !== null))
  const hasCargos = career.cargoSlugs.length >= 1
  const analysisWordCount = countAnalysisWords(career.analysisText)
  const meetsAnalysisWords = analysisWordCount >= cfg.minAnalysisWords

  // Block (a): Institutions
  const instCount = siesCareer?.institutions.length ?? 0
  const instPresent = instCount >= cfg.minInstitutionDetailForBlock

  // Block (b): Tuition & duration
  const hasTuition = Boolean(
    siesCareer?.tuition2026?.medianClp != null || siesCareer?.byInstitutionType.some((r) => r.tuition2026?.medianClp != null),
  )
  const hasDuration = Boolean(
    siesCareer?.byInstitutionType.some((r) => r.formalDurationSemesters !== null || r.realDurationSemesters !== null),
  )
  const tuitionAndDurationPresent = hasTuition && hasDuration

  // Block (c): Active jobs in Chile snapshot
  let activeJobsCount = 0
  if (ctx.cargoJobsMap) {
    for (const cSlug of career.cargoSlugs) activeJobsCount += ctx.cargoJobsMap.get(cSlug) ?? 0
  } else {
    activeJobsCount = matchCareerActiveJobs(career, ctx.activeChileOffers ?? getBaseData().activeChileOffers, cargosList).count
  }
  const activeJobsPresent = activeJobsCount >= cfg.minActiveJobsForBlock

  // Block (d): ENE occupied counts
  const eneMatch = matchCareerEneOccupied(career, cargosList, employedList, thresholds.publishQualities)
  const enePresent = eneMatch.groups.length >= 1 && eneMatch.totalEmployed > 0

  // Block (e): ProgramBI courses
  const matchedCourses = matchCareerCourses(career, cargosList)
  const coursesPresent = matchedCourses.length >= 1

  const blocks: CareerA4Blocks = {
    institutions: { present: instPresent, count: instCount, minRequired: cfg.minInstitutionDetailForBlock },
    tuitionAndDuration: { present: tuitionAndDurationPresent, hasTuition, hasDuration },
    activeJobs: { present: activeJobsPresent, count: activeJobsCount, minRequired: cfg.minActiveJobsForBlock },
    eneOccupied: { present: enePresent, totalEmployed: eneMatch.totalEmployed, groupsCount: eneMatch.groups.length },
    programbiCourses: { present: coursesPresent, count: matchedCourses.length, courseIds: matchedCourses.map((c) => c.id) },
  }

  const blocksCount = [instPresent, tuitionAndDurationPresent, activeJobsPresent, enePresent, coursesPresent].filter(Boolean).length
  const meetsMinBlocks = blocksCount >= cfg.minBlocks

  const failureReasons: string[] = []
  if (!hasSiesMatch) failureReasons.push("Sin coincidencia en sies-carreras.json.")
  if (!hasSiesEmp1y) failureReasons.push("Sin dato SIES de empleabilidad al 1.er año.")
  if (!hasSiesInc4y) failureReasons.push("Sin dato SIES de ingreso al 4.º año.")
  if (!hasCargos) failureReasons.push("Sin cargos asociados.")
  if (!meetsAnalysisWords) failureReasons.push(`Análisis editorial con ${analysisWordCount} palabras (mínimo ${cfg.minAnalysisWords}).`)
  if (!freshness.isFresh) failureReasons.push(`Datos SIES con ${freshness.ageDays} días (máximo ${freshness.maxAgeDays}).`)
  if (!meetsMinBlocks) failureReasons.push(`${blocksCount} de 5 bloques disponibles (mínimo ${cfg.minBlocks}).`)

  const meetsAllCoreGates =
    hasSiesMatch && hasSiesEmp1y && hasSiesInc4y && hasCargos && meetsAnalysisWords && freshness.isFresh && meetsMinBlocks

  // Hysteresis: prevents flip-flopping if a previously indexable career dips temporarily in blocks (e.g. active jobs)
  const prevEntry = prevPub.find((p) => p.path === `/carreras/${career.slug}`)
  const previouslyIndexed = Boolean(prevEntry?.publicable)
  let inHysteresis = false
  let daysSincePrevious: number | null = null

  if (!meetsAllCoreGates && previouslyIndexed && prevEntry && freshness.isFresh && hasSiesMatch && hasSiesEmp1y && hasSiesInc4y && hasCargos && meetsAnalysisWords) {
    const prevMs = Date.parse(`${prevEntry.updatedAt}T00:00:00Z`)
    if (!Number.isNaN(prevMs)) {
      daysSincePrevious = Math.max(0, Math.floor((now.getTime() - prevMs) / 86_400_000))
      if (daysSincePrevious < cfg.careerHysteresisDays) {
        inHysteresis = true
      }
    }
  }

  return {
    slug: career.slug,
    name: career.name,
    hasSiesMatch,
    hasSiesEmp1y,
    hasSiesInc4y,
    hasCargos,
    analysisWordCount,
    meetsAnalysisWords,
    siesFresh: freshness.isFresh,
    blocks,
    blocksCount,
    minBlocksRequired: cfg.minBlocks,
    meetsMinBlocks,
    meetsAllCoreGates,
    hysteresis: {
      previouslyIndexed,
      inHysteresis,
      daysSincePrevious,
    },
    indexable: meetsAllCoreGates || inHysteresis,
    failureReasons,
    summary,
    activeJobsCount,
  }
}

export function evaluateAllCareersA4(careersList?: Career[], ctx: CareerEvalContext = {}): CareerA4Evaluation[] {
  const list = careersList ?? getBaseData().careers
  const cargoJobsMap = ctx.cargoJobsMap ?? buildCargoJobsCountMap(ctx.activeChileOffers ?? getBaseData().activeChileOffers, ctx.cargos ?? getBaseData().cargos)
  const sharedCtx: CareerEvalContext = { ...ctx, cargoJobsMap }
  return list.map((c) => evaluateCareerA4(c, sharedCtx))
}

// ---------- A5 Rankings (5 rankings) ----------

export const CAREER_RANKING_SLUGS = [
  "mejor-pagadas",
  "mayor-empleabilidad",
  "tecnicas-mejor-pagadas",
  "mejor-pagadas-alta-empleabilidad",
  "mas-avisos-activos",
] as const

export type CareerRankingSlug = (typeof CAREER_RANKING_SLUGS)[number]

export interface CareerRankingItem {
  rank: number
  slug: string
  name: string
  siesArea: string | null
  institutionTypes: SiesInstitutionType[]
  employability1yPct: number | null
  income4yClp: number | null
  activeJobsCount: number
  careerIndexable: boolean
}

export interface CareerRanking {
  slug: CareerRankingSlug
  title: string
  description: string
  metricLabel: string
  thresholdApplied: string
  minCareersRequired: number
  careersCount: number
  indexable: boolean
  reason: string
  items: CareerRankingItem[]
}

export function computeCareerRankings(
  careersList?: Career[],
  ctx: CareerEvalContext = {},
): CareerRanking[] {
  const list = careersList ?? getBaseData().careers
  const siesDataset = ctx.siesDataset ?? getBaseData().siesDataset
  const thresholds = ctx.thresholds ?? getBaseData().thresholds
  const cfg = ctx.indexingConfig ?? getBaseData().indexingConfig
  const now = ctx.now ?? new Date()
  const freshness = computeSiesFreshness(siesDataset.downloadedAt, thresholds, now)
  const evals = evaluateAllCareersA4(list, ctx)
  const evalMap = new Map(evals.map((e) => [e.slug, e]))

  interface EnrichedRow {
    career: Career
    evalResult: CareerA4Evaluation
    summary: CareerSiesSummary | null
    activeJobs: number
  }

  const enriched: EnrichedRow[] = list.map((career) => {
    const evalResult = evalMap.get(career.slug)!
    return {
      career,
      evalResult,
      summary: evalResult.summary,
      activeJobs: evalResult.activeJobsCount,
    }
  })

  const toItem = (
    row: EnrichedRow,
    idx: number,
    overrides?: { emp?: number | null; inc?: number | null; types?: SiesInstitutionType[] },
  ): CareerRankingItem => ({
    rank: idx + 1,
    slug: row.career.slug,
    name: row.career.name,
    siesArea: row.career.siesArea,
    institutionTypes: overrides?.types ?? row.summary?.institutionTypes ?? [],
    employability1yPct: overrides?.emp !== undefined ? overrides.emp : (row.summary?.employability1yPct ?? null),
    income4yClp: overrides?.inc !== undefined ? overrides.inc : (row.summary?.income4yClp ?? null),
    activeJobsCount: row.activeJobs,
    careerIndexable: row.evalResult.indexable,
  })

  // 1. mejor-pagadas
  const mejorPagadasRows = enriched
    .filter((r) => r.summary?.income4yClp != null)
    .sort(
      (a, b) =>
        (b.summary!.income4yClp! - a.summary!.income4yClp!) ||
        ((b.summary!.employability1yPct ?? 0) - (a.summary!.employability1yPct ?? 0)) ||
        a.career.slug.localeCompare(b.career.slug),
    )

  // 2. mayor-empleabilidad
  const mayorEmpRows = enriched
    .filter((r) => r.summary?.employability1yPct != null)
    .sort(
      (a, b) =>
        (b.summary!.employability1yPct! - a.summary!.employability1yPct!) ||
        ((b.summary!.income4yClp ?? 0) - (a.summary!.income4yClp ?? 0)) ||
        a.career.slug.localeCompare(b.career.slug),
    )

  // 3. tecnicas-mejor-pagadas (IP + CFT only)
  const tecnicasRows = enriched
    .filter((r) => r.summary?.ipCft.hasIpCft && r.summary.ipCft.income4yClp != null)
    .sort(
      (a, b) =>
        (b.summary!.ipCft.income4yClp! - a.summary!.ipCft.income4yClp!) ||
        ((b.summary!.ipCft.employability1yPct ?? 0) - (a.summary!.ipCft.employability1yPct ?? 0)) ||
        a.career.slug.localeCompare(b.career.slug),
    )

  // 4. mejor-pagadas-alta-empleabilidad
  const minEmp = cfg.highEmployabilityMinPct
  const altaEmpRows = enriched
    .filter(
      (r) =>
        r.summary?.employability1yPct != null &&
        r.summary.employability1yPct >= minEmp &&
        r.summary.income4yClp != null,
    )
    .sort(
      (a, b) =>
        (b.summary!.income4yClp! - a.summary!.income4yClp!) ||
        (b.summary!.employability1yPct! - a.summary!.employability1yPct!) ||
        a.career.slug.localeCompare(b.career.slug),
    )

  // 5. mas-avisos-activos (only MiApoyo snapshot)
  const avisosRows = enriched
    .filter((r) => r.activeJobs > 0)
    .sort(
      (a, b) =>
        (b.activeJobs - a.activeJobs) ||
        ((b.summary?.income4yClp ?? 0) - (a.summary?.income4yClp ?? 0)) ||
        a.career.slug.localeCompare(b.career.slug),
    )

  const minReq = cfg.minCareersForRanking
  const siesOk = (count: number) => count >= minReq && freshness.isFresh
  const siesReason = (count: number, extra = "") =>
    !freshness.isFresh
      ? `Datos SIES con ${freshness.ageDays} días (máximo ${freshness.maxAgeDays}).`
      : `${count} carreras cumplen el criterio${extra} (mínimo ${minReq}).`

  return [
    {
      slug: "mejor-pagadas",
      title: "Carreras mejor pagadas en Chile",
      description: "Ranking por ingreso bruto promedio al 4.º año según SIES (mifuturo.cl), en pesos de septiembre de 2026.",
      metricLabel: "Ingreso bruto 4.º año (SIES)",
      thresholdApplied: `>= ${minReq} carreras con ingreso al 4.º año en SIES y frescura <= ${freshness.maxAgeDays} días`,
      minCareersRequired: minReq,
      careersCount: mejorPagadasRows.length,
      indexable: siesOk(mejorPagadasRows.length),
      reason: siesReason(mejorPagadasRows.length),
      items: mejorPagadasRows.map((r, i) => toItem(r, i)),
    },
    {
      slug: "mayor-empleabilidad",
      title: "Carreras con mayor empleabilidad en Chile",
      description: "Ranking por tasa de empleabilidad al 1.er año tras la titulación según SIES (mifuturo.cl).",
      metricLabel: "Empleabilidad 1.er año (SIES)",
      thresholdApplied: `>= ${minReq} carreras con empleabilidad al 1.er año en SIES y frescura <= ${freshness.maxAgeDays} días`,
      minCareersRequired: minReq,
      careersCount: mayorEmpRows.length,
      indexable: siesOk(mayorEmpRows.length),
      reason: siesReason(mayorEmpRows.length),
      items: mayorEmpRows.map((r, i) => toItem(r, i)),
    },
    {
      slug: "tecnicas-mejor-pagadas",
      title: "Carreras técnicas y de IP mejor pagadas en Chile",
      description: "Ranking exclusivo para formación en CFT e Institutos Profesionales (IP) según ingreso bruto al 4.º año SIES.",
      metricLabel: "Ingreso bruto 4.º año IP/CFT (SIES)",
      thresholdApplied: `>= ${minReq} carreras con filas IP o CFT en SIES y frescura <= ${freshness.maxAgeDays} días`,
      minCareersRequired: minReq,
      careersCount: tecnicasRows.length,
      indexable: siesOk(tecnicasRows.length),
      reason: siesReason(tecnicasRows.length, " en CFT/IP"),
      items: tecnicasRows.map((r, i) =>
        toItem(r, i, {
          emp: r.summary!.ipCft.employability1yPct,
          inc: r.summary!.ipCft.income4yClp,
          types: r.summary!.ipCft.institutionTypes,
        }),
      ),
    },
    {
      slug: "mejor-pagadas-alta-empleabilidad",
      title: `Carreras mejor pagadas con empleabilidad >= ${minEmp} %`,
      description: `Carreras que combinan empleabilidad al 1.er año de al menos ${minEmp} % e ingreso bruto al 4.º año según SIES.`,
      metricLabel: `Ingreso 4.º año (empleabilidad >= ${minEmp} %)`,
      thresholdApplied: `>= ${minReq} carreras con empleabilidad >= ${minEmp} % e ingreso al 4.º año en SIES`,
      minCareersRequired: minReq,
      careersCount: altaEmpRows.length,
      indexable: siesOk(altaEmpRows.length),
      reason: siesReason(altaEmpRows.length, ` con empleabilidad >= ${minEmp} %`),
      items: altaEmpRows.map((r, i) => toItem(r, i)),
    },
    {
      slug: "mas-avisos-activos",
      title: "Carreras con más avisos laborales activos en Chile",
      description: "Ranking calculado exclusivamente sobre ofertas activas en Chile del catálogo verificado de MiApoyo.",
      metricLabel: "Avisos activos en Chile (MiApoyo)",
      thresholdApplied: `>= ${minReq} carreras con avisos activos en el snapshot de MiApoyo`,
      minCareersRequired: minReq,
      careersCount: avisosRows.length,
      indexable: avisosRows.length >= minReq,
      reason: `${avisosRows.length} carreras tienen avisos activos en Chile (mínimo ${minReq}).`,
      items: avisosRows.map((r, i) => toItem(r, i)),
    },
  ]
}

export function getCareerRanking(slug: string, careersList?: Career[], ctx: CareerEvalContext = {}): CareerRanking | null {
  if (!(CAREER_RANKING_SLUGS as readonly string[]).includes(slug)) return null
  return computeCareerRankings(careersList, ctx).find((r) => r.slug === slug) ?? null
}

// ---------- Publication computation (for scripts/data/build.ts) ----------

export function buildCarrerasPublicationEntries(
  careersList: Career[],
  opts: {
    siesDataset: SiesDataset
    cargos: Cargo[]
    employed: Employed[]
    activeChileOffers: SnapshotOfferRow[]
    thresholds: Thresholds
    indexingConfig: IndexingConfig
    previousPublicacion: Publication[]
    updatedAt: string
    now?: Date
  },
): {
  entries: Publication[]
  evaluations: CareerA4Evaluation[]
  rankings: CareerRanking[]
  hubIndexable: boolean
} {
  const now = opts.now ?? new Date()
  const cargoJobsMap = buildCargoJobsCountMap(opts.activeChileOffers, opts.cargos)
  const ctx: CareerEvalContext = {
    siesDataset: opts.siesDataset,
    cargos: opts.cargos,
    employed: opts.employed,
    activeChileOffers: opts.activeChileOffers,
    cargoJobsMap,
    thresholds: opts.thresholds,
    indexingConfig: opts.indexingConfig,
    previousPublicacion: opts.previousPublicacion,
    now,
  }

  const evaluations = evaluateAllCareersA4(careersList, ctx)
  const rankings = computeCareerRankings(careersList, ctx)
  const freshness = computeSiesFreshness(opts.siesDataset.downloadedAt, opts.thresholds, now)
  const indexableCareersCount = evaluations.filter((e) => e.indexable).length
  const hubIndexable = indexableCareersCount >= opts.indexingConfig.minIndexableCareersForHub && freshness.isFresh

  const entries: Publication[] = []
  const warnings: string[] = freshness.isWarning
    ? [`SIES tiene ${freshness.ageDays} días desde la descarga (aviso a los ${freshness.warnAgeDays} días).`]
    : []

  entries.push(
    publicationSchema.parse({
      path: "/carreras",
      publicable: hubIndexable,
      reason: freshness.isFresh
        ? `${indexableCareersCount} de ${evaluations.length} carreras cumplen A4 (mínimo ${opts.indexingConfig.minIndexableCareersForHub}).`
        : `Datos SIES vencidos (${freshness.ageDays} días > ${freshness.maxAgeDays}).`,
      threshold: `>= ${opts.indexingConfig.minIndexableCareersForHub} carreras indexables A4 y frescura SIES <= ${freshness.maxAgeDays} días`,
      warnings,
      updatedAt: opts.updatedAt,
    }),
  )

  for (const ev of evaluations) {
    const prev = opts.previousPublicacion.find((p) => p.path === `/carreras/${ev.slug}`)
    // Keep original updatedAt while inside hysteresis grace window so the 14-day clock converges cleanly.
    const entryDate = ev.hysteresis.inHysteresis && prev ? prev.updatedAt : opts.updatedAt
    const evWarnings = [...warnings]
    if (ev.hysteresis.inHysteresis) {
      evWarnings.push(
        `En ventana de histéresis (${ev.hysteresis.daysSincePrevious ?? 0}/${opts.indexingConfig.careerHysteresisDays} días): mantiene indexación temporal.`,
      )
    }
    entries.push(
      publicationSchema.parse({
        path: `/carreras/${ev.slug}`,
        publicable: ev.indexable,
        reason: ev.meetsAllCoreGates
          ? `Cumple A4: ${ev.blocksCount}/5 bloques, ${ev.analysisWordCount} palabras, SIES emp1y + ing4y y ${ev.blocks.activeJobs.count} avisos activos.`
          : ev.hysteresis.inHysteresis
            ? `Mantiene indexación por histéresis (${ev.blocksCount}/5 bloques; ${ev.failureReasons.join(" ")}).`
            : ev.failureReasons.join(" "),
        threshold: `SIES emp1y + ing4y, >= 1 cargo, >= ${opts.indexingConfig.minAnalysisWords} palabras, >= ${opts.indexingConfig.minBlocks}/5 bloques, frescura SIES <= ${freshness.maxAgeDays} días`,
        warnings: evWarnings,
        updatedAt: entryDate,
      }),
    )
  }

  for (const ranking of rankings) {
    entries.push(
      publicationSchema.parse({
        path: `/carreras/rankings/${ranking.slug}`,
        publicable: ranking.indexable,
        reason: ranking.reason,
        threshold: ranking.thresholdApplied,
        warnings,
        updatedAt: opts.updatedAt,
      }),
    )
  }

  return { entries, evaluations, rankings, hubIndexable }
}

// ---------- Single source of truth (backed by publicacion.json + SIES freshness) ----------

export function isCarrerasHubIndexable(now: Date = new Date()): boolean {
  const data = getBaseData()
  const entry = data.publication.find((p) => p.path === "/carreras")
  if (!entry?.publicable) return false
  return computeSiesFreshness(data.siesDataset.downloadedAt, data.thresholds, now).isFresh
}

export function isCareerIndexable(slug: string, now: Date = new Date()): boolean {
  const data = getBaseData()
  const entry = data.publication.find((p) => p.path === `/carreras/${slug}`)
  if (!entry?.publicable) return false
  return computeSiesFreshness(data.siesDataset.downloadedAt, data.thresholds, now).isFresh
}

export function isRankingIndexable(slug: string, now: Date = new Date()): boolean {
  if (!(CAREER_RANKING_SLUGS as readonly string[]).includes(slug)) return false
  const data = getBaseData()
  const entry = data.publication.find((p) => p.path === `/carreras/rankings/${slug}`)
  if (!entry?.publicable) return false
  if (slug === "mas-avisos-activos") return true
  return computeSiesFreshness(data.siesDataset.downloadedAt, data.thresholds, now).isFresh
}

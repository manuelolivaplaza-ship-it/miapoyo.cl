import { courses } from "@/data/programbi/cursos"
import type { Course, CourseId } from "@/types"
import { JOB_MATCH_VERSION, type CatalogOffer, type PersonalJobs, type SearchProfile } from "./catalog-model"
import { classifyOfferSource, isProgramBiGetOnBoardCoursesEnabled } from "./search-engine"
import { codeForTitle, containsWords, directRoleMatch } from "./catalog-normalize"
import { isRecentWithinDays } from "./freshness"
import {
  allowedOfferLocation,
  CALCE_CONFIG,
  canonicalSkillKey,
  computeLocalPercentile,
  evaluateUnifiedMatch,
  normalizeText,
} from "./match"

export const HIGH_MATCH = CALCE_CONFIG.highMatchThreshold
export { computeLocalPercentile }

export function allowedLocation(profile: Pick<SearchProfile, "locationMode" | "region" | "comuna">, offer: CatalogOffer) {
  return allowedOfferLocation(profile, offer)
}

export function matchesOffer(offer: CatalogOffer, query: string) {
  if (!normalizeText(query) || directRoleMatch(offer.title, offer.cargoSlug, query)) return true
  const searchable = [offer.title, offer.company, ...offer.skills].join(" ")
  return normalizeText(query)
    .split(" ")
    .every((word) => containsWords(searchable, word))
}

export function searchPublicOffers(
  offers: CatalogOffer[],
  query: string,
  region: string,
  modality: CatalogOffer["modality"],
  schedule: CatalogOffer["schedule"],
  cargoSlugs = new Set<string>(),
) {
  const locationMode = modality === "remoto" ? "remoto" : modality ? "local" : "ambas"
  return offers.filter(
    (offer) =>
      offer.availability !== "closed" &&
      allowedLocation({ region, locationMode, comuna: "" }, offer) &&
      (!modality || modality === offer.modality) &&
      (!schedule || schedule === offer.schedule) &&
      ((offer.cargoSlug && cargoSlugs.has(offer.cargoSlug)) || matchesOffer(offer, query)),
  )
}

// Un solo formateador: crearlo por oferta era lo más caro del radar.
const listFormatEs = new Intl.ListFormat("es-CL", { type: "conjunction" })
const listEs = (items: string[]) => listFormatEs.format(items)

export function scoreJob(profile: SearchProfile, offer: CatalogOffer) {
  const unified = evaluateUnifiedMatch(profile, offer, { codeForTitle })

  const pros = unified.calza
  const cons: string[] = [
    ...unified.teFalta,
    ...(unified.noSabemos.length > 0 && unified.teFalta.length < 3
      ? [`Faltan datos para comparar ${listEs(unified.noSabemos.slice(0, 3))}.`]
      : []),
  ].slice(0, 3)

  const reasons = [
    ...unified.calza,
    ...unified.teFalta,
    unified.noSabemos.length > 0 ? `Faltan datos para comparar ${listEs(unified.noSabemos)}.` : "",
  ]
    .filter(Boolean)
    .slice(0, 3)

  return {
    offer,
    score: unified.score,
    partial: unified.partial,
    lacksRequirements: unified.lacksRequirements,
    calza: unified.calza,
    teFalta: unified.teFalta,
    noSabemos: unified.noSabemos,
    missingRequired: unified.missingRequired,
    presentSkills: unified.presentSkills,
    high: unified.high,
    reasons,
    pros,
    cons,
    gaps: cons,
    missing: unified.missing,
    located: unified.located,
    fitsRole: unified.fitsRole,
  }
}

export type RankedJob = ReturnType<typeof scoreJob>

export function rankJobs(profile: SearchProfile, offers: CatalogOffer[], now: Date = new Date()) {
  return offers
    .filter((offer) => offer.availability !== "closed" && allowedLocation(profile, offer))
    .map((offer) => scoreJob(profile, offer))
    .sort(
      (a, b) =>
        Number(isRecentWithinDays(b.offer.datePosted, now, 7)) - Number(isRecentWithinDays(a.offer.datePosted, now, 7)) ||
        Number(b.fitsRole) - Number(a.fitsRole) ||
        Number(b.high) - Number(a.high) ||
        b.score - a.score ||
        b.offer.datePosted.localeCompare(a.offer.datePosted),
    )
}

const programbiCourses = { "power bi": "power-bi", excel: "excel", sql: "sql", python: "python" } as const

const programbiCourseMap: Record<string, CourseId> = {
  excel: "excel",
  "power bi": "power-bi",
  sql: "sql",
  python: "python",
  "analisis de datos": "analisis-de-datos",
}

export function courseRecommendationsForMissing(missingSkills: string[]): Course[] {
  const seen = new Set<CourseId>()
  const recommended: Course[] = []
  for (const skill of missingSkills) {
    const courseId = programbiCourseMap[canonicalSkillKey(skill)]
    if (!courseId || seen.has(courseId)) continue
    const course = courses.find((c) => c.id === courseId)
    if (course) {
      seen.add(courseId)
      recommended.push(course)
    }
  }
  return recommended
}

export function courseGap(jobs: RankedJob[]) {
  const allowGetOnBoard = isProgramBiGetOnBoardCoursesEnabled()
  const high = jobs.filter((job) => job.high && (allowGetOnBoard || classifyOfferSource(job.offer) !== "getonboard"))
  if (high.length === 0) return undefined
  const counts = new Map<string, number>()
  for (const job of high) {
    for (const skill of new Set(job.missingRequired.map(canonicalSkillKey))) {
      counts.set(skill, (counts.get(skill) ?? 0) + 1)
    }
  }
  return Object.entries(programbiCourses)
    .map(([skill, id]) => ({ skill, id, count: counts.get(skill) ?? 0 }))
    .filter(({ count }) => count >= 3 && count / high.length >= 0.3)
    .sort((a, b) => b.count - a.count)[0]
}

export function discoverJobs(state: PersonalJobs, offers: CatalogOffer[], now: Date): PersonalJobs {
  if (!state.profile.alerts || !state.profile.roles.length || !offers.some((offer) => offer.availability !== "unknown")) {
    return state
  }
  const ranked = rankJobs(state.profile, offers).filter(({ high, offer }) => high && !state.applications[offer.id])
  const migrating = state.matchVersion !== JOB_MATCH_VERSION
  const seen = new Set(migrating ? [] : state.seen)
  const prior = migrating ? new Map(state.notifications.map((notice) => [notice.id, notice])) : null
  const added = ranked.filter(({ offer }) => !seen.has(offer.id))
  if (!added.length && !migrating) return state
  const notifications = added.slice(0, 20).map(({ offer, score }) => ({
    id: offer.id,
    title: offer.title,
    company: offer.company,
    score: Math.max(80, score),
    foundAt: prior?.get(offer.id)?.foundAt ?? now.toISOString(),
    read: prior?.get(offer.id)?.read ?? false,
  }))
  const newIds = new Set(notifications.map(({ id }) => id))
  return {
    ...state,
    matchVersion: JOB_MATCH_VERSION,
    seen: [...new Set([...newIds, ...seen])].slice(0, 750),
    notifications: [
      ...notifications,
      ...(migrating ? [] : state.notifications.filter(({ id }) => !newIds.has(id))),
    ].slice(0, 40),
  }
}

export function filterJobs(jobs: RankedJob[], query: string) {
  return query.trim() ? jobs.filter(({ offer }) => matchesOffer(offer, query)) : jobs
}

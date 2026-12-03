import { courses } from "@/data/programbi/cursos"
import type { Course, CourseId } from "@/types"
import { HIGH_MATCH, JOB_MATCH_VERSION, type CatalogOffer, type PersonalJobs, type SearchProfile } from "./catalog-model"
import { codeForTitle, containsWords, directRoleMatch, skillKey } from "./catalog-normalize"
import { normalizeText } from "./match"

export function allowedLocation(profile: Pick<SearchProfile, "locationMode" | "region" | "comuna">, offer: CatalogOffer) {
  if (offer.modality === "remoto") return profile.locationMode !== "local"
  if (profile.locationMode === "remoto") return false
  if (profile.region && offer.regionSlug !== profile.region) return false
  return !profile.comuna || normalizeText(offer.comuna ?? "") === normalizeText(profile.comuna)
}

export function matchesOffer(offer: CatalogOffer, query: string) {
  if (!normalizeText(query) || directRoleMatch(offer.title, offer.cargoSlug, query)) return true
  const searchable = [offer.title, offer.company, ...offer.skills].join(" ")
  return normalizeText(query).split(" ").every((word) => containsWords(searchable, word))
}

export function searchPublicOffers(offers: CatalogOffer[], query: string, region: string,
  modality: CatalogOffer["modality"], schedule: CatalogOffer["schedule"], cargoSlugs = new Set<string>()) {
  const locationMode = modality === "remoto" ? "remoto" : modality ? "local" : "ambas"
  return offers.filter((offer) => offer.availability !== "closed" &&
    allowedLocation({ region, locationMode, comuna: "" }, offer) &&
    (!modality || modality === offer.modality) && (!schedule || schedule === offer.schedule) &&
    ((offer.cargoSlug && cargoSlugs.has(offer.cargoSlug)) || matchesOffer(offer, query)))
}

interface Factor {
  weight: number
  value: number
  mustMatch?: boolean
  positive?: string
  negative?: string
  unknown?: string
}

const list = (items: string[]) => new Intl.ListFormat("es-CL", { type: "conjunction" }).format(items)

export function scoreJob(profile: SearchProfile, offer: CatalogOffer) {
  const factors: Factor[] = []
  const fitsRole = profile.roles.some((role) => directRoleMatch(offer.title, offer.cargoSlug, role))
  const relatedRole = !fitsRole && Boolean(offer.ciuoCode && profile.roles.some((role) => codeForTitle(role) === offer.ciuoCode))
  if (profile.roles.length) factors.push({
    weight: 38, value: fitsRole ? 1 : relatedRole ? 0.35 : 0, positive: "cargo objetivo",
    negative: "cargo distinto",
  })

  const located = allowedLocation(profile, offer)
  const haveLocation = offer.modality === "remoto" || Boolean(offer.regionSlug || offer.comuna)
  factors.push({
    weight: 17, value: located && haveLocation ? 1 : 0, positive: offer.modality === "remoto" ? "modalidad remota" : "ubicación",
    negative: !located ? "ubicación o modalidad" : undefined, unknown: located && !haveLocation ? "ubicación" : undefined,
  })

  if (profile.schedule) factors.push({
    weight: 10, value: profile.schedule === offer.schedule ? 1 : 0, mustMatch: true,
    positive: "jornada", negative: offer.schedule ? "jornada distinta" : undefined, unknown: !offer.schedule ? "jornada" : undefined,
  })
  if (profile.minSalary !== null) {
    const salary = offer.salary
    const comparable = salary?.currency === "CLP" && salary.period === "mes"
    const ceiling = comparable ? salary.max ?? salary.min : undefined
    factors.push({
      weight: 10, value: ceiling !== undefined && ceiling >= profile.minSalary ? 1 : 0, mustMatch: true,
      positive: "rango de sueldo", negative: ceiling !== undefined ? "sueldo bajo tu objetivo" : undefined,
      unknown: ceiling === undefined ? "sueldo mensual en CLP" : undefined,
    })
  }

  const expected = offer.minYears
  const hasExperience = profile.years !== null && expected !== undefined
  const experienceFits = profile.years !== null && expected !== undefined && profile.years >= expected
  if (expected !== undefined) factors.push({
    weight: 13, value: experienceFits ? 1 : 0, positive: "experiencia requerida", mustMatch: true,
    negative: hasExperience ? "experiencia solicitada" : undefined, unknown: !hasExperience ? "años de experiencia" : undefined,
  })

  const possessed = new Set(profile.skills.map(skillKey))
  const required = new Set(offer.requiredSkills?.map(skillKey))
  const tagged = [...(offer.requiredSkills ?? []), ...(offer.preferredSkills ?? [])]
  const claimed = [...new Map([...tagged, ...offer.skills].map((skill) => [skillKey(skill), skill])).values()]
  const presentSkills = claimed.filter((skill) => possessed.has(skillKey(skill)))
  const missing = profile.skills.length ? claimed.filter((skill) => !possessed.has(skillKey(skill))) : []
  const missingRequired = missing.filter((skill) => required.has(skillKey(skill)))
  const missingMentioned = missing.filter((skill) => !required.has(skillKey(skill)))
  const weightOf = (skill: string) => required.has(skillKey(skill)) ? 2 : 1
  const skillRatio = claimed.length ? presentSkills.reduce((sum, skill) => sum + weightOf(skill), 0) /
    claimed.reduce((sum, skill) => sum + weightOf(skill), 0) : 0
  if (claimed.length) factors.push({
    weight: 22, value: skillRatio,
    positive: presentSkills.length ? list(presentSkills.slice(0, 3)) : undefined,
    unknown: !profile.skills.length ? "habilidades de tu perfil" : undefined,
  })

  const total = factors.reduce((sum, { weight }) => sum + weight, 0)
  const unknowns = factors.flatMap((factor) => factor.unknown ? [factor.unknown] : [])
  const hasEvidence = experienceFits || presentSkills.some((skill) => required.has(skillKey(skill)))
  const partial = Boolean(unknowns.length || !hasEvidence || offer.availability === "unknown")
  const unverified = profile.years !== null && expected === undefined ? [...unknowns, "años de experiencia"] : unknowns
  const score = profile.roles.length ? Math.min(partial || !fitsRole ? HIGH_MATCH - 1 : 100,
    Math.round(100 * factors.reduce((sum, { weight, value }) => sum + weight * value, 0) / total)) : 0
  const respectsPreferences = factors.every((factor) => !factor.mustMatch || factor.value > 0)
  const high = fitsRole && located && !partial && score >= HIGH_MATCH &&
    offer.availability !== "closed" && respectsPreferences
  const positives = factors.flatMap((factor) => factor.value > 0.65 && factor.positive ? [factor.positive] : [])
  if (presentSkills.length && skillRatio <= 0.65) positives.push(list(presentSkills.slice(0, 3)))
  const differences = factors.flatMap((factor) => factor.value === 0 && factor.negative ? [factor.negative] : [])

  const pros: string[] = [
    ...positives.slice(0, 2).map((p) => `Calza en ${p}.`),
    ...(relatedRole ? ["El aviso corresponde a una ocupación relacionada."] : []),
    ...(experienceFits ? ["Cumples con los años de experiencia solicitados."] : []),
  ].slice(0, 3)

  const cons: string[] = [
    ...(missingRequired.length ? [`Faltan habilidades requeridas: ${list(missingRequired.slice(0, 3))}.`] : []),
    ...(missingMentioned.length ? [`También menciona: ${list(missingMentioned.slice(0, 3))}.`] : []),
    ...differences.map((d) => `Por revisar: ${d}.`),
    ...(unverified.length
      ? [`Faltan datos para comparar ${list(unverified.slice(0, 3))}.`]
      : !hasEvidence
        ? ["Falta confirmar experiencia o habilidades para afinar el calce."]
        : []),
  ].slice(0, 3)

  const reasons = [
    positives.length ? "Calza en " + list(positives) + "." : "",
    relatedRole ? "El aviso corresponde a una ocupación relacionada." : "",
    differences.length ? "Por revisar " + list(differences) + "." : "",
    missingRequired.length ? "El aviso pide " + list(missingRequired.slice(0, 3)) + " y faltan en tu perfil." : "",
    missingMentioned.length ? "El aviso también menciona " + list(missingMentioned.slice(0, 3)) + "." : "",
    unverified.length ? "Faltan datos para comparar " + list(unverified) + "." :
      !hasEvidence ? "Falta confirmar experiencia o habilidades para afinar el calce." : "",
  ].filter(Boolean).slice(0, 3)

  return {
    offer,
    score,
    reasons,
    pros,
    cons,
    gaps: cons,
    missing: missing.slice(0, 3),
    missingRequired,
    presentSkills,
    located,
    fitsRole,
    partial,
    high,
  }
}

export type RankedJob = ReturnType<typeof scoreJob>

export function rankJobs(profile: SearchProfile, offers: CatalogOffer[]) {
  return offers.filter((offer) => offer.availability !== "closed" && allowedLocation(profile, offer)).map((offer) => scoreJob(profile, offer))
    .sort((a, b) => Number(b.fitsRole) - Number(a.fitsRole) || Number(b.high) - Number(a.high) || b.score - a.score ||
      b.offer.datePosted.localeCompare(a.offer.datePosted))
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
    const courseId = programbiCourseMap[skillKey(skill)]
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
  const high = jobs.filter((job) => job.high)
  const counts = new Map<string, number>()
  for (const job of high) {
    for (const skill of new Set(job.missingRequired.map(skillKey))) counts.set(skill, (counts.get(skill) ?? 0) + 1)
  }
  return Object.entries(programbiCourses).map(([skill, id]) => ({ skill, id, count: counts.get(skill) ?? 0 }))
    .filter(({ count }) => count >= 3 && count / high.length >= 0.3)
    .sort((a, b) => b.count - a.count)[0]
}

export function discoverJobs(state: PersonalJobs, offers: CatalogOffer[], now: Date): PersonalJobs {
  if (!state.profile.alerts || !state.profile.roles.length || !offers.some((offer) => offer.availability !== "unknown")) return state
  const ranked = rankJobs(state.profile, offers).filter(({ high, offer }) =>
    high && !state.applications[offer.id])
  const migrating = state.matchVersion !== JOB_MATCH_VERSION
  const seen = new Set(migrating ? [] : state.seen)
  const prior = migrating ? new Map(state.notifications.map((notice) => [notice.id, notice])) : null
  const added = ranked.filter(({ offer }) => !seen.has(offer.id))
  if (!added.length && !migrating) return state
  const notifications = added.slice(0, 20).map(({ offer, score }) => ({
    id: offer.id, title: offer.title, company: offer.company, score,
    foundAt: prior?.get(offer.id)?.foundAt ?? now.toISOString(), read: prior?.get(offer.id)?.read ?? false,
  }))
  const newIds = new Set(notifications.map(({ id }) => id))
  return {
    ...state,
    matchVersion: JOB_MATCH_VERSION,
    seen: [...new Set([...newIds, ...seen])].slice(0, 750),
    notifications: [...notifications, ...(migrating ? [] : state.notifications.filter(({ id }) => !newIds.has(id)))].slice(0, 40),
  }
}

export function filterJobs(jobs: RankedJob[], query: string) {
  return query.trim() ? jobs.filter(({ offer }) => matchesOffer(offer, query)) : jobs
}

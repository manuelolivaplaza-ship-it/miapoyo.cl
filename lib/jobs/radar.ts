import type { LocalProfile } from "@/lib/alerts/types"
import {
  defaultRadarPreferences,
  type ApplicationRecord,
  type OfferSnapshot,
  type RadarPreferences,
} from "@/lib/platform/types"
import type { CatalogOffer, SearchProfile } from "./catalog-model"
import { normalizeText } from "./match"
import { courseGap, rankJobs, type RankedJob } from "./search-ranking"

export interface CargoRefOption {
  slug: string
  name: string
  ciuoCode?: string
  synonyms?: string[]
  groupName: string
  groupShortName?: string
  esiYear?: number
  sourceKind?: "ine_esi" | "casen"
  nationalP25: number | null
  nationalP50: number | null
  nationalP75?: number | null
  byRegion: Record<string, { p25: number | null; p50: number | null; p75?: number | null }>
}

export interface RegionRefOption {
  slug: string
  name: string
}

export interface IneSalaryComparison {
  cargoName: string
  cargoSlug: string
  groupName: string
  groupShortName: string
  scopeLabel: string
  estimatedLabel: string
  basisLabel: "Líquido estimado" | "Bruto estimado"
  year: number
  sourceKind: "ine_esi" | "casen"
  p25: number | null
  p50: number
  p75: number | null
  deltaPercent: number | null
}

export interface RadarMatch extends RankedJob {
  freshnessLabel: string
  daysOld: number
  isFresh: boolean
  ineSalary: IneSalaryComparison | null
}

// Equivalencias bilingües para conectar cargos chilenos con avisos remotos internacionales autorizados (ej. Jobicy).
const BILINGUAL_ROLE_ALIASES: Record<string, string[]> = {
  "analista-de-datos": ["data analyst", "analytics engineer", "business intelligence", "product analyst", "data scientist", "data engineer"],
  "desarrollador-de-software": ["software engineer", "software developer", "fullstack", "frontend", "backend", "web developer", "engineer"],
  "ingeniero-informatico": ["software engineer", "systems engineer", "devops", "platform engineer", "cloud engineer"],
  "analista-financiero": ["financial analyst", "finance", "fp&a", "treasury"],
  "contador-auditor": ["accountant", "accounting", "tax", "auditor", "bookkeeper"],
  "ejecutivo-de-ventas": ["account executive", "sales", "business development", "sdr", "bdr"],
  "especialista-en-marketing": ["marketing", "growth", "seo", "content", "social media", "paid media"],
  "disenador-grafico": ["designer", "product designer", "ui/ux", "ux designer", "visual designer"],
  "psicologo": ["recruiter", "talent acquisition", "people operations", "hr"],
  "administrativo": ["operations", "virtual assistant", "executive assistant", "administrative", "customer support"],
  "atencion-al-cliente": ["customer support", "customer success", "support specialist", "client services"],
  "jefe-de-proyectos": ["project manager", "product manager", "scrum master", "program manager"],
}

const EXPERIENCE_TO_YEARS: Record<string, number> = {
  "Sin experiencia": 0,
  "Menos de 1 año": 0.5,
  "1 a 2 años": 1.5,
  "1 a 3 años": 2,
  "3 a 5 años": 4,
  "Más de 5 años": 6,
}

export function effectiveRadarPreferences(
  profile: LocalProfile | null | undefined,
  resumeSkills: string[] = [],
  resumeYears: number | null = null,
  cargos: CargoRefOption[] = [],
): RadarPreferences {
  const base = { ...defaultRadarPreferences(), ...(profile?.radar ?? {}) }
  const mergedRoles = [...base.roles]
  if (mergedRoles.length === 0 && profile?.cargo) {
    const found = cargos.find((c) => c.slug === profile.cargo)
    mergedRoles.push(found?.name ?? profile.cargo)
  }
  if (mergedRoles.length < 6 && profile?.workHistory?.length) {
    for (const item of profile.workHistory) {
      const clean = item.role.trim()
      if (clean && !mergedRoles.some((r) => normalizeText(r) === normalizeText(clean)) && mergedRoles.length < 6) {
        mergedRoles.push(clean)
      }
    }
  }
  const region = base.region || profile?.region || ""
  let locationMode = base.locationMode
  if (!profile?.radar?.locationMode && profile?.modality) {
    const mod = normalizeText(profile.modality)
    if (mod.includes("remoto") || mod.includes("remota")) locationMode = "remoto"
    else if (mod.includes("presencial")) locationMode = "local"
    else locationMode = "ambas"
  }
  const years =
    base.years ??
    resumeYears ??
    (profile?.experience && profile.experience in EXPERIENCE_TO_YEARS ? EXPERIENCE_TO_YEARS[profile.experience] : null)

  const seenSkills = new Set<string>()
  const skills: string[] = []
  for (const s of [...base.skills, ...resumeSkills]) {
    const clean = s.trim()
    const key = normalizeText(clean)
    if (clean && key && !seenSkills.has(key) && skills.length < 30) {
      seenSkills.add(key)
      skills.push(clean)
    }
  }

  return {
    ...base,
    roles: mergedRoles.slice(0, 6),
    region,
    locationMode,
    years,
    skills,
  }
}

export function expandBilingualRoles(roles: string[], cargos: CargoRefOption[]): string[] {
  const expanded = new Set<string>()
  for (const role of roles) {
    const trimmed = role.trim()
    if (!trimmed) continue
    expanded.add(trimmed)
    const norm = normalizeText(trimmed)
    const matchedCargo = cargos.find(
      (c) =>
        c.slug === trimmed ||
        normalizeText(c.name) === norm ||
        (c.synonyms ?? []).some((s) => normalizeText(s) === norm),
    )
    if (matchedCargo) {
      for (const syn of (matchedCargo.synonyms ?? []).slice(0, 3)) expanded.add(syn)
      for (const alias of BILINGUAL_ROLE_ALIASES[matchedCargo.slug] ?? []) expanded.add(alias)
    }
    if (norm.includes("datos") || norm.includes("data")) {
      expanded.add("data analyst")
      expanded.add("analytics")
      expanded.add("data engineer")
    } else if (norm.includes("software") || norm.includes("programador") || norm.includes("desarrollador")) {
      expanded.add("software engineer")
      expanded.add("developer")
    } else if (norm.includes("comercial") || norm.includes("ventas")) {
      expanded.add("sales")
      expanded.add("account executive")
    } else if (norm.includes("contab") || norm.includes("auditor")) {
      expanded.add("accountant")
      expanded.add("finance")
    }
  }
  return [...expanded].slice(0, 14)
}

export function toSearchProfile(radar: RadarPreferences, cargos: CargoRefOption[] = []): SearchProfile {
  return {
    roles: expandBilingualRoles(radar.roles, cargos),
    region: radar.region,
    comuna: radar.comuna,
    locationMode: radar.locationMode,
    schedule: radar.schedule,
    minSalary: radar.minSalary,
    years: radar.years,
    skills: radar.skills,
    alerts: radar.alerts,
  }
}

function resolveCargoForOffer(offer: CatalogOffer, radar: RadarPreferences, cargos: CargoRefOption[]) {
  if (!cargos.length) return null
  if (offer.cargoSlug) {
    const direct = cargos.find((c) => c.slug === offer.cargoSlug)
    if (direct) return direct
  }
  if (offer.ciuoCode) {
    const byCiuo = cargos.find((c) => c.ciuoCode === offer.ciuoCode)
    if (byCiuo) return byCiuo
  }
  for (const role of radar.roles) {
    const norm = normalizeText(role)
    const match = cargos.find(
      (c) =>
        c.slug === role ||
        normalizeText(c.name) === norm ||
        (c.synonyms ?? []).some((s) => normalizeText(s) === norm),
    )
    if (match) return match
  }
  return null
}

function shortGroup(name: string): string {
  const commaIdx = name.indexOf(",")
  return (commaIdx > 0 ? name.slice(0, commaIdx) : name).trim()
}

export function formatOfferSalaryEstimate(comparison: IneSalaryComparison | null): string {
  return comparison ? comparison.estimatedLabel : "Sin estimación disponible"
}

export function compareOfferWithIne(
  offer: CatalogOffer,
  radar: RadarPreferences,
  cargos: CargoRefOption[] = [],
  regions: RegionRefOption[] = [],
): IneSalaryComparison | null {
  const cargo = resolveCargoForOffer(offer, radar, cargos)
  if (!cargo) return null
  const targetRegion = offer.regionSlug || radar.region || ""
  const regionalCells = targetRegion ? cargo.byRegion[targetRegion] : null
  const p50 = regionalCells?.p50 ?? cargo.nationalP50
  if (!p50) return null

  const p25 = regionalCells?.p50 ? regionalCells.p25 : cargo.nationalP25
  const p75 = regionalCells?.p50 ? (regionalCells.p75 ?? null) : (cargo.nationalP75 ?? null)
  const hasRegional = Boolean(regionalCells?.p50 && targetRegion)
  const scopeLabel = hasRegional
    ? (regions.find((r) => r.slug === targetRegion)?.name ?? targetRegion)
    : "Chile"
  const scopeText = hasRegional ? scopeLabel : "nacional"
  const groupShortName = cargo.groupShortName ?? shortGroup(cargo.groupName)
  const year = cargo.esiYear ?? 2025
  const sourceKind = cargo.sourceKind ?? "ine_esi"
  const estimatedLabel =
    sourceKind === "casen"
      ? `Estimado · ocupación CASEN ${year}`
      : `Estimado · grupo INE ${groupShortName} · ESI ${year} · ${scopeText}`

  let deltaPercent: number | null = null
  if (offer.salary && offer.salary.currency === "CLP" && offer.salary.period === "mes") {
    const ref =
      offer.salary.min && offer.salary.max
        ? Math.round((offer.salary.min + offer.salary.max) / 2)
        : (offer.salary.max ?? offer.salary.min ?? null)
    if (ref) {
      deltaPercent = Math.round(((ref - p50) / p50) * 100)
    }
  }

  return {
    cargoName: cargo.name,
    cargoSlug: cargo.slug,
    groupName: cargo.groupName,
    groupShortName,
    scopeLabel,
    estimatedLabel,
    basisLabel: "Líquido estimado",
    year,
    sourceKind,
    p25,
    p50,
    p75,
    deltaPercent,
  }
}

function computeFreshness(datePosted: string, now: Date) {
  const postedMs = Date.parse(`${datePosted}T12:00:00Z`)
  if (Number.isNaN(postedMs)) return { daysOld: 99, freshnessLabel: datePosted, isFresh: false }
  const days = Math.max(0, Math.floor((now.getTime() - postedMs) / 86_400_000))
  if (days === 0) return { daysOld: 0, freshnessLabel: "Hoy", isFresh: true }
  if (days === 1) return { daysOld: 1, freshnessLabel: "Ayer", isFresh: true }
  if (days <= 3) return { daysOld: days, freshnessLabel: `Hace ${days} d`, isFresh: true }
  return { daysOld: days, freshnessLabel: `Hace ${days} d`, isFresh: false }
}

export function snapshotFromOffer(offer: CatalogOffer): OfferSnapshot {
  return {
    id: offer.id,
    title: offer.title,
    company: offer.company,
    cargoSlug: offer.cargoSlug,
    regionSlug: offer.regionSlug,
    modality: offer.modality === "no_informada" ? undefined : offer.modality,
    schedule: offer.schedule,
    seniority: offer.seniority,
    salary: offer.salary,
    skills: offer.skills.slice(0, 20),
    requiredSkills: offer.requiredSkills?.slice(0, 16),
    excerpt: offer.description.slice(0, 900),
    datePosted: offer.datePosted,
    sourceName: offer.source.name,
    url: offer.url,
  }
}

export function computeRadar(params: {
  radar: RadarPreferences
  offers: CatalogOffer[]
  applications: Record<string, ApplicationRecord>
  cargos?: CargoRefOption[]
  regions?: RegionRefOption[]
  now?: Date
}) {
  const { radar, offers, applications, cargos = [], regions = [], now = new Date() } = params
  const excludedCompanies = new Set(radar.excludedCompanies.map(normalizeText).filter(Boolean))
  const excludedKeywords = radar.excludedKeywords.map(normalizeText).filter(Boolean)

  const eligibleOffers = offers.filter((offer) => {
    if (offer.availability === "closed") return false
    if (offer.company && excludedCompanies.has(normalizeText(offer.company))) return false
    if (excludedKeywords.length > 0) {
      const titleNorm = normalizeText(offer.title)
      if (excludedKeywords.some((kw) => kw && titleNorm.includes(kw))) return false
    }
    return true
  })

  const searchProfile = toSearchProfile(radar, cargos)
  const ranked = rankJobs(searchProfile, eligibleOffers)

  const enriched: RadarMatch[] = ranked
    .map((item) => {
      const freshness = computeFreshness(item.offer.datePosted, now)
      return {
        ...item,
        ...freshness,
        ineSalary: compareOfferWithIne(item.offer, radar, cargos, regions),
      }
    })
    .sort(
      (a, b) =>
        Number(b.daysOld <= 7) - Number(a.daysOld <= 7) ||
        Number(b.fitsRole) - Number(a.fitsRole) ||
        Number(b.high) - Number(a.high) ||
        b.presentSkills.length - a.presentSkills.length ||
        b.score + (b.isFresh ? 3 : 0) - (a.score + (a.isFresh ? 3 : 0)) ||
        a.daysOld - b.daysOld,
    )

  const unreviewed = enriched.filter(({ offer }) => !applications[offer.id])
  // Prioriza coincidencia directa o habilidades en común; si aún faltan, completa con las mejor puntuadas del catálogo abierto.
  const strongPicks = unreviewed.filter((m) => m.fitsRole || m.presentSkills.length > 0 || m.score >= 45)
  const dailySelection = (strongPicks.length >= 4 ? strongPicks : unreviewed).slice(0, 6)

  // Habilidades más demandadas entre las mejores coincidencias que aún no figuran en el perfil.
  const missingFreq = new Map<string, { label: string; count: number }>()
  for (const m of enriched.slice(0, 30)) {
    const seenInOffer = new Set<string>()
    for (const rawSkill of [...m.missingRequired, ...m.missing.slice(0, 4)]) {
      const key = normalizeText(rawSkill)
      if (!key || seenInOffer.has(key)) continue
      seenInOffer.add(key)
      const prev = missingFreq.get(key)
      missingFreq.set(key, { label: prev?.label ?? rawSkill, count: (prev?.count ?? 0) + 1 })
    }
  }
  const topMissingSkills = [...missingFreq.values()]
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  const followUpsDue = Object.values(applications)
    .filter((app) => {
      if (app.status !== "postule") return false
      if (app.followUpAt) return Date.parse(app.followUpAt) <= now.getTime()
      if (app.appliedAt) return now.getTime() - Date.parse(app.appliedAt) >= 7 * 86_400_000
      return false
    })
    .sort((a, b) => (a.appliedAt ?? a.updatedAt).localeCompare(b.appliedAt ?? b.updatedAt))

  const gap = courseGap(enriched)

  return {
    allMatches: enriched,
    unreviewed,
    dailySelection,
    highMatchCount: unreviewed.filter((m) => m.high || m.fitsRole).length,
    topMissingSkills,
    followUpsDue,
    skillGap: gap ?? null,
  }
}

export type RadarResult = ReturnType<typeof computeRadar>

type RadarInputs = Omit<Parameters<typeof computeRadar>[0], "now">

const RADAR_CACHE_SIZE = 4
// La antigüedad de las ofertas se cuenta en días: basta con recalcular cada 10 minutos aunque nada cambie.
const RADAR_TIME_BUCKET_MS = 10 * 60_000
const radarCache: { inputs: RadarInputs; radarKey: string; bucket: number; result: RadarResult }[] = []

/**
 * computeRadar memoizado. El shell, el resumen y Empleos piden el mismo radar en cada render: con las mismas
 * ofertas, postulaciones y referencias (misma identidad) y las mismas preferencias, devuelve el resultado ya
 * calculado. Un catálogo o postulaciones nuevos son otros objetos y vuelven a calcular.
 */
export function computeRadarCached(params: RadarInputs): RadarResult {
  const radarKey = JSON.stringify(params.radar)
  const bucket = Math.floor(Date.now() / RADAR_TIME_BUCKET_MS)
  const hit = radarCache.find(
    (entry) =>
      entry.bucket === bucket &&
      entry.radarKey === radarKey &&
      entry.inputs.offers === params.offers &&
      entry.inputs.applications === params.applications &&
      entry.inputs.cargos === params.cargos &&
      entry.inputs.regions === params.regions,
  )
  if (hit) return hit.result
  const result = computeRadar(params)
  radarCache.unshift({ inputs: params, radarKey, bucket, result })
  radarCache.length = Math.min(radarCache.length, RADAR_CACHE_SIZE)
  return result
}

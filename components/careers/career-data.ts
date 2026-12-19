import "server-only"
import type { FaqItem } from "@/types"
import jobsSnapshotJson from "@/data/generated/jobs-snapshot.json"
import {
  type CareerRanking,
  type CareerSiesSummary,
  type SnapshotOfferRow,
  filterActiveChileSnapshotOffers,
  isCareerIndexable,
} from "@/lib/data/carreras-sies"
import {
  cargos,
  getCargo,
  getSource,
  groupName,
  isIndexable,
  isPublishable,
  regions,
  siesDataset,
  type SourceNote,
} from "@/lib/data/official"
import type { Cargo, Career } from "@/lib/data/schema"
import { employedFor, lowerFirst } from "@/lib/data/views"
import { formatCLPShort, formatRate } from "@/lib/format"
import { cargoForTitle } from "@/lib/jobs/catalog-normalize"
import { isFacetIndexableSync } from "@/lib/seo/indexing"
import { cargoIndexable, regionHubIndexable } from "@/lib/seo/publicacion"

// Lecturas y textos compartidos entre el hub de carreras y la ficha de cada carrera.

export const GROUP_CODES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]

export const SIES_AREA_FILTERS = [
  { id: "todas", label: "Todas las áreas" },
  { id: "administracion-y-comercio", label: "Administración y Comercio" },
  { id: "tecnologia", label: "Tecnología" },
  { id: "salud", label: "Salud" },
  { id: "ciencias-sociales", label: "Ciencias Sociales" },
  { id: "derecho", label: "Derecho" },
  { id: "arte-y-arquitectura", label: "Arte y Arquitectura" },
] as const

export type CareerAreaId = Exclude<(typeof SIES_AREA_FILTERS)[number]["id"], "todas">

export function siesAreaToId(siesArea: string | null | undefined): CareerAreaId {
  const norm = (siesArea ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
  if (norm.includes("salud")) return "salud"
  if (norm.includes("tecnologia")) return "tecnologia"
  if (norm.includes("derecho")) return "derecho"
  if (norm.includes("arte")) return "arte-y-arquitectura"
  if (norm.includes("social")) return "ciencias-sociales"
  return "administracion-y-comercio"
}

export function careerCargos(career: Career): Cargo[] {
  return career.cargoSlugs.flatMap((s) => {
    const c = getCargo(s)
    return c ? [c] : []
  })
}

export interface CareerGroup {
  code: string
  name: string
  cargos: Cargo[]
}

/** Grupos CIUO de los cargos de una carrera, sin repetir, en el orden en que aparecen. */
export function careerGroups(cargoItems: Cargo[]): CareerGroup[] {
  const map = new Map<string, CareerGroup>()
  for (const c of cargoItems) {
    const code = c.dataGroup.code
    const g = map.get(code) ?? { code, name: groupName(code), cargos: [] }
    g.cargos.push(c)
    map.set(code, g)
  }
  return [...map.values()]
}

const MAX_TITLE = 49 // 49 + " · MiApoyo" (11) = 60 caracteres máximo

/** Primer title único que cabe en 49 caracteres (60 con « · MiApoyo»), orientado a búsqueda real. */
export function careerTitle(career: Career): string {
  const options = [
    `${career.name}: sueldo y empleabilidad`,
    `${career.name}: campo laboral y sueldo`,
    `${career.name}: empleabilidad y cargos`,
    `${career.name}: campo laboral`,
    `Estudiar ${career.name} en Chile`,
    `${career.name} en Chile`,
    career.name,
  ]
  const found = options.find((o) => o.length <= MAX_TITLE)
  if (found) return found
  const slice = career.name.slice(0, MAX_TITLE - 1)
  const lastSpace = slice.lastIndexOf(" ")
  const trimmed = lastSpace > 18 ? slice.slice(0, lastSpace) : slice
  return trimmed.replace(/[ ,.:]+$/, "")
}

export function careerDescription(
  cargoItems: Cargo[],
  career?: Pick<Career, "name">,
  summary?: CareerSiesSummary | null,
): string {
  const prefix = career ? `${career.name}: ` : ""
  if (career && summary?.employability1yPct != null && summary?.income4yClp != null) {
    const candidates = [
      `${career.name} en Chile: ${formatRate(summary.employability1yPct)} empleabilidad al 1.er año y ${formatCLPShort(summary.income4yClp)} ingreso al 4.º año (SIES). Cargos y arancel.`,
      `${career.name}: ${formatRate(summary.employability1yPct)} empleabilidad e ingreso ${formatCLPShort(summary.income4yClp)} al 4.º año (SIES). Salidas y arancel.`,
      `${career.name}: ${formatRate(summary.employability1yPct)} empleabilidad y ${formatCLPShort(summary.income4yClp)} al 4.º año (SIES).`,
    ]
    const fit = candidates.find((c) => c.length <= 155)
    if (fit) return fit
  }

  for (const count of [3, 2, 1]) {
    const names = cargoItems.slice(0, count).map((c) => lowerFirst(c.name))
    const work = names.length ? `${prefix}salidas laborales en ${names.join(", ")}.` : `${prefix}datos oficiales SIES en Chile.`
    for (const tail of [" Cifras SIES 2026-2027, aranceles y ocupación INE.", " Empleabilidad, ingresos y cómo postular.", ""]) {
      const text = `${work}${tail}`.trim()
      if (text.length <= 155) return text
    }
  }
  return `${prefix}salidas laborales, aranceles y cifras oficiales en Chile.`.slice(0, 155)
}

export function careerFaq(
  career: Career,
  cargoItems: Cargo[],
  summary?: CareerSiesSummary | null,
  activeJobsCount?: number,
): FaqItem[] {
  if (cargoItems.length === 0 && !summary) return []
  const groups = careerGroups(cargoItems)
  const names = cargoItems.map((c) => c.name)
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}` : (names[0] ?? "cargos afines")
  const groupNames = groups.map((g) => `${g.name} (CIUO ${g.code})`).join(", ")
  const items: FaqItem[] = []

  if (cargoItems.length > 0) {
    items.push({
      question: `¿En qué trabaja un titulado de ${career.name}?`,
      answer: `En Chile, quienes estudian ${career.name} suelen desempeñarse en cargos como ${list}${activeJobsCount && activeJobsCount > 0 ? `, con ${activeJobsCount} avisos laborales activos en el catálogo reciente de MiApoyo` : ""}. La correspondencia entre carrera y cargos es propia de MiApoyo y se explica en la metodología.`,
    })
  }

  if (summary && (summary.employability1yPct != null || summary.income4yClp != null || summary.tuitionMedian2026Clp != null)) {
    const parts: string[] = []
    if (summary.employability1yPct != null) {
      parts.push(`una empleabilidad al 1.er año de ${formatRate(summary.employability1yPct)}`)
    }
    if (summary.income4yClp != null) {
      parts.push(`un ingreso bruto mensual promedio al 4.º año de ${formatCLPShort(summary.income4yClp)} (pesos de ${siesDataset.pricesMonthLabel})`)
    }
    if (summary.tuitionMedian2026Clp != null) {
      parts.push(`un arancel anual mediano de ${formatCLPShort(summary.tuitionMedian2026Clp)} (edición 2025-2026)`)
    }
    items.push({
      question: `¿Cuál es la empleabilidad e ingreso de ${career.name} según el SIES?`,
      answer: `Según los buscadores oficiales SIES edición ${siesDataset.edition} (mifuturo.cl, Mineduc), ${career.name} registra ${parts.join(", ")}.`,
    })
  }

  if (groups.length > 0) {
    items.push({
      question: `¿Cómo se relaciona ${career.name} con los datos del INE?`,
      answer: `El INE publica ocupación y sueldos líquidos por gran grupo ocupacional (${groupNames}), no por título universitario o técnico. En esta ficha cruzamos ambos mundos: indicadores SIES de la carrera y datos ENE/ESI de los grupos ocupacionales donde ejercen sus titulados.`,
    })
  }

  return items
}

export function siesSourceNote(): SourceNote {
  const s = getSource("mifuturo-sies")
  return {
    sourceName: `${s.publisher.replace(/ \(.+\)$/, "")}, ${s.name}`,
    sourceUrl: s.url,
    series: `Edición ${siesDataset.edition} (aranceles ${siesDataset.tuitionEdition}), pesos de ${siesDataset.pricesMonthLabel}`,
    period: siesDataset.edition,
    downloadedAt: siesDataset.downloadedAt,
    method: "Indicadores agregados por carrera genérica e institución de educación superior",
    methodAnchor: "carreras",
  }
}

export function isCargoUrlIndexable(slug: string): boolean {
  return cargoIndexable(slug) && isIndexable(`/sueldos/${slug}`)
}

export function cargoPrimarySueldoHref(cargo: Pick<Cargo, "slug" | "dataGroup">): {
  href: string
  isCargoPage: boolean
} {
  if (isCargoUrlIndexable(cargo.slug)) {
    return { href: `/sueldos/${cargo.slug}`, isCargoPage: true }
  }
  return { href: `/sueldos/grupo/${cargo.dataGroup.code}`, isCargoPage: false }
}

interface SnapshotFacetMaps {
  cargoCounts: Map<string, number>
  cargoTopShare: Map<string, number>
  regionCounts: Map<string, number>
  regionTopShare: Map<string, number>
}

let cachedFacetMaps: SnapshotFacetMaps | null = null

function getSnapshotFacetMaps(): SnapshotFacetMaps {
  if (cachedFacetMaps) return cachedFacetMaps
  const rawOffers = Array.isArray(jobsSnapshotJson)
    ? jobsSnapshotJson
    : jobsSnapshotJson && typeof jobsSnapshotJson === "object" && Array.isArray((jobsSnapshotJson as { offers?: unknown }).offers)
      ? (jobsSnapshotJson as { offers: unknown[] }).offers
      : []

  const activeChileOffers: SnapshotOfferRow[] = filterActiveChileSnapshotOffers(jobsSnapshotJson)
  const tax = cargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    synonyms: c.synonyms,
    ciuoCode: c.ciuo.code,
  }))
  const validCargoSlugs = new Set(cargos.map((c) => c.slug))

  const offerById = new Map<string, { regionSlug?: string; employerKey: string }>()
  for (const item of rawOffers) {
    if (!item || typeof item !== "object") continue
    const rec = item as Record<string, unknown>
    if (typeof rec.id !== "string") continue
    const companySlug = typeof rec.companySlug === "string" ? rec.companySlug.trim().toLowerCase() : ""
    const company = typeof rec.company === "string" ? rec.company.trim().toLowerCase() : ""
    offerById.set(rec.id, {
      regionSlug: typeof rec.regionSlug === "string" ? rec.regionSlug : undefined,
      employerKey: companySlug || company,
    })
  }

  const cargoCounts = new Map<string, number>()
  const cargoEmployers = new Map<string, Map<string, number>>()
  const regionCounts = new Map<string, number>()
  const regionEmployers = new Map<string, Map<string, number>>()

  for (const offer of activeChileOffers) {
    const extra = offerById.get(offer.id)
    const employerKey = extra?.employerKey ?? ""
    const matchedSlug =
      offer.cargoSlug && validCargoSlugs.has(offer.cargoSlug)
        ? offer.cargoSlug
        : cargoForTitle(offer.title, tax)?.slug
    if (matchedSlug) {
      cargoCounts.set(matchedSlug, (cargoCounts.get(matchedSlug) ?? 0) + 1)
      if (employerKey) {
        const empMap = cargoEmployers.get(matchedSlug) ?? new Map<string, number>()
        empMap.set(employerKey, (empMap.get(employerKey) ?? 0) + 1)
        cargoEmployers.set(matchedSlug, empMap)
      }
    }
    const rSlug = extra?.regionSlug
    if (rSlug) {
      regionCounts.set(rSlug, (regionCounts.get(rSlug) ?? 0) + 1)
      if (employerKey) {
        const empMap = regionEmployers.get(rSlug) ?? new Map<string, number>()
        empMap.set(employerKey, (empMap.get(employerKey) ?? 0) + 1)
        regionEmployers.set(rSlug, empMap)
      }
    }
  }

  const computeShares = (counts: Map<string, number>, empMaps: Map<string, Map<string, number>>) => {
    const shares = new Map<string, number>()
    for (const [key, total] of counts) {
      if (total <= 0) continue
      let maxEmp = 0
      const empMap = empMaps.get(key)
      if (empMap) {
        for (const c of empMap.values()) if (c > maxEmp) maxEmp = c
      }
      shares.set(key, maxEmp / total)
    }
    return shares
  }

  cachedFacetMaps = {
    cargoCounts,
    cargoTopShare: computeShares(cargoCounts, cargoEmployers),
    regionCounts,
    regionTopShare: computeShares(regionCounts, regionEmployers),
  }
  return cachedFacetMaps
}

export function isEmpleosCargoFacetIndexable(cargoSlug: string): { indexable: boolean; count: number } {
  const maps = getSnapshotFacetMaps()
  const count = maps.cargoCounts.get(cargoSlug) ?? 0
  const topEmployerShare = maps.cargoTopShare.get(cargoSlug)
  return {
    indexable: count > 0 && isFacetIndexableSync("cargo", count, { topEmployerShare }),
    count,
  }
}

export function isEmpleosRegionFacetIndexable(regionSlug: string): { indexable: boolean; count: number } {
  const maps = getSnapshotFacetMaps()
  const count = maps.regionCounts.get(regionSlug) ?? 0
  const topEmployerShare = maps.regionTopShare.get(regionSlug)
  return {
    indexable: count > 0 && isFacetIndexableSync("region", count, { topEmployerShare }),
    count,
  }
}

export interface CareerTopDemandRegion {
  regionSlug: string
  regionName: string
  employed: number
  href: string | null
  hrefLabel: string | null
}

/** Región (fuera de nacional) con mayor cantidad fiable de ocupados ENE en los grupos CIUO de la carrera. */
export function careerTopDemandRegion(groups: CareerGroup[]): CareerTopDemandRegion | null {
  if (groups.length === 0) return null
  let best: { slug: string; name: string; employed: number } | null = null

  for (const reg of regions) {
    let total = 0
    let hasPublishable = false
    for (const g of groups) {
      const emp = employedFor(g.code, reg.slug)
      if (emp && isPublishable(emp.employed.quality)) {
        total += emp.employed.value
        hasPublishable = true
      }
    }
    if (!hasPublishable || total <= 0) continue
    if (!best || total > best.employed) {
      best = { slug: reg.slug, name: reg.name, employed: total }
    }
  }

  if (!best) return null

  // Solo enlaza a la página regional si es indexable (sueldos/region o empleos/region).
  if (regionHubIndexable(best.slug)) {
    return {
      regionSlug: best.slug,
      regionName: best.name,
      employed: best.employed,
      href: `/sueldos/region/${best.slug}`,
      hrefLabel: `Ver sueldos en ${best.name}`,
    }
  }
  const empFacet = isEmpleosRegionFacetIndexable(best.slug)
  if (empFacet.indexable) {
    return {
      regionSlug: best.slug,
      regionName: best.name,
      employed: best.employed,
      href: `/empleos/region/${best.slug}`,
      hrefLabel: `Ver empleos en ${best.name}`,
    }
  }

  return {
    regionSlug: best.slug,
    regionName: best.name,
    employed: best.employed,
    href: null,
    hrefLabel: null,
  }
}

export function careerPrimaryJobsLink(
  career: Career,
  cargoItems: Cargo[],
): { href: string; label: string; isFacetIndexable: boolean } {
  let bestFacet: { slug: string; name: string; count: number } | null = null
  for (const c of cargoItems) {
    const res = isEmpleosCargoFacetIndexable(c.slug)
    if (res.indexable && (!bestFacet || res.count > bestFacet.count)) {
      bestFacet = { slug: c.slug, name: c.name, count: res.count }
    }
  }
  if (bestFacet) {
    return {
      href: `/empleos/${bestFacet.slug}`,
      label: `Ver avisos de ${lowerFirst(bestFacet.name)} (${bestFacet.count})`,
      isFacetIndexable: true,
    }
  }
  const queryTerm = cargoItems[0]?.name ?? career.name
  return {
    href: `/empleos?q=${encodeURIComponent(queryTerm)}`,
    label: `Buscar avisos para ${career.name} en MiApoyo`,
    isFacetIndexable: false,
  }
}

export function careerRankingsFor(slug: string, rankings: CareerRanking[]) {
  return rankings
    .filter((r) => r.indexable)
    .flatMap((r) => {
      const item = r.items.find((it) => it.slug === slug)
      return item ? [{ ranking: r, item }] : []
    })
}

export function relatedIndexableCareers(
  career: Career,
  allCareers: Career[],
  limit = 4,
  isIndexableSlug: (slug: string) => boolean = (slug) => isCareerIndexable(slug),
): Career[] {
  const ownCargos = new Set(career.cargoSlugs)
  return allCareers
    .filter((c) => c.slug !== career.slug && isIndexableSlug(c.slug))
    .map((c) => {
      const sharedCargos = c.cargoSlugs.filter((s) => ownCargos.has(s)).length
      const sameArea = career.siesArea && c.siesArea === career.siesArea ? 1 : 0
      return { career: c, score: sharedCargos * 3 + sameArea }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.career.name.localeCompare(b.career.name, "es"))
    .slice(0, limit)
    .map((x) => x.career)
}

/**
 * Progresiones de cargo reales (de entrada a senior) dentro de una carrera.
 * Edición propia: solo muestra la ruta ocupacional sin montos inventados.
 */
const CAREER_PATHS: Record<string, { from: string; to: string }> = {
  "contador-auditor": { from: "asistente-contable", to: "analista-contable" },
  "ingenieria-comercial": { from: "ejecutivo-comercial", to: "jefe-de-ventas" },
  derecho: { from: "procurador-juridico", to: "abogado" },
  "ingenieria-en-computacion-e-informatica": { from: "soporte-informatico", to: "desarrollador-de-software" },
  enfermeria: { from: "enfermero", to: "jefe-de-servicio-clinico" },
  medicina: { from: "medico", to: "jefe-de-servicio-clinico" },
  "tecnico-en-enfermeria": { from: "asistente-de-cuidado-clinico", to: "tecnico-en-enfermeria" },
  "ingenieria-civil-industrial": { from: "supervisor-de-operaciones", to: "analista-de-control-de-gestion" },
}

export interface CareerPath {
  from: { cargo: Cargo }
  to: { cargo: Cargo }
}

export function careerPath(career: Career): CareerPath | null {
  const def = CAREER_PATHS[career.slug]
  if (!def || !career.cargoSlugs.includes(def.from) || !career.cargoSlugs.includes(def.to)) return null
  const from = getCargo(def.from)
  const to = getCargo(def.to)
  if (!from || !to) return null
  return { from: { cargo: from }, to: { cargo: to } }
}

/** Consejos de postulación por gran grupo. Texto propio, sin cifras. */
const GROUP_TIPS: Record<string, string> = {
  "1": "En cargos de jefatura cuentan los resultados de gestión. Escribe el tamaño del equipo, el presupuesto o la meta que manejaste, no la lista de funciones.",
  "2": "En cargos profesionales, abre el currículum con tu especialidad y las herramientas o normas que dominas, y suma un proyecto con su resultado.",
  "3": "En cargos técnicos y de nivel medio pesan las certificaciones y el sistema que manejas. Nombra el software o el procedimiento exacto.",
  "4": "En cargos de apoyo administrativo, la precisión se nota en el currículum: sin errores, con las herramientas de oficina que usas y los volúmenes que procesabas.",
  "5": "En servicios y ventas, pon la experiencia atendiendo público, los turnos que puedes cubrir y cualquier meta de venta que hayas cumplido.",
  "7": "En oficios técnicos, mantenimiento y electricidad, destaca certificaciones SEC o de seguridad, equipos intervenidos y años de experiencia en terreno.",
  "8": "En operación de máquinas y conducción, ordena licencias, cursos y años de experiencia por tipo de equipo.",
  "9": "En ocupaciones elementales, la disponibilidad horaria, la puntualidad y las referencias laborales ayudan más que un currículum largo.",
}

export function careerTips(groups: CareerGroup[]) {
  return groups.flatMap((g) => (GROUP_TIPS[g.code] ? [{ code: g.code, name: g.name, text: GROUP_TIPS[g.code] }] : []))
}

export interface GroupRow {
  code: string
  name: string
  employed: number | null
  cargos: { slug: string; name: string }[]
}

export interface RegionRanking {
  slug: string
  name: string
  byEmployed: GroupRow[]
}

const TOP = 5

export function regionRankings(): RegionRanking[] {
  const list = [{ slug: "nacional", name: "Chile" }, ...regions.map((r) => ({ slug: r.slug, name: r.name }))]
  return list.map(({ slug, name }) => {
    const rows: GroupRow[] = GROUP_CODES.map((code) => {
      const e = employedFor(code, slug)
      return {
        code,
        name: groupName(code),
        employed: e && isPublishable(e.employed.quality) ? e.employed.value : null,
        cargos: cargos
          .filter((c) => c.dataGroup.code === code)
          .slice(0, 3)
          .map((c) => ({ slug: c.slug, name: c.name })),
      }
    })
    return {
      slug,
      name,
      byEmployed: rows
        .filter((r) => r.employed !== null)
        .sort((a, b) => b.employed! - a.employed!)
        .slice(0, TOP),
    }
  })
}

/** Carreras agrupadas por el gran grupo de sus cargos. */
export function careersByGroup(careers: Career[]) {
  return GROUP_CODES.flatMap((code) => {
    const items = careers.flatMap((career) => {
      const cs = careerCargos(career).filter((c) => c.dataGroup.code === code)
      return cs.length ? [{ career, cargos: cs }] : []
    })
    return items.length ? [{ code, name: groupName(code), items }] : []
  })
}

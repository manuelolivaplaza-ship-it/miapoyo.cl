import "server-only"
import type { Metadata } from "next"
import indexacion from "@/data/config/indexacion.json"
import {
  careers,
  cargos,
  getSalary,
  isIndexable,
  isPublishable,
  majorGroups,
  regions,
} from "@/lib/data/official"
import type { Cargo, SalaryEstimate, SalaryLevel } from "@/lib/data/schema"
import { employedFor, regionList, salaryCells } from "@/lib/data/views"

// Reglas de publicación de las fichas de sueldo. Todo se calcula desde los datos:
// cuando llegue dato propio por cargo (CIUO a 4 dígitos o SABE), las fichas pasan a indexables solas.

export const GROUP_CODES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]

export const GROUP_SHORT_NAMES: Record<string, string> = {
  "1": "Directores y gerentes",
  "2": "Profesionales y especialistas",
  "3": "Técnicos y profesionales de apoyo",
  "4": "Administrativos y oficina",
  "5": "Servicios, comercio y ventas",
  "6": "Agricultura, silvicultura y pesca",
  "7": "Oficios, mecánica y construcción",
  "8": "Operadores y conductores",
  "9": "Ocupaciones elementales",
}

export function shortGroupName(code: string): string {
  return GROUP_SHORT_NAMES[code] ?? `Ocupaciones grupo ${code}`
}

const config = indexacion as { forceIndexCargos: string[]; minCargosRegionHub: number; minRegionalBlocks: number }

type StatKey = "p10" | "p25" | "p50" | "p75" | "p90" | "media"

/** Valor de un estadístico solo si cumple el estándar del INE; si no, null. */
export function statValue(estimate: SalaryEstimate, key: StatKey): number | null {
  const s = estimate.stats[key]
  return isPublishable(s.quality) ? s.value : null
}

/** Año de referencia del dato (la ESI 2025 se pregunta en el último trimestre de 2025). */
export function dataYear(estimate: SalaryEstimate): string {
  return estimate.provenance.referencePeriod.slice(0, 4)
}

/** El cargo tiene sueldo propio: fuente de nivel ocupación (≥ 4 dígitos) o del propio cargo. */
export function hasOwnData(cargo: Cargo): boolean {
  const own = cargo.ciuo.level === 4 ? getSalary(cargo.ciuo.code) : undefined
  return Boolean(own && statValue(own, "p50") !== null)
}

/** Cargos que muestran el mismo dato de grupo que este. */
export const cargosSharingData = (cargo: Cargo) =>
  cargos.filter((c) => c.dataGroup.code === cargo.dataGroup.code && c.slug !== cargo.slug)

/** Nivel de granularidad disponible para el cargo ("ocupacion-ciuo4" si tiene dato propio fiable, si no "grupo-ciuo1"). */
export function cargoDataLevel(cargo: Cargo): SalaryLevel {
  const own = cargo.ciuo.level === 4 ? getSalary(cargo.ciuo.code) : undefined
  if (own && statValue(own, "p50") !== null) return own.provenance.nivel
  return "grupo-ciuo1"
}

/** Ficha nacional indexable: solo con dato propio de ocupación/cargo o excepción explícita en forceIndexCargos. */
export function cargoIndexable(slug: string): boolean {
  const cargo = cargos.find((c) => c.slug === slug)
  if (!cargo || !isIndexable(`/sueldos/${slug}`)) return false
  return hasOwnData(cargo) || config.forceIndexCargos.includes(slug)
}

/** Subficha cargo × región indexable: solo cuando tiene dato propio de cargo o excepción explícita. */
export function cargoRegionalIndexable(slug: string): boolean {
  const cargo = cargos.find((c) => c.slug === slug)
  if (!cargo || !isIndexable(`/sueldos/${slug}`)) return false
  return hasOwnData(cargo) || config.forceIndexCargos.includes(slug)
}

// ---------- Fichas regionales ----------

export interface RegionalBlocks {
  /** Mediana regional frente a la nacional. */
  vsNational: { national: number; diff: number; pct: number } | null
  /** Puesto de la región entre las regiones con dato del grupo (1 = mejor pagada). */
  rank: { position: number; total: number } | null
  /** Ocupados del grupo en la región (ENE), solo si es fiable. */
  employed: NonNullable<ReturnType<typeof employedFor>> | null
  /** Grupos mejor pagados de la región. */
  topGroups: { code: string; name: string; p50: number }[]
  count: number
}

export function regionalBlocks(groupCode: string, regionSlug: string): RegionalBlocks {
  const own = salaryCells(groupCode, regionSlug)?.p50 ?? null
  const national = salaryCells(groupCode)?.p50 ?? null
  const vsNational =
    own !== null && national !== null ? { national, diff: own - national, pct: ((own - national) / national) * 100 } : null

  const medians = regionList.flatMap((r) => {
    const p50 = salaryCells(groupCode, r.slug)?.p50
    return p50 != null ? [{ slug: r.slug, p50 }] : []
  })
  const sorted = [...medians].sort((a, b) => b.p50 - a.p50)
  const idx = sorted.findIndex((m) => m.slug === regionSlug)
  const rank = own !== null && idx >= 0 && sorted.length >= 3 ? { position: idx + 1, total: sorted.length } : null

  const e = employedFor(groupCode, regionSlug)
  const employed = e && isPublishable(e.employed.quality) ? e : null

  const topGroups = GROUP_CODES.flatMap((code) => {
    const p50 = salaryCells(code, regionSlug)?.p50
    return p50 != null ? [{ code, name: majorGroups[code] ?? code, p50 }] : []
  })
    .sort((a, b) => b.p50 - a.p50)
    .slice(0, 5)

  const count = [vsNational, rank, employed, topGroups.length >= 3 ? topGroups : null].filter(Boolean).length
  return { vsNational, rank, employed, topGroups, count }
}

let pairCache: Map<string, Set<string>> | null = null

/** Para cada cargo, las regiones con ficha regional válida (mediana publicable y ≥ minRegionalBlocks bloques propios). */
function pairs(): Map<string, Set<string>> {
  if (pairCache) return pairCache
  const map = new Map<string, Set<string>>()
  for (const c of cargos) {
    const valid = new Set<string>()
    for (const r of regions) {
      if (salaryCells(c.dataGroup.code, r.slug)?.p50 == null) continue
      if (regionalBlocks(c.dataGroup.code, r.slug).count >= config.minRegionalBlocks) valid.add(r.slug)
    }
    map.set(c.slug, valid)
  }
  pairCache = map
  return map
}

export const isRegionalPair = (cargo: string, region: string) => pairs().get(cargo)?.has(region) ?? false

export function regionalPairs(): { cargo: string; region: string }[] {
  return [...pairs()].flatMap(([cargo, set]) => regions.filter((r) => set.has(r.slug)).map((r) => ({ cargo, region: r.slug })))
}

/** Regiones (de norte a sur) con ficha regional para el cargo. */
export const regionsWithFicha = (cargo: string) => regions.filter((r) => isRegionalPair(cargo, r.slug))

/** Región anterior y siguiente (norte a sur) que cumplan el criterio. */
export function adjacentRegions(slug: string, ok: (regionSlug: string) => boolean) {
  const i = regionList.findIndex((r) => r.slug === slug)
  const prev = [...regionList.slice(0, Math.max(i, 0))].reverse().find((r) => ok(r.slug)) ?? null
  const next = regionList.slice(i + 1).find((r) => ok(r.slug)) ?? null
  return { prev, next }
}

// ---------- Hubs regionales ----------

/** Cargos con ficha regional en la región. */
export const regionHubCargos = (region: string) => cargos.filter((c) => isRegionalPair(c.slug, region))

export const regionHubIndexable = (region: string) => regionHubCargos(region).length >= config.minCargosRegionHub

export const minCargosRegionHub = config.minCargosRegionHub

// ---------- Metadata ----------

/**
 * Las fichas usan la imagen del archivo opengraph-image (generada al construir).
 * Se quita la imagen dinámica genérica de buildMetadata para que no la pise.
 */
export function withoutDefaultImages(meta: Metadata): Metadata {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { images: _og, ...openGraph } = (meta.openGraph ?? {}) as NonNullable<Metadata["openGraph"]> & { images?: unknown }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { images: _tw, ...twitter } = (meta.twitter ?? {}) as NonNullable<Metadata["twitter"]> & { images?: unknown }
  return { ...meta, openGraph: openGraph as Metadata["openGraph"], twitter: twitter as Metadata["twitter"] }
}

const MAX_TITLE = 50

/** Primer título de la lista que cabe en 50 caracteres (60 con el sufijo); si ninguno cabe, recorta por palabra completa sin «…». */
export function fitTitle(options: string[]): string {
  const ok = options.find((t) => t.length <= MAX_TITLE)
  if (ok) return ok
  const last = options[options.length - 1]
  if (last.length <= MAX_TITLE) return last
  const slice = last.slice(0, MAX_TITLE)
  const lastSpace = slice.lastIndexOf(" ")
  const trimmed = lastSpace > 18 ? slice.slice(0, lastSpace) : slice
  return trimmed.replace(/[ ,.:]+$/, "")
}

// ---------- Cargos relacionados ----------

/**
 * De 4 a 6 cargos relacionados, por ruta real y no al azar: primero los que comparten carrera,
 * luego los de la misma familia CIUO (2 dígitos), luego los del mismo grupo. Con menos candidatos, devuelve los que hay.
 */
type Reason = "carrera" | "familia" | "grupo"

export function relatedCargos(cargo: Cargo): { cargo: Cargo; reason: Reason }[] {
  const careerMates = new Set(
    careers.filter((c) => c.cargoSlugs.includes(cargo.slug)).flatMap((c) => c.cargoSlugs),
  )
  const scored = cargos
    .filter((c) => c.slug !== cargo.slug)
    .flatMap((c): { cargo: Cargo; reason: Reason; score: number }[] => {
      if (careerMates.has(c.slug)) return [{ cargo: c, reason: "carrera", score: 3 }]
      if (c.ciuo.code.slice(0, 2) === cargo.ciuo.code.slice(0, 2)) return [{ cargo: c, reason: "familia", score: 2 }]
      if (c.dataGroup.code === cargo.dataGroup.code) return [{ cargo: c, reason: "grupo", score: 1 }]
      return []
    })
    .sort((a, b) => b.score - a.score || a.cargo.ciuo.code.localeCompare(b.cargo.ciuo.code) || a.cargo.slug.localeCompare(b.cargo.slug))
  return scored.slice(0, 6).map(({ cargo, reason }) => ({ cargo, reason }))
}

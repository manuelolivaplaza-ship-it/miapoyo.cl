import { cacheLife } from "next/cache"
import {
  CAREER_RANKING_SLUGS,
  type CareerRanking,
  type CareerRankingSlug,
  computeCareerRankings,
  isCareerIndexable,
  isRankingIndexable,
} from "@/lib/data/carreras-sies"
import { careers, getPublication, indexingConfig, lastUpdated, siesDataset } from "@/lib/data/official"
import type { SiesInstitutionType } from "@/lib/data/schema"

export type RankingBarKind = "income" | "employability" | "jobs"

export interface RankingEditorialMeta {
  badge: string
  shortLabel: string
  h1: string
  seoTitle: string
  lead: string
  criterion: string
  definitionNote: string
  barKind: RankingBarKind
  isMiApoyoSnapshotOnly?: boolean
  buildDescription: (count: number, minEmp: number, snapshotDate: string) => string
}

export function isRankingSlug(slug: string): slug is CareerRankingSlug {
  return (CAREER_RANKING_SLUGS as readonly string[]).includes(slug)
}

export const RANKING_META: Record<CareerRankingSlug, RankingEditorialMeta> = {
  "mejor-pagadas": {
    badge: "Ranking SIES 2026-2027 · Ingresos",
    shortLabel: "Mejor pagadas",
    h1: "Carreras mejor pagadas en Chile",
    seoTitle: "Carreras mejor pagadas en Chile (SIES 2026-2027)",
    lead: "Clasificación de carreras con mayor ingreso bruto mensual promedio al 4.º año tras la titulación, según cifras oficiales SIES (mifuturo.cl).",
    criterion:
      "Ordenado de mayor a menor por ingreso bruto mensual promedio al 4.º año tras la titulación según SIES (edición 2026-2027, pesos de septiembre de 2026). Para cada carrera se calcula el promedio ponderado por titulados 2025 (o matrícula total 2026 cuando falta) entre los tipos de institución reportados. En caso de empate se ordena por empleabilidad al 1.er año y orden alfabético.",
    definitionNote:
      "Incluye las carreras del catálogo de MiApoyo con dato oficial de ingreso al 4.º año en SIES. Los montos representan ingreso bruto mensual reportado en cruces administrativos SIES, no sueldo líquido.",
    barKind: "income",
    buildDescription: (count) =>
      `Ranking SIES 2026-2027 de ${count} carreras en Chile ordenadas por ingreso bruto promedio al 4.º año, en pesos de septiembre de 2026.`,
  },
  "mayor-empleabilidad": {
    badge: "Ranking SIES 2026-2027 · Empleabilidad",
    shortLabel: "Mayor empleabilidad",
    h1: "Carreras con mayor empleabilidad en Chile",
    seoTitle: "Carreras con mayor empleabilidad en Chile (SIES)",
    lead: "Clasificación de carreras según la proporción de titulados con empleo formal al primer año tras el egreso, según registros SIES (mifuturo.cl).",
    criterion:
      "Ordenado de mayor a menor por tasa de empleabilidad al 1.er año tras la titulación según SIES (edición 2026-2027), ponderada por titulados 2025 (o matrícula total 2026) entre los tipos de institución disponibles. Desempate por ingreso bruto al 4.º año y orden alfabético.",
    definitionNote:
      "La empleabilidad al 1.er año refleja la proporción de titulados con trabajo formal durante el primer año posterior al egreso. Algunas carreras con inserción más lenta al 1.er año muestran mejoras relevantes al 2.º año, dato visible en cada ficha.",
    barKind: "employability",
    buildDescription: (count) =>
      `Ranking SIES 2026-2027 de ${count} carreras en Chile ordenadas por tasa de empleabilidad formal al 1.er año tras la titulación.`,
  },
  "tecnicas-mejor-pagadas": {
    badge: "Ranking SIES 2026-2027 · IP y CFT",
    shortLabel: "Técnicas e IP mejor pagadas",
    h1: "Carreras técnicas y de IP mejor pagadas en Chile",
    seoTitle: "Carreras técnicas e IP mejor pagadas en Chile",
    lead: "Clasificación exclusiva para formación en Institutos Profesionales (IP) y Centros de Formación Técnica (CFT), ordenada por ingreso bruto al 4.º año.",
    criterion:
      "Ordenado de mayor a menor por ingreso bruto mensual promedio al 4.º año (pesos de septiembre de 2026) calculado exclusivamente sobre filas de Institutos Profesionales (IP) y Centros de Formación Técnica (CFT) en SIES (edición 2026-2027). Desempate por empleabilidad al 1.er año IP/CFT y orden alfabético.",
    definitionNote:
      "Definición explícita: en este ranking «carreras técnicas» corresponde únicamente a registros de Institutos Profesionales (IP) y Centros de Formación Técnica (CFT) en SIES. Se excluyen las filas universitarias para no mezclar trayectorias técnicas con títulos universitarios.",
    barKind: "income",
    buildDescription: (count) =>
      `Ranking de ${count} carreras técnicas en IP y CFT en Chile ordenadas por ingreso bruto mensual al 4.º año según SIES 2026-2027.`,
  },
  "mejor-pagadas-alta-empleabilidad": {
    badge: "Ranking SIES 2026-2027 · Doble filtro",
    shortLabel: "Mejor pagadas con alta empleabilidad",
    h1: "Carreras mejor pagadas con alta empleabilidad",
    seoTitle: "Carreras mejor pagadas con alta empleabilidad",
    lead: "Selección de carreras que superan el piso de alta empleabilidad al 1.er año y lideran en ingreso bruto mensual al 4.º año según SIES.",
    criterion:
      `Paso 1 (corte de entrada): exige una empleabilidad formal al 1.er año >= ${indexingConfig.highEmployabilityMinPct} % en el promedio ponderado SIES (edición 2026-2027) e ingreso bruto al 4.º año disponible. Paso 2 (orden): clasifica de mayor a menor por ingreso bruto mensual promedio al 4.º año en pesos de septiembre de 2026. Desempate por empleabilidad al 1.er año y orden alfabético.`,
    definitionNote:
      `El umbral explícito aplicado es >= ${indexingConfig.highEmployabilityMinPct} % de empleabilidad al 1.er año. Carreras con altos ingresos al 4.º año pero empleabilidad inicial bajo ese corte no ingresan a este ranking.`,
    barKind: "income",
    buildDescription: (count, minEmp) =>
      `Ranking SIES 2026-2027 de ${count} carreras con empleabilidad al 1.er año >= ${minEmp} % ordenadas por ingreso bruto al 4.º año.`,
  },
  "mas-avisos-activos": {
    badge: "Ranking MiApoyo · Avisos activos",
    shortLabel: "Más avisos activos",
    h1: "Carreras con más avisos laborales activos en Chile",
    seoTitle: "Carreras con más avisos laborales en Chile",
    lead: "Clasificación por volumen de ofertas de empleo activas en Chile asociadas a los cargos de cada carrera, usando únicamente el snapshot propio de MiApoyo.",
    criterion:
      "Ordenado de mayor a menor por el total de avisos laborales activos en Chile asociados a los cargos vinculados a cada carrera en el snapshot de MiApoyo. Desempate por ingreso bruto al 4.º año SIES y orden alfabético.",
    definitionNote:
      "Metodología y alcance: este ranking utiliza exclusivamente el snapshot propio de MiApoyo (excluyendo avisos cerrados e internacionales remotos). Los conteos dependen directamente de las fuentes e integraciones activas en MiApoyo a la fecha de corte, no reflejan el total nacional de vacantes y un aviso de un cargo compartido puede contabilizarse en más de una carrera afín.",
    barKind: "jobs",
    isMiApoyoSnapshotOnly: true,
    buildDescription: (count, _minEmp, snapshotDate) =>
      `Ranking de ${count} carreras con más avisos laborales activos en Chile según el snapshot propio de MiApoyo al ${snapshotDate}.`,
  },
}

const INSTITUTION_LABELS: Record<SiesInstitutionType, string> = {
  universidad: "Universidad",
  ip: "IP",
  cft: "CFT",
}

export function formatInstitutionTypes(types: SiesInstitutionType[]): string {
  if (types.length === 0) return "Sin detalle"
  return types.map((t) => INSTITUTION_LABELS[t]).join(" · ")
}

export function rankingMetaDescription(
  slug: CareerRankingSlug,
  ranking: CareerRanking,
  minEmp: number,
  snapshotDate: string,
): string {
  const raw = RANKING_META[slug].buildDescription(ranking.careersCount, minEmp, snapshotDate)
  if (raw.length <= 155) return raw
  return raw.slice(0, 152).replace(/[ ,.:]+$/, "") + "..."
}

export function rankingReviewDate(slug: CareerRankingSlug): string {
  return (
    getPublication(`/carreras/rankings/${slug}`)?.updatedAt ??
    lastUpdated(["/carreras/rankings", "/carreras"]) ??
    siesDataset.downloadedAt
  )
}

export interface CachedRankingsData {
  rankings: CareerRanking[]
  rankingIndexableBySlug: Record<CareerRankingSlug, boolean>
  indexableCareerSlugs: string[]
}

/**
 * Ejecuta la evaluación de frescura (`new Date()`) dentro de un límite `"use cache"`
 * para que `next build` con `cacheComponents: true` prerenderice las rutas estáticas sin bloqueo.
 */
export async function loadCachedRankings(): Promise<CachedRankingsData> {
  "use cache"
  cacheLife("days")
  const now = new Date()
  const rankings = computeCareerRankings(undefined, { now })
  const rankingIndexableBySlug = Object.fromEntries(
    CAREER_RANKING_SLUGS.map((slug) => [slug, isRankingIndexable(slug, now)]),
  ) as Record<CareerRankingSlug, boolean>
  const indexableCareerSlugs = careers
    .filter((c) => isCareerIndexable(c.slug, now))
    .map((c) => c.slug)

  return {
    rankings,
    rankingIndexableBySlug,
    indexableCareerSlugs,
  }
}

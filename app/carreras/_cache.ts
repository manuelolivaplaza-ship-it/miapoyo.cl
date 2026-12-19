import "server-only"
import { cacheLife } from "next/cache"
import {
  type CareerA4Evaluation,
  type CareerRanking,
  computeCareerRankings,
  evaluateAllCareersA4,
  isCareerIndexable,
  isCarrerasHubIndexable,
} from "@/lib/data/carreras-sies"
import { careers } from "@/lib/data/official"

export interface CachedCarrerasState {
  hubIndexable: boolean
  evaluations: CareerA4Evaluation[]
  rankings: CareerRanking[]
  careerIndexableBySlug: Record<string, boolean>
}

/**
 * Ejecuta las evaluaciones dependientes de la fecha actual (`new Date()`) dentro
 * de un límite `"use cache"` para que `next build` con `cacheComponents: true`
 * prerenderice `/carreras` y `/carreras/[slug]` sin bloqueo por IO síncrono.
 */
export async function loadCachedCarrerasState(): Promise<CachedCarrerasState> {
  "use cache"
  cacheLife("days")
  const now = new Date()
  const hubIndexable = isCarrerasHubIndexable(now)
  const evaluations = evaluateAllCareersA4(careers, { now })
  const rankings = computeCareerRankings(careers, { now })
  const careerIndexableBySlug = Object.fromEntries(
    careers.map((c) => [c.slug, isCareerIndexable(c.slug, now)]),
  )

  return {
    hubIndexable,
    evaluations,
    rankings,
    careerIndexableBySlug,
  }
}

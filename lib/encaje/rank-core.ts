import { rarityFromFrequency, scoreFit, type EncajeWeights } from "./score"
import type { FitResult, OfferFeatures, ProfileFeatures } from "./types"

// Núcleo puro del ranking: rareza de habilidades a partir del catálogo y orden por puntaje.
// Lo usan el servidor (lib/encaje/rank.ts), la evaluación y las pruebas.

export interface RankItem {
  id: string
  title: string
  features: OfferFeatures
  /** Similitud semántica con el perfil (0–1), si vino de pgvector. */
  semantic?: number | null
}

export interface RankedFit extends FitResult {
  id: string
}

export function skillDocFrequency(all: Iterable<OfferFeatures>): { df: Map<string, number>; total: number } {
  const df = new Map<string, number>()
  let total = 0
  for (const f of all) {
    total++
    for (const s of new Set([...f.required, ...f.preferred])) df.set(s, (df.get(s) ?? 0) + 1)
  }
  return { df, total }
}

export function rarityFromDocFrequency(df: Map<string, number> | Record<string, number>, total: number): (skill: string) => number {
  const get = df instanceof Map ? (s: string) => df.get(s) ?? 0 : (s: string) => df[s] ?? 0
  const cache = new Map<string, number>()
  return (skill) => {
    let r = cache.get(skill)
    if (r === undefined) {
      r = rarityFromFrequency(get(skill), total)
      cache.set(skill, r)
    }
    return r
  }
}

export function buildRarity(all: Iterable<OfferFeatures>): (skill: string) => number {
  const { df, total } = skillDocFrequency(all)
  return rarityFromDocFrequency(df, total)
}

/** Ordena por puntaje; las filtradas quedan al final con su motivo. */
export function rankFeatures(
  profile: ProfileFeatures,
  items: RankItem[],
  opts: { rarity: (skill: string) => number; weights?: EncajeWeights },
): RankedFit[] {
  const out: RankedFit[] = items.map((item) => ({
    id: item.id,
    ...scoreFit(profile, item.features, { rarity: opts.rarity, offerTitle: item.title, semantic: item.semantic, weights: opts.weights }),
  }))
  out.sort((a, b) => Number(Boolean(a.filtered)) - Number(Boolean(b.filtered)) || b.score - a.score)
  return out
}

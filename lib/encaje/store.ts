import { createHash } from "node:crypto"
import { SKILLS_FINGERPRINT } from "./dictionary"
import { EXTRACTOR_VERSION, extractOfferFeatures } from "./extract"
import { llmCostUsd, mergeLlmFields, type LlmExtractor, type LlmOfferFields } from "./llm"
import { OCCUPATIONS_FINGERPRINT } from "./occupations"
import { skillDocFrequency } from "./rank-core"
import type { OfferFeatures, OfferInput } from "./types"

// Almacén de campos estructurados por oferta (data/generated/encaje-features.json y, si hay
// Supabase, la tabla miapoyo_job_features). Solo se reprocesan ofertas nuevas o cambiadas.

export const ENCAJE_FEATURES_PATH = "data/generated/encaje-features.json"
export const ENCAJE_LLM_CACHE_PATH = "data/generated/encaje-llm-cache.json"

export interface StoredOffer {
  /** Huella de la entrada (texto + campos + versión del extractor). */
  h: string
  t: string
  f: OfferFeatures
}

export interface EncajeFeatureStore {
  version: 1
  extractorVersion: number
  generatedAt: string
  totalOffers: number
  /** En cuántas ofertas aparece cada habilidad (para la rareza). */
  df: Record<string, number>
  offers: Record<string, StoredOffer>
  lastRun?: EnrichmentStats
}

export interface EnrichmentStats {
  total: number
  reused: number
  extracted: number
  ambiguous: number
  llmCalls: number
  llmCached: number
  llmInputTokens: number
  llmOutputTokens: number
  llmUsd: number
  /** Costo estimado por cada 1.000 ofertas nuevas en esta corrida. */
  llmUsdPer1000New: number
}

export type LlmCache = Record<string, LlmOfferFields>

export function inputHash(input: OfferInput): string {
  const stable = [
    EXTRACTOR_VERSION,
    SKILLS_FINGERPRINT,
    OCCUPATIONS_FINGERPRINT,
    input.title,
    input.text,
    input.modality ?? "",
    input.regionSlug ?? "",
    input.comuna ?? "",
    JSON.stringify(input.salary ?? null),
    input.seniority ?? "",
    input.minYears ?? "",
    input.cargoSlug ?? "",
    input.ciuoCode ?? "",
    (input.skills ?? []).join("|"),
    (input.requiredSkills ?? []).join("|"),
    (input.preferredSkills ?? []).join("|"),
    input.isInternationalRemote ? 1 : 0,
    input.language ?? "",
  ].join("\u0001")
  return createHash("sha256").update(stable).digest("base64url").slice(0, 22)
}

/** Huella solo del texto, para reutilizar la respuesta del LLM aunque cambien otros campos. */
function textHash(input: OfferInput): string {
  return createHash("sha256").update(`${input.title}\u0001${input.text}`).digest("base64url").slice(0, 22)
}

export async function enrichOffers(
  inputs: OfferInput[],
  previous: EncajeFeatureStore | null,
  opts: { llm?: LlmExtractor | null; llmCache?: LlmCache; maxLlmCalls?: number; maxLlmShare?: number; now?: Date } = {},
): Promise<{ store: EncajeFeatureStore; stats: EnrichmentStats; changedIds: string[] }> {
  const offers: Record<string, StoredOffer> = {}
  const changedIds: string[] = []
  const pendingLlm: { id: string; input: OfferInput; key: string }[] = []
  let reused = 0
  let extracted = 0
  let llmCached = 0
  const cache = opts.llmCache ?? {}

  for (const input of inputs) {
    const h = inputHash(input)
    const prev = previous?.offers[input.id]
    if (prev && prev.h === h && prev.f.v === EXTRACTOR_VERSION) {
      offers[input.id] = prev
      reused++
      continue
    }
    let f = extractOfferFeatures(input)
    extracted++
    changedIds.push(input.id)
    if (f.ambiguous) {
      const key = textHash(input)
      const cached = cache[key]
      if (cached) {
        f = mergeLlmFields(f, cached)
        llmCached++
      } else if (opts.llm) pendingLlm.push({ id: input.id, input, key })
    }
    offers[input.id] = { h, t: input.title, f }
  }

  // LLM con tope por corrida y por proporción de ofertas nuevas (así el costo por 1.000 ofertas
  // nuevas tiene techo), y cuatro llamadas en paralelo.
  const budget = Math.min(pendingLlm.length, opts.maxLlmCalls ?? 400, Math.ceil(extracted * (opts.maxLlmShare ?? 1)))
  const queue = pendingLlm.slice(0, budget)
  const llm = opts.llm
  if (llm && queue.length > 0) {
    let cursor = 0
    const worker = async () => {
      while (cursor < queue.length) {
        const item = queue[cursor++]
        const fields = await llm.extract(item.input)
        if (!fields) continue
        cache[item.key] = fields
        offers[item.id] = { ...offers[item.id], f: mergeLlmFields(offers[item.id].f, fields) }
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker))
  }

  const all = Object.values(offers).map((o) => o.f)
  const { df, total } = skillDocFrequency(all)
  const usage = llm?.usage ?? { calls: 0, inputTokens: 0, outputTokens: 0 }
  const usd = llmCostUsd(usage)
  const stats: EnrichmentStats = {
    total,
    reused,
    extracted,
    ambiguous: all.filter((f) => f.ambiguous).length,
    llmCalls: usage.calls,
    llmCached,
    llmInputTokens: usage.inputTokens,
    llmOutputTokens: usage.outputTokens,
    llmUsd: Math.round(usd * 10000) / 10000,
    llmUsdPer1000New: extracted > 0 ? Math.round((usd / extracted) * 1000 * 10000) / 10000 : 0,
  }
  return {
    store: {
      version: 1,
      extractorVersion: EXTRACTOR_VERSION,
      generatedAt: (opts.now ?? new Date()).toISOString(),
      totalOffers: total,
      df: Object.fromEntries([...df.entries()].sort((a, b) => b[1] - a[1])),
      offers,
      lastRun: stats,
    },
    stats,
    changedIds,
  }
}

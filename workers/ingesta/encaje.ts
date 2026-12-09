import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import type { SupabaseClient } from "@supabase/supabase-js"
import { embeddingsConfigured, embeddingsCostUsd, embedTexts, offerEmbeddingText, toPgVector } from "../../lib/encaje/embeddings"
import { createLlmExtractor } from "../../lib/encaje/llm"
import {
  ENCAJE_FEATURES_PATH,
  ENCAJE_LLM_CACHE_PATH,
  enrichOffers,
  type EncajeFeatureStore,
  type EnrichmentStats,
  type LlmCache,
} from "../../lib/encaje/store"
import type { OfferInput } from "../../lib/encaje/types"
import encajeConfig from "../../data/config/encaje.json"
import type { IngestedJob } from "./types"

// Paso de la ingesta para el puntaje de encaje: calcula los campos estructurados de cada oferta
// nueva o cambiada (diccionario + LLM barato si queda ambigua), los guarda en
// data/generated/encaje-features.json y, si hay Supabase, en miapoyo_job_features con su embedding.
// No toca las fuentes ni las reglas de la ingesta: solo lee las ofertas ya deduplicadas.

export function jobToOfferInput(job: IngestedJob): OfferInput {
  return {
    id: job.id,
    title: job.title,
    text: job.descriptionForFilter || job.excerpt,
    sourceId: job.sourceId,
    modality: job.modality,
    regionSlug: job.regionSlug ?? null,
    comuna: job.comuna ?? null,
    salary: job.salary ?? null,
    seniority: job.seniority ?? null,
    minYears: job.minYears ?? null,
    cargoSlug: job.cargoSlug ?? null,
    ciuoCode: job.ciuoCode ?? null,
    skills: job.skills,
    requiredSkills: job.requiredSkills,
    preferredSkills: job.preferredSkills,
    isInternationalRemote: job.isInternationalRemote,
    language: job.language ?? null,
    requiresEnglish: job.requiresEnglish,
  }
}

function readJson<T>(relativePath: string): T | null {
  const file = resolve(process.cwd(), relativePath)
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T
  } catch {
    return null
  }
}

function writeJson(relativePath: string, value: unknown, pretty = false) {
  const file = resolve(process.cwd(), relativePath)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(value, null, pretty ? 1 : 0), "utf8")
}

export async function runEncajeEnrichment(
  inputs: OfferInput[],
  supabase: SupabaseClient | null,
  opts: { now?: Date; textById?: Map<string, string> } = {},
): Promise<EnrichmentStats> {
  const previous = readJson<EncajeFeatureStore>(ENCAJE_FEATURES_PATH)
  const llmCache = readJson<LlmCache>(ENCAJE_LLM_CACHE_PATH) ?? {}
  const llm = createLlmExtractor()
  const { store, stats, changedIds } = await enrichOffers(inputs, previous, {
    llm,
    llmCache,
    maxLlmCalls: encajeConfig.llm.maxPerRun,
    maxLlmShare: encajeConfig.llm.maxShareOfNew,
    now: opts.now,
  })
  writeJson(ENCAJE_FEATURES_PATH, store)
  // El caché del LLM se recorta a las 5.000 respuestas más recientes (orden de inserción).
  const cacheEntries = Object.entries(llmCache)
  writeJson(ENCAJE_LLM_CACHE_PATH, Object.fromEntries(cacheEntries.slice(-5000)))

  console.log(
    `[encaje] ${stats.total} ofertas: ${stats.reused} sin cambios, ${stats.extracted} procesadas, ` +
      `${stats.llmCalls} con LLM (${stats.llmCached} desde caché), USD ${stats.llmUsd} ` +
      `(≈ USD ${stats.llmUsdPer1000New} por 1.000 nuevas).`,
  )

  if (supabase) await persistFeatures(supabase, store, changedIds, opts.textById)
  return stats
}

async function persistFeatures(
  supabase: SupabaseClient,
  store: EncajeFeatureStore,
  changedIds: string[],
  textById?: Map<string, string>,
) {
  const nowIso = new Date().toISOString()
  const changed = new Set(changedIds)
  const ids = Object.keys(store.offers)

  // Embeddings solo de lo nuevo o cambiado.
  let vectors = new Map<string, string>()
  if (embeddingsConfigured() && changedIds.length > 0) {
    const texts = changedIds.map((id) => offerEmbeddingText(store.offers[id].t, store.offers[id].f, textById?.get(id) ?? ""))
    const result = await embedTexts(texts, "document")
    if (result) {
      vectors = new Map(changedIds.map((id, i) => [id, toPgVector(result.vectors[i])]))
      console.log(`[encaje] ${result.vectors.length} embeddings, ${result.tokens} tokens (USD ${embeddingsCostUsd(result.tokens).toFixed(4)}).`)
    }
  }

  const rows = ids.map((id) => {
    const { f, h, t } = store.offers[id]
    const row: Record<string, unknown> = {
      job_id: id,
      input_hash: h,
      title: t,
      extractor_version: f.v,
      occupation_code: f.occupation.code,
      occupation_label: f.occupation.label,
      skills_required: f.required,
      skills_preferred: f.preferred,
      min_years: f.minYears,
      seniority: f.seniority,
      modality: f.modality,
      region_slug: f.regionSlug,
      comuna: f.comuna,
      salary_min_clp: f.salary?.min ?? null,
      salary_max_clp: f.salary?.max ?? null,
      education: f.education || null,
      english: f.english || null,
      features: f,
      llm_used: f.llm,
      last_seen_at: nowIso,
    }
    if (changed.has(id)) row.updated_at = nowIso
    const vector = vectors.get(id)
    if (vector) {
      row.embedding = vector
      row.embedded_at = nowIso
    }
    return row
  })

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from("miapoyo_job_features").upsert(rows.slice(i, i + 200), { onConflict: "job_id" })
    if (error) {
      console.error(`[encaje:supabase] ${error.message}`)
      return
    }
  }
  // Ofertas que ya no están en el catálogo hace más de 30 días.
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString()
  await supabase.from("miapoyo_job_features").delete().lt("last_seen_at", cutoff)
  // Las cachés de puntajes por persona quedan obsoletas con ofertas nuevas.
  if (changedIds.length > 0) {
    await supabase.from("miapoyo_fit_cache").delete().neq("catalog_version", store.generatedAt)
  }
}

export function encajeInputsFromJobs(jobs: IngestedJob[]): { inputs: OfferInput[]; textById: Map<string, string> } {
  const inputs = jobs.map(jobToOfferInput)
  return { inputs, textById: new Map(inputs.map((i) => [i.id, i.text])) }
}

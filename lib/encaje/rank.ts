import "server-only"

import { createHash } from "node:crypto"
import { readFile, stat } from "node:fs/promises"
import path from "node:path"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import encajeConfig from "@/data/config/encaje.json"
import { courseForSkill } from "./courses"
import { embeddingsConfigured, embedTexts, profileEmbeddingText, toPgVector } from "./embeddings"
import { profileHash, toProfileFeatures, type EncajeProfileInput } from "./profile"
import { rankFeatures, rarityFromDocFrequency, type RankItem } from "./rank-core"
import { DEFAULT_WEIGHTS, scoreFit, type EncajeWeights } from "./score"
import type { EncajeFeatureStore } from "./store"
import type { FitComponent, FitEntry, FitResult } from "./types"

export type { FitEntry }

// Ranking del puntaje de encaje en el servidor.
//  1. Catálogo de campos (data/generated/encaje-features.json) en memoria, con la rareza de cada habilidad.
//  2. Si hay embeddings y Supabase: las 200 ofertas más cercanas al perfil (pgvector, HNSW);
//     si no, todo el catálogo (~1.000 ofertas, ~25 ms).
//  3. Reordena con el puntaje 0–100 y guarda el resultado por persona (memoria + miapoyo_fit_cache).
//     Se recalcula solo si cambia el perfil, entran ofertas nuevas o cambian los pesos.

export interface RankResponse {
  catalogVersion: string
  weightsVersion: string
  semantic: boolean
  cached: boolean
  results: FitEntry[]
}

interface Catalog {
  version: string
  items: RankItem[]
  byId: Map<string, RankItem>
  rarity: (skill: string) => number
}

const FEATURES_FILE = path.join(process.cwd(), "data/generated/encaje-features.json")
const CHECK_EVERY_MS = 60_000

let catalog: Catalog | null = null
let catalogLoading: Promise<Catalog | null> | null = null
let lastCheck = 0
let lastMtime = 0

async function readCatalog(): Promise<Catalog | null> {
  try {
    const info = await stat(FEATURES_FILE)
    if (catalog && info.mtimeMs === lastMtime) return catalog
    const store = JSON.parse(await readFile(FEATURES_FILE, "utf8")) as EncajeFeatureStore
    const items: RankItem[] = Object.entries(store.offers).map(([id, o]) => ({ id, title: o.t, features: o.f }))
    lastMtime = info.mtimeMs
    catalog = {
      version: store.generatedAt,
      items,
      byId: new Map(items.map((i) => [i.id, i])),
      rarity: rarityFromDocFrequency(store.df, store.totalOffers),
    }
    return catalog
  } catch (error) {
    console.warn(`[encaje] No se pudo leer el catálogo de campos: ${(error as Error).message}`)
    return catalog
  }
}

export async function loadEncajeCatalog(): Promise<Catalog | null> {
  const now = Date.now()
  if (catalog && now - lastCheck < CHECK_EVERY_MS) return catalog
  lastCheck = now
  catalogLoading ??= readCatalog().finally(() => {
    catalogLoading = null
  })
  return catalogLoading
}

export const ENCAJE_WEIGHTS: EncajeWeights = DEFAULT_WEIGHTS
export const WEIGHTS_VERSION = `${encajeConfig.version}:${createHash("sha256")
  .update(JSON.stringify(encajeConfig))
  .digest("base64url")
  .slice(0, 8)}`

let admin: SupabaseClient | null | undefined
export function encajeAdmin(): SupabaseClient | null {
  if (admin !== undefined) return admin
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  admin = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null
  return admin
}

// Caché en memoria por persona (LRU simple).
const memory = new Map<string, { at: number; value: RankResponse }>()
const MEMORY_MAX = 500
const TTL_MS = encajeConfig.retrieval.cacheMinutes * 60_000

function memoryGet(key: string): RankResponse | null {
  const hit = memory.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > TTL_MS) {
    memory.delete(key)
    return null
  }
  memory.delete(key)
  memory.set(key, hit)
  return hit.value
}

function memorySet(key: string, value: RankResponse) {
  memory.set(key, { at: Date.now(), value })
  if (memory.size > MEMORY_MAX) memory.delete(memory.keys().next().value as string)
}

export function toFitEntry(id: string, fit: FitResult): FitEntry {
  return {
    id,
    s: fit.score,
    p: fit.showPercent,
    e: fit.explanation,
    h: fit.have.length,
    t: fit.total,
    m: fit.missing.slice(0, 4).map((m) => {
      const course = courseForSkill(m.skill)
      return course ? { l: m.label, r: m.required, c: course } : { l: m.label, r: m.required }
    }),
  }
}

/** Similitud semántica de las ofertas más cercanas al perfil (pgvector), o null si no aplica. */
async function semanticCandidates(
  supabase: SupabaseClient,
  subjectKey: string,
  hash: string,
): Promise<Map<string, number> | null> {
  const { data: row } = await supabase
    .from("miapoyo_fit_profiles")
    .select("profile_hash, embedding")
    .eq("subject_key", subjectKey)
    .maybeSingle()
  if (!row?.embedding || row.profile_hash !== hash) return null
  const { data, error } = await supabase.rpc("miapoyo_match_jobs", {
    query_embedding: row.embedding,
    match_count: encajeConfig.retrieval.candidates,
  })
  if (error || !Array.isArray(data) || data.length === 0) return null
  return new Map((data as { job_id: string; similarity: number }[]).map((d) => [d.job_id, d.similarity]))
}

/** Guarda el perfil y, si cambió, su embedding (fuera del camino de la respuesta). */
export async function persistFitProfile(
  supabase: SupabaseClient,
  subjectKey: string,
  userId: string | null,
  input: EncajeProfileInput,
  hash: string,
) {
  const { data: current } = await supabase
    .from("miapoyo_fit_profiles")
    .select("profile_hash, embedding")
    .eq("subject_key", subjectKey)
    .maybeSingle()
  if (current?.profile_hash === hash && (current.embedding || !embeddingsConfigured())) return
  let embedding: string | null = null
  if (embeddingsConfigured()) {
    const result = await embedTexts([profileEmbeddingText(toProfileFeatures(input))], "query")
    if (result) embedding = toPgVector(result.vectors[0])
  }
  await supabase.from("miapoyo_fit_profiles").upsert(
    { subject_key: subjectKey, user_id: userId, profile: input, profile_hash: hash, embedding, updated_at: new Date().toISOString() },
    { onConflict: "subject_key" },
  )
}

export interface RankRequest {
  subjectKey: string
  userId: string | null
  profile: EncajeProfileInput
  /** Tareas para después de responder (next/server after). */
  defer?: (task: () => Promise<unknown>) => void
}

export async function rankForProfile(req: RankRequest): Promise<RankResponse | null> {
  const cat = await loadEncajeCatalog()
  if (!cat) return null
  const hash = profileHash(req.profile)
  const key = `${req.subjectKey}|${hash}|${cat.version}|${WEIGHTS_VERSION}`
  const inMemory = memoryGet(key)
  if (inMemory) return { ...inMemory, cached: true }

  const supabase = encajeAdmin()
  if (supabase) {
    const { data } = await supabase
      .from("miapoyo_fit_cache")
      .select("profile_hash, catalog_version, weights_version, results")
      .eq("subject_key", req.subjectKey)
      .maybeSingle()
    if (data && data.profile_hash === hash && data.catalog_version === cat.version && data.weights_version === WEIGHTS_VERSION) {
      const value: RankResponse = {
        catalogVersion: cat.version,
        weightsVersion: WEIGHTS_VERSION,
        semantic: false,
        cached: true,
        results: data.results as FitEntry[],
      }
      memorySet(key, value)
      return value
    }
  }

  const similarity = supabase && embeddingsConfigured() ? await semanticCandidates(supabase, req.subjectKey, hash).catch(() => null) : null
  const items: RankItem[] = similarity
    ? [...similarity.entries()].flatMap(([id, sim]) => {
        const item = cat.byId.get(id)
        return item ? [{ ...item, semantic: sim }] : []
      })
    : cat.items

  const ranked = rankFeatures(toProfileFeatures(req.profile), items, { rarity: cat.rarity, weights: ENCAJE_WEIGHTS })
  const results = ranked
    .filter((r) => !r.filtered)
    .slice(0, encajeConfig.retrieval.candidates)
    .map((r) => toFitEntry(r.id, r))
  const value: RankResponse = {
    catalogVersion: cat.version,
    weightsVersion: WEIGHTS_VERSION,
    semantic: Boolean(similarity),
    cached: false,
    results,
  }
  memorySet(key, value)

  if (supabase && req.defer) {
    req.defer(async () => {
      await supabase.from("miapoyo_fit_cache").upsert(
        {
          subject_key: req.subjectKey,
          profile_hash: hash,
          catalog_version: cat.version,
          weights_version: WEIGHTS_VERSION,
          results,
          computed_at: new Date().toISOString(),
        },
        { onConflict: "subject_key" },
      )
      await persistFitProfile(supabase, req.subjectKey, req.userId, req.profile, hash)
    })
  }
  return value
}

/** Puntaje de una sola oferta (para registrar el feedback con sus componentes). */
export async function scoreOneOffer(
  profile: EncajeProfileInput,
  jobId: string,
): Promise<{ score: number; components: Record<FitComponent, number> } | null> {
  const cat = await loadEncajeCatalog()
  const item = cat?.byId.get(jobId)
  if (!cat || !item) return null
  const fit = scoreFit(toProfileFeatures(profile), item.features, { rarity: cat.rarity, offerTitle: item.title, weights: ENCAJE_WEIGHTS })
  return { score: fit.score, components: fit.components }
}

import encajeConfig from "@/data/config/encaje.json"
import { skillLabel } from "./dictionary"
import type { OfferFeatures, ProfileFeatures } from "./types"

// Embeddings multilingües chicos (512 dimensiones) para la recuperación semántica en pgvector.
// Proveedor configurable por entorno, sin SDK ni peso en el bundle:
//   EMBEDDINGS_PROVIDER=voyage  + EMBEDDINGS_API_KEY  (voyage-3.5-lite, multilingüe)
//   EMBEDDINGS_PROVIDER=openai  + EMBEDDINGS_API_KEY  (+ EMBEDDINGS_BASE_URL para uno compatible)
// Sin configuración, el ranking puntúa todo el catálogo (que hoy cabe holgado en memoria).

export const EMBEDDING_DIMENSIONS = encajeConfig.embeddings.dimensions

interface ProviderConfig {
  provider: "voyage" | "openai"
  apiKey: string
  model: string
  baseUrl: string
}

function providerConfig(): ProviderConfig | null {
  const provider = process.env.EMBEDDINGS_PROVIDER?.trim()
  const apiKey = process.env.EMBEDDINGS_API_KEY?.trim()
  if (!apiKey || (provider !== "voyage" && provider !== "openai")) return null
  const model =
    process.env.EMBEDDINGS_MODEL?.trim() ||
    (provider === "voyage" ? encajeConfig.embeddings.voyageModel : encajeConfig.embeddings.openaiModel)
  const baseUrl = (
    process.env.EMBEDDINGS_BASE_URL?.trim() ||
    (provider === "voyage" ? "https://api.voyageai.com/v1" : "https://api.openai.com/v1")
  ).replace(/\/+$/, "")
  return { provider, apiKey, model, baseUrl }
}

export function embeddingsConfigured(): boolean {
  return providerConfig() !== null
}

export interface EmbeddingBatch {
  vectors: number[][]
  tokens: number
}

/** Pide embeddings en lotes. kind: «document» para ofertas, «query» para perfiles. */
export async function embedTexts(texts: string[], kind: "document" | "query"): Promise<EmbeddingBatch | null> {
  const config = providerConfig()
  if (!config || texts.length === 0) return null
  const vectors: number[][] = []
  let tokens = 0
  for (let i = 0; i < texts.length; i += 64) {
    const batch = texts.slice(i, i + 64)
    const body =
      config.provider === "voyage"
        ? { input: batch, model: config.model, input_type: kind, output_dimension: EMBEDDING_DIMENSIONS }
        : { input: batch, model: config.model, dimensions: EMBEDDING_DIMENSIONS }
    const response = await fetch(`${config.baseUrl}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) {
      console.warn(`[encaje:embeddings] Error ${response.status} del proveedor.`)
      return null
    }
    const json = (await response.json()) as { data?: { embedding: number[]; index: number }[]; usage?: { total_tokens?: number } }
    const data = [...(json.data ?? [])].sort((a, b) => a.index - b.index)
    if (data.length !== batch.length || data.some((d) => d.embedding.length !== EMBEDDING_DIMENSIONS)) return null
    vectors.push(...data.map((d) => d.embedding))
    tokens += json.usage?.total_tokens ?? 0
  }
  return { vectors, tokens }
}

/** Texto corto que representa la oferta para el embedding. */
export function offerEmbeddingText(title: string, features: OfferFeatures, text: string): string {
  const skills = [...features.required, ...features.preferred].map(skillLabel).join(", ")
  return [title, features.occupation.label ?? "", skills, text.slice(0, 900)].filter(Boolean).join("\n")
}

export function profileEmbeddingText(profile: ProfileFeatures): string {
  return [profile.roles.join(", "), profile.occupations.map((o) => o.label).join(", "), profile.skills.map(skillLabel).join(", ")]
    .filter(Boolean)
    .join("\n")
}

/** Formato de pgvector: «[0.1,0.2,…]». */
export function toPgVector(vector: number[]): string {
  return `[${vector.map((v) => (Number.isFinite(v) ? v.toFixed(6) : "0")).join(",")}]`
}

export function embeddingsCostUsd(tokens: number): number {
  return (tokens / 1_000_000) * encajeConfig.embeddings.pricePerMtokUsd
}

import { readFileSync } from "node:fs"
import path from "node:path"
import encajeConfig from "../../data/config/encaje.json"
import type { EncajeFeatureStore } from "../../lib/encaje/store"

// Costo estimado de LLM y embeddings por cada 1.000 ofertas nuevas, con los datos de la última
// corrida (data/generated/encaje-features.json) y los topes de data/config/encaje.json.
// Uso: npm run encaje:costo
// Si la última corrida usó el LLM, muestra también el costo medido (lastRun.llmUsdPer1000New).

const store = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "data/generated/encaje-features.json"), "utf8"),
) as EncajeFeatureStore
const { llm, embeddings } = encajeConfig

const offers = Object.values(store.offers)
const ambiguousShare = offers.filter((o) => o.f.ambiguous || o.f.llm).length / Math.max(1, offers.length)

// Tokens: ~3 caracteres por token en castellano (conservador para el tokenizador de Haiku 5.5),
// más ~450 tokens fijos de instrucciones y esquema JSON.
const FIXED_INPUT = 450
const CHARS_PER_TOKEN = 3
const typicalInput = FIXED_INPUT + Math.round(2200 / CHARS_PER_TOKEN)
const worstInput = FIXED_INPUT + Math.round(llm.maxInputChars / CHARS_PER_TOKEN)
const typicalOutput = 160
const worstOutput = llm.maxOutputTokens

const perCall = (input: number, output: number) => (input / 1e6) * llm.inputPerMtokUsd + (output / 1e6) * llm.outputPerMtokUsd
const typicalCalls = 1000 * Math.min(ambiguousShare, llm.maxShareOfNew)
const worstCalls = 1000 * llm.maxShareOfNew

const typical = typicalCalls * perCall(typicalInput, typicalOutput)
const worst = worstCalls * perCall(worstInput, worstOutput)
const embeddingTokens = 1000 * 350
const embeddingUsd = (embeddingTokens / 1e6) * embeddings.pricePerMtokUsd

const fmt = (n: number) => `USD ${n.toFixed(4)}`
console.log(`Ofertas en el catálogo: ${offers.length}; ambiguas para el diccionario: ${(ambiguousShare * 100).toFixed(1)} %`)
console.log(`LLM (${llm.model}, tope ${(llm.maxShareOfNew * 100).toFixed(0)} % de las nuevas):`)
console.log(`  típico por 1.000 nuevas: ${Math.round(typicalCalls)} llamadas × ~${typicalInput}+${typicalOutput} tokens = ${fmt(typical)}`)
console.log(`  peor caso por 1.000 nuevas: ${worstCalls} llamadas × ${worstInput}+${worstOutput} tokens = ${fmt(worst)}`)
console.log(`Embeddings (${embeddings.dimensions} dim., ~350 tokens por oferta): ${fmt(embeddingUsd)} por 1.000 nuevas`)
if (store.lastRun && store.lastRun.llmCalls > 0) {
  console.log(`Medido en la última corrida: ${store.lastRun.llmCalls} llamadas, ${fmt(store.lastRun.llmUsd)} (${fmt(store.lastRun.llmUsdPer1000New)} por 1.000 nuevas)`)
}
if (worst >= 0.1) {
  console.error("El peor caso supera USD 0,10 por 1.000 ofertas: baja llm.maxShareOfNew o llm.maxInputChars.")
  process.exit(1)
}

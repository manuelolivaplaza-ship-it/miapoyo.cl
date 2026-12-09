import { readFileSync } from "node:fs"
import path from "node:path"
import { performance } from "node:perf_hooks"
import { extractOfferFeatures } from "@/lib/encaje/extract"
import { encajeProfileInputSchema, toProfileFeatures } from "@/lib/encaje/profile"
import { rankFeatures, buildRarity } from "@/lib/encaje/rank-core"
import { scoreFit } from "@/lib/encaje/score"
import type { OfferFeatures } from "@/lib/encaje/types"

// Evalúa el puntaje de encaje contra el set etiquetado (data/eval/encaje-candidatos.json +
// data/eval/encaje-etiquetas.json) y mide la latencia del ranking sobre el catálogo completo.
// Uso: npm run encaje:evaluar  (agrega --detalle para ver el top de cada persona)

interface EvalOffer {
  id: string
  sourceId: string
  title: string
  company: string
  regionSlug: string | null
  comuna: string | null
  modality: string | null
  salary: { min?: number; max?: number; currency?: string; period?: string } | null
  seniority: string | null
  cargoSlug: string | null
  ciuoCode: string | null
  skills: string[]
  excerpt: string
  isInternationalRemote: boolean
}

interface Candidatos {
  personas: { persona: { id: string; descripcion: string; perfil: unknown }; ofertas: EvalOffer[] }[]
}

interface Etiquetas {
  etiquetas: Record<string, Record<string, { relevante: boolean; nota: string }>>
}

const root = process.cwd()
const candidatos = JSON.parse(readFileSync(path.join(root, "data/eval/encaje-candidatos.json"), "utf8")) as Candidatos
const etiquetas = JSON.parse(readFileSync(path.join(root, "data/eval/encaje-etiquetas.json"), "utf8")) as Etiquetas
const snapshot = JSON.parse(readFileSync(path.join(root, "data/generated/jobs-snapshot.json"), "utf8")) as { offers: (EvalOffer & { language?: string })[] }
const detalle = process.argv.includes("--detalle")

const toInput = (o: EvalOffer & { language?: string }) => ({
  id: o.id,
  title: o.title,
  text: o.excerpt,
  sourceId: o.sourceId,
  modality: o.modality,
  regionSlug: o.regionSlug,
  comuna: o.comuna,
  salary: o.salary,
  seniority: o.seniority,
  cargoSlug: o.cargoSlug,
  ciuoCode: o.ciuoCode,
  skills: o.skills,
  isInternationalRemote: o.isInternationalRemote,
  language: o.language ?? null,
})

// Rareza con el catálogo completo, como en producción.
const catalogFeatures = new Map<string, { features: OfferFeatures; title: string }>()
for (const o of snapshot.offers) catalogFeatures.set(o.id, { features: extractOfferFeatures(toInput(o)), title: o.title })
const rarity = buildRarity([...catalogFeatures.values()].map((v) => v.features))

let sumP10 = 0
let sumRPrec = 0
let personasConRelevantes = 0
let tp = 0
let fp = 0
let fn = 0
const THRESHOLD = 60

for (const { persona, ofertas } of candidatos.personas) {
  const labels = etiquetas.etiquetas[persona.id] ?? {}
  const profile = toProfileFeatures(encajeProfileInputSchema.parse(persona.perfil))
  const scored = ofertas.map((o) => {
    const features = extractOfferFeatures(toInput(o))
    const fit = scoreFit(profile, features, { rarity, offerTitle: o.title })
    return { o, fit, relevante: labels[o.id]?.relevante === true, nota: labels[o.id]?.nota ?? "" }
  })
  scored.sort((a, b) => (a.fit.filtered ? -1 : a.fit.score) - (b.fit.filtered ? -1 : b.fit.score))
  scored.reverse()
  const R = scored.filter((s) => s.relevante).length
  const top10 = scored.slice(0, 10)
  const hits10 = top10.filter((s) => s.relevante).length
  const p10 = hits10 / 10
  const k = Math.min(10, R)
  const rPrec = k > 0 ? scored.slice(0, k).filter((s) => s.relevante).length / k : 0
  sumP10 += p10
  if (R > 0) {
    sumRPrec += rPrec
    personasConRelevantes++
  }
  for (const s of scored) {
    const predicted = !s.fit.filtered && s.fit.score >= THRESHOLD
    if (predicted && s.relevante) tp++
    else if (predicted && !s.relevante) fp++
    else if (!predicted && s.relevante) fn++
  }
  console.log(
    `${persona.id.padEnd(22)} relevantes ${String(R).padStart(2)}  P@10 ${p10.toFixed(2)}  P@min(10,R) ${rPrec.toFixed(2)}`,
  )
  if (detalle) {
    for (const s of scored.slice(0, Math.max(10, R))) {
      console.log(
        `   ${s.relevante ? "✓" : "·"} ${String(s.fit.filtered ? "F" : s.fit.score).padStart(3)} ${s.o.title.slice(0, 70)}  — ${s.fit.filtered ?? s.fit.explanation}`,
      )
    }
  }
}

const n = candidatos.personas.length
console.log("")
console.log(`Precisión@10 (estándar, techo del set ${(
  candidatos.personas.reduce((acc, p) => acc + Math.min(10, Object.values(etiquetas.etiquetas[p.persona.id] ?? {}).filter((l) => l.relevante).length), 0) /
  (10 * n)
).toFixed(2)}): ${(sumP10 / n).toFixed(3)}`)
console.log(`Precisión@min(10,R) (personas con relevantes: ${personasConRelevantes}): ${(sumRPrec / Math.max(1, personasConRelevantes)).toFixed(3)}`)
console.log(`Encaje ≥ ${THRESHOLD}: precisión ${(tp / Math.max(1, tp + fp)).toFixed(3)}, cobertura ${(tp / Math.max(1, tp + fn)).toFixed(3)}`)

// Latencia: ranking completo del catálogo para cada persona, varias vueltas.
const all = [...catalogFeatures.entries()].map(([id, v]) => ({ id, title: v.title, features: v.features }))
const times: number[] = []
for (let round = 0; round < 20; round++) {
  for (const { persona } of candidatos.personas) {
    const profile = toProfileFeatures(encajeProfileInputSchema.parse(persona.perfil))
    const t0 = performance.now()
    rankFeatures(profile, all, { rarity })
    times.push(performance.now() - t0)
  }
}
times.sort((a, b) => a - b)
const p95 = times[Math.floor(times.length * 0.95)]
console.log(`Latencia del ranking (${all.length} avisos, ${times.length} corridas): p50 ${times[Math.floor(times.length / 2)].toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`)

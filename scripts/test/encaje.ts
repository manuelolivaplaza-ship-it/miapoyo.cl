import assert from "node:assert/strict"
import { courseForSkill } from "../../lib/encaje/courses"
import { canonicalSkill } from "../../lib/encaje/dictionary"
import { extractOfferFeatures } from "../../lib/encaje/extract"
import { mergeLlmFields } from "../../lib/encaje/llm"
import { occupationForTitle } from "../../lib/encaje/occupations"
import { encajeProfileInputSchema, profileHash, toProfileFeatures } from "../../lib/encaje/profile"
import { toFitEntry } from "../../lib/encaje/rank"
import { buildRarity, rankFeatures } from "../../lib/encaje/rank-core"
import { hardFilter, rarityFromFrequency, scoreFit } from "../../lib/encaje/score"
import { enrichOffers } from "../../lib/encaje/store"
import type { OfferInput } from "../../lib/encaje/types"

const offers: OfferInput[] = [
  {
    id: "test:analista-bi",
    title: "Analista de Datos BI",
    text: "Requisitos: experiencia de 2 años con SQL, Power BI y Excel avanzado. Deseable: Python. Modalidad híbrida en Las Condes.",
    modality: "hibrido",
    regionSlug: "metropolitana",
    comuna: "Las Condes",
    salary: { min: 1_400_000, max: 1_800_000, currency: "CLP", period: "mes" },
  },
  {
    id: "test:backend",
    title: "Desarrollador Backend Node.js",
    text: "Buscamos desarrollador con 3 años de experiencia en Node.js, TypeScript, PostgreSQL y AWS. Excluyente: Node.js.",
    modality: "remoto",
    regionSlug: "metropolitana",
  },
  {
    id: "test:cajero",
    title: "Cajero de supermercado",
    text: "Atención de caja y público. Turnos rotativos. Enseñanza media completa.",
    modality: "presencial",
    regionSlug: "biobio",
    comuna: "Concepción",
  },
]

const features = new Map(offers.map((o) => [o.id, extractOfferFeatures(o)]))
const rarity = buildRarity(features.values())

async function run() {
  // 1. Extracción de campos estructurados.
  const bi = features.get("test:analista-bi")!
  assert.equal(bi.occupation.code?.slice(0, 2), "25", "Analista de datos queda en el grupo 25 (TIC)")
  assert.ok(bi.required.includes("sql") && bi.required.includes("power bi"), "SQL y Power BI son obligatorias")
  assert.ok(bi.preferred.includes("python"), "Python es deseable")
  assert.equal(bi.minYears, 2)
  assert.equal(bi.modality, "hibrido")
  assert.ok(bi.salary && bi.salary.min === 1_400_000, "Sueldo mensual en CLP")
  const backend = features.get("test:backend")!
  assert.ok(backend.mustHave.length > 0, "Node.js se marca como excluyente")
  assert.equal(occupationForTitle("Docente - Desarrollo Fullstack")?.code?.slice(0, 2), "23", "Docente de un ramo sigue siendo docencia")

  // 2. Diccionario y sinónimos.
  assert.equal(canonicalSkill("Power BI"), "power bi")
  assert.equal(canonicalSkill("MS Excel"), canonicalSkill("Excel"))

  // 3. Rareza: una habilidad rara pesa más que una común.
  assert.ok(rarityFromFrequency(1, 1000) > rarityFromFrequency(300, 1000))

  // 4. Filtros duros y puntaje.
  const analyst = toProfileFeatures(
    encajeProfileInputSchema.parse({
      roles: ["Analista de datos"],
      skills: ["SQL", "Excel", "Python"],
      years: 3,
      region: "metropolitana",
      comuna: "Providencia",
      locationMode: "local",
      minSalary: 1_300_000,
    }),
  )
  assert.equal(hardFilter(analyst, features.get("test:cajero")!) !== null, true, "Otra región sin remoto queda fuera")
  const fit = scoreFit(analyst, bi, { rarity, offerTitle: "Analista de Datos BI" })
  assert.equal(fit.filtered, null)
  assert.ok(fit.score >= 60, `El analista encaja con la oferta de BI (puntaje ${fit.score})`)
  assert.ok(fit.showPercent)
  assert.match(fit.explanation, /^Encajas \d+%: tienes \d+ de \d+ habilidades; te falta/)
  assert.ok(fit.missing.some((m) => m.skill === "power bi"), "Power BI aparece como faltante")
  assert.ok(fit.missing[0].required, "Las faltantes obligatorias van primero")

  const cashier = toProfileFeatures(encajeProfileInputSchema.parse({ roles: ["Cajero"], skills: ["Atención al cliente"], region: "metropolitana" }))
  const low = scoreFit(cashier, backend, { rarity, offerTitle: "Desarrollador Backend Node.js" })
  assert.ok(low.score < 40 && !low.showPercent, "Bajo 40 no se muestra el porcentaje")
  assert.ok(!/\d+%/.test(low.explanation), "La explicación bajo 40 no lleva porcentaje")

  // 5. Orden: filtradas al final.
  const ranked = rankFeatures(analyst, offers.map((o) => ({ id: o.id, title: o.title, features: features.get(o.id)! })), { rarity })
  assert.equal(ranked[0].id, "test:analista-bi")
  assert.equal(ranked.at(-1)?.id, "test:cajero")

  // 6. Resultado compacto con curso de ProgramBI.
  const entry = toFitEntry("test:analista-bi", fit)
  const pbi = entry.m.find((m) => m.l === "Power BI")
  assert.equal(pbi?.c?.id, "power-bi", "Power BI enlaza al curso de ProgramBI")
  assert.equal(courseForSkill("kubernetes"), null)

  // 7. Ingesta incremental: solo se reprocesan ofertas nuevas o cambiadas.
  const first = await enrichOffers(offers, null)
  assert.equal(first.stats.extracted, 3)
  const changed = offers.map((o) => (o.id === "test:cajero" ? { ...o, text: `${o.text} Bono de asistencia.` } : o))
  const second = await enrichOffers(changed, first.store)
  assert.equal(second.stats.reused, 2)
  assert.deepEqual(second.changedIds, ["test:cajero"])

  // 8. LLM: completa sin borrar lo del diccionario y usa el caché por texto.
  const merged = mergeLlmFields(bi, {
    ocupacion: "Analista BI",
    ciuo: "2511",
    obligatorias: ["Tableau"],
    deseables: [],
    anos_minimos: null,
    anos_excluyente: false,
    estudios: "universitaria",
    ingles: "",
  })
  assert.ok(merged.required.includes("sql") && merged.required.includes("tableau"))
  assert.equal(merged.llm, true)
  const ambiguous: OfferInput = { id: "test:ambigua", title: "Convocatoria Q3", text: "x".repeat(500) }
  const fakeLlm = {
    usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
    async extract() {
      this.usage.calls++
      return { ocupacion: "Bodeguero", ciuo: "4321", obligatorias: ["Grúa horquilla"], deseables: [], anos_minimos: 1, anos_excluyente: false, estudios: "" as const, ingles: "" as const }
    },
  }
  const cache = {}
  const withLlm = await enrichOffers([ambiguous], null, { llm: fakeLlm, llmCache: cache })
  assert.equal(withLlm.stats.llmCalls, 1)
  assert.equal(withLlm.store.offers["test:ambigua"].f.occupation.code, "4321")
  const again = await enrichOffers([{ ...ambiguous, sourceId: "otra" }], null, { llm: fakeLlm, llmCache: cache })
  assert.equal(again.stats.llmCached, 1, "La respuesta del LLM se reutiliza desde el caché")
  const capped = await enrichOffers([ambiguous, { ...ambiguous, id: "test:b", text: "y".repeat(500) }], null, { llm: { ...fakeLlm, usage: { calls: 0, inputTokens: 0, outputTokens: 0 } }, maxLlmShare: 0.25 })
  assert.equal(capped.stats.llmCalls, 1, "El tope por proporción limita las llamadas")

  // 9. Huella del perfil: estable ante orden y mayúsculas.
  const a = encajeProfileInputSchema.parse({ roles: ["Analista", "BI"], skills: ["SQL", "Excel"] })
  const b = encajeProfileInputSchema.parse({ roles: ["bi", "analista"], skills: ["excel", "sql"] })
  assert.equal(profileHash(a), profileHash(b))

  console.log("encaje: OK")
}

run().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})

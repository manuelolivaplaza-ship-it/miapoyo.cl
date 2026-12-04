import assert from "node:assert/strict"
import calceConfig from "../../data/config/calce.json"
import sinonimosConfig from "../../data/config/habilidades-sinonimos.json"
import cargosJson from "../../data/official/cargos.json"
import { emptySearchProfile, type CatalogOffer } from "../../lib/jobs/catalog-model"
import { isExpired, onlyActiveOffers } from "../../lib/jobs/expiry"
import {
  canonicalSkillKey,
  computeLocalPercentile,
  evaluateUnifiedMatch,
  matchOffer,
  type AlertCriteria,
} from "../../lib/jobs/match"
import type { CargoRef, NormalizedOffer } from "../../lib/jobs/types"

// Uso: npx tsx scripts/test/match.ts
const cargos: CargoRef[] = cargosJson.map((c) => ({
  slug: c.slug,
  name: c.name,
  synonyms: c.synonyms,
  ciuoCode: c.ciuo.code,
}))
const ctx = { cargos }

const offer: NormalizedOffer = {
  id: "prueba:1",
  title: "Data Analyst Semi Senior",
  regionSlug: "metropolitana",
  modality: "hibrido",
  schedule: "completa",
  salaryMin: 1_500_000,
  salaryMax: 1_900_000,
  skills: ["SQL", "Power BI"],
  datePosted: "2026-11-20",
  validThrough: "2026-12-10",
  source: { id: "prueba", name: "Fuente de prueba" },
  url: "https://example.test/oferta/1",
}
const base: AlertCriteria = { cargos: [], regions: [], modalities: [], schedules: [] }

// 1. Cargo por sinónimo y región calzan.
let r = matchOffer({ ...base, cargos: ["analista-de-datos"], regions: ["metropolitana"] }, offer, ctx)
assert.equal(r.matches, true)
assert.equal(r.score, 100)
assert.equal(r.reasons, "calza: cargo y región")
assert.ok(r.calza.some((item) => item.includes("cargo")))

// 2. Región distinta: no calza y lo explica (pesos calce.json: 26 / (26 + 14) = 65).
r = matchOffer({ ...base, cargos: ["analista-de-datos"], regions: ["biobio"] }, offer, ctx)
assert.equal(r.matches, false)
assert.equal(r.score, 65)
assert.equal(r.reasons, "calza: cargo; falta: región")
assert.ok(r.teFalta.some((item) => item.includes("región")))

// 3. Cargo distinto.
r = matchOffer({ ...base, cargos: ["medico"] }, offer, ctx)
assert.equal(r.matches, false)
assert.equal(r.score, 0)

// 4. Sueldo mínimo: alto falla, bajo calza, oferta sin sueldo queda como desconocido (noSabemos).
assert.equal(matchOffer({ ...base, minSalary: 2_500_000 }, offer, ctx).matches, false)
assert.equal(matchOffer({ ...base, minSalary: 1_200_000 }, offer, ctx).matches, true)
const noSalary = { ...offer, salaryMin: undefined, salaryMax: undefined }
r = matchOffer({ ...base, minSalary: 1_200_000 }, noSalary, ctx)
assert.equal(r.matches, true)
assert.deepEqual(r.unknown, ["sueldo"])
assert.deepEqual(r.noSabemos, ["sueldo"])
assert.match(r.reasons, /sueldo no declarado/)
assert.equal(r.partial, true)
assert.ok(r.score <= calceConfig.partialCap)

// 5. Habilidades del CV: falta Power BI, pero BUSCARV calza con Excel.
r = matchOffer({ ...base, cargos: ["analista-de-datos"] }, offer, { ...ctx, cvSkills: ["SQL", "BUSCARV"] })
assert.deepEqual(r.missingSkills, ["Power BI"])
assert.match(r.reasons, /falta: Power BI/)
assert.equal(r.matches, true)

// 6. Modalidad y jornada.
r = matchOffer({ ...base, modalities: ["remoto"], schedules: ["completa"] }, offer, ctx)
assert.deepEqual(r.failed, ["modalidad"])
assert.equal(r.reasons, "calza: jornada; falta: modalidad")

// 7. Sin criterios no hay coincidencia.
assert.equal(matchOffer(base, offer, ctx).matches, false)

// 8. Vencimiento.
assert.equal(isExpired(offer, new Date("2026-12-10T12:00:00Z")), false)
assert.equal(isExpired(offer, new Date("2026-12-11T00:00:01Z")), true)
assert.equal(isExpired({ validThrough: undefined }, new Date("2030-01-01")), false)
assert.equal(onlyActiveOffers([offer], new Date("2027-01-01")).length, 0)

// 9. Configuración unificada de calce (data/config/calce.json).
const weightValues = Object.values(calceConfig.weights)
const weightSum = weightValues.reduce((acc, w) => acc + w, 0)
assert.equal(weightSum, 100, "Los pesos de calce.json deben sumar 100")
assert.equal(calceConfig.highMatchThreshold, 70)
assert.equal(calceConfig.partialCap, 79)
assert.equal(calceConfig.minComparableOffers, 20)
assert.equal(calceConfig.minDirectApplicants, 20)

// 10. Sinónimos de habilidades (data/config/habilidades-sinonimos.json + canonicalSkillKey).
assert.ok(Object.keys(sinonimosConfig.synonyms).length >= 10)
assert.equal(canonicalSkillKey("BUSCARV"), "excel")
assert.equal(canonicalSkillKey("BUSCARX"), "excel")
assert.equal(canonicalSkillKey("DAX"), "power bi")
assert.equal(canonicalSkillKey("Power Query"), "power bi")
assert.equal(canonicalSkillKey("PostgreSQL"), "sql")
assert.equal(canonicalSkillKey("Pandas"), "python")
assert.equal(canonicalSkillKey("Previred"), "rrhh")

// 11. Motor unificado: sinónimos en oferta/perfil + calce parcial sin número inflado + calza/teFalta/noSabemos.
const catalogOffer: CatalogOffer = {
  id: "empleador:101",
  title: "Analista de Datos",
  company: "Empresa Demo",
  cargoSlug: "analista-de-datos",
  ciuoCode: "2511",
  regionSlug: "metropolitana",
  modality: "hibrido",
  schedule: "completa",
  minYears: 2,
  skills: ["Excel", "Power BI", "SQL"],
  requiredSkills: ["Excel", "Power BI"],
  preferredSkills: ["SQL"],
  availability: "active",
  description: "Análisis comercial.",
  datePosted: "2026-12-01",
  source: { id: "empleador", name: "Empleador", terms: "https://miapoyo.cl/terminos", aggregates: true },
  url: "https://miapoyo.cl/empleos/aviso/101",
}

const strongProfile = {
  ...emptySearchProfile(),
  roles: ["Analista de datos"],
  region: "metropolitana",
  locationMode: "ambas" as const,
  schedule: "completa" as const,
  years: 3,
  skills: ["BUSCARV", "DAX"],
}
const unifiedStrong = evaluateUnifiedMatch(strongProfile, catalogOffer)
assert.equal(unifiedStrong.fitsRole, true)
assert.equal(unifiedStrong.partial, false)
assert.equal(unifiedStrong.high, true)
assert.ok(unifiedStrong.score >= calceConfig.highMatchThreshold)
assert.deepEqual(unifiedStrong.presentSkills, ["Excel", "Power BI"])
assert.ok(unifiedStrong.calza.length > 0)
assert.deepEqual(unifiedStrong.missingRequired, [])

// Calce parcial sin requisitos ni experiencia declarados -> partial = true y tope <= partialCap.
const sparseOffer: CatalogOffer = {
  ...catalogOffer,
  id: "empleador:102",
  minYears: undefined,
  skills: [],
  requiredSkills: [],
  preferredSkills: [],
}
const unifiedPartial = evaluateUnifiedMatch(
  { ...strongProfile, minSalary: 1_200_000, skills: [] },
  sparseOffer,
)
assert.equal(unifiedPartial.partial, true)
assert.equal(unifiedPartial.lacksRequirements, true)
assert.equal(unifiedPartial.high, false)
assert.ok(unifiedPartial.score <= calceConfig.partialCap)
assert.ok(unifiedPartial.noSabemos.length > 0)

// Percentil local solo con >= 20 ofertas comparables.
assert.equal(computeLocalPercentile(75, Array.from({ length: 19 }, (_, i) => i * 5)), null)
assert.ok(computeLocalPercentile(75, Array.from({ length: 20 }, (_, i) => i * 5)) !== null)

console.log("match.ts: todas las pruebas pasan")

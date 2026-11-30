import assert from "node:assert/strict"
import cargosJson from "../../data/official/cargos.json"
import { isExpired, onlyActiveOffers } from "../../lib/jobs/expiry"
import { matchOffer, type AlertCriteria } from "../../lib/jobs/match"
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

// 2. Región distinta: no calza y lo explica.
r = matchOffer({ ...base, cargos: ["analista-de-datos"], regions: ["biobio"] }, offer, ctx)
assert.equal(r.matches, false)
assert.equal(r.score, 67)
assert.equal(r.reasons, "calza: cargo; falta: región")

// 3. Cargo distinto.
r = matchOffer({ ...base, cargos: ["medico"] }, offer, ctx)
assert.equal(r.matches, false)
assert.equal(r.score, 0)

// 4. Sueldo mínimo: alto falla, bajo calza, oferta sin sueldo queda como desconocido.
assert.equal(matchOffer({ ...base, minSalary: 2_500_000 }, offer, ctx).matches, false)
assert.equal(matchOffer({ ...base, minSalary: 1_200_000 }, offer, ctx).matches, true)
const noSalary = { ...offer, salaryMin: undefined, salaryMax: undefined }
r = matchOffer({ ...base, minSalary: 1_200_000 }, noSalary, ctx)
assert.equal(r.matches, true)
assert.deepEqual(r.unknown, ["sueldo"])
assert.match(r.reasons, /sueldo no declarado/)

// 5. Habilidades del CV: falta Power BI.
r = matchOffer({ ...base, cargos: ["analista-de-datos"] }, offer, { ...ctx, cvSkills: ["SQL", "Excel"] })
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

console.log("match.ts: todas las pruebas pasan")

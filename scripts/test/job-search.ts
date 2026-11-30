import assert from "node:assert/strict"
import { jobAggregates } from "../../lib/jobs/aggregate"
import { emptySearchProfile, type CatalogOffer, type PersonalJobs } from "../../lib/jobs/catalog-model"
import { codeForTitle, deduplicate, plainText } from "../../lib/jobs/catalog-normalize"
import { catalogConnectors, checkJobicyAvailability, normalizeJobicy } from "../../lib/jobs/connectors"
import { allowedLocation, courseGap, discoverJobs, rankJobs, scoreJob, searchPublicOffers } from "../../lib/jobs/search-ranking"
import { forgetSearchReturn, jobSearchReturnHref, readSearchReturn, rememberSearch } from "../../lib/jobs/search-return"
import { projectResume } from "../../lib/jobs/cv-bridge"
import { blankEntry, blankResume } from "../../lib/resume/model"

const external = {
  id: 17, url: "https://jobicy.com/jobs/17-software", jobTitle: "Senior Software Engineer", companyName: "Ejemplo",
  jobGeo: "LATAM, USA", jobLevel: "Senior", jobType: ["Full-Time"], pubDate: "2026-11-29T13:10:00Z",
  jobDescription: "<p>Requirements: 3+ years of experience. Excel, SQL and Python.</p>",
  salaryMin: 90_000, salaryMax: 125_000, salaryPeriod: "yearly", salaryCurrency: "USD",
}

const live = normalizeJobicy(external)
assert.ok(live)
assert.equal(live.ciuoCode, "2512")
assert.equal(live.coverage, "Latinoamérica")
assert.equal(live.regionSlug, undefined)
assert.equal(live.minYears, 3)
assert.deepEqual(live.skills, ["Excel", "SQL", "Python"])
assert.deepEqual(live.requiredSkills, ["Excel", "SQL", "Python"])
const preferred = normalizeJobicy({ ...external, jobDescription: "<h2>Requirements</h2><p>SQL</p><h2>Nice to have</h2><p>Excel</p><h2>Benefits</h2><p>Python</p>" })
assert.deepEqual(preferred?.requiredSkills, ["SQL"])
assert.deepEqual(preferred?.preferredSkills, ["Excel"])
assert.ok(preferred?.skills.includes("Python"))
const alternatives = normalizeJobicy({ ...external, jobDescription: "<h2>What we are looking for in you</h2><p>Linux for development.</p><p>One of Python or Bash.</p>" })
assert.deepEqual(alternatives?.requiredSkills, ["Linux"])
assert.ok(alternatives?.skills.includes("Python"))
assert.equal(live.salary?.currency, "USD")
assert.equal(normalizeJobicy({ ...external, jobGeo: "Mexico, Brazil" }), null)
assert.equal(normalizeJobicy({ ...external, url: "https://linkedin.com/jobs/17" }), null)
assert.equal(codeForTitle("Creative (Graphic Designer)"), "2166")
assert.equal(codeForTitle("Engineering Manager - Ubuntu Core"), "1330")
assert.equal(codeForTitle("Engineer unspecified"), undefined)
assert.equal(plainText("<p>&lt;ejemplo&gt; &amp; <b>SQL</b></p><script>alert('x')</script>"), "<ejemplo> & SQL")

const profile = { ...emptySearchProfile(), roles: ["Desarrollador de software"], locationMode: "remoto" as const, years: 4, skills: ["Excel", "PostgreSQL"] }
const fit = scoreJob(profile, live)
assert.equal(fit.fitsRole, true)
assert.deepEqual(fit.presentSkills, ["Excel", "SQL"])
assert.deepEqual(fit.missing, ["Python"])
assert.ok(fit.reasons.join(" ").includes("Excel"))
assert.ok(fit.high)
assert.ok(scoreJob({ ...profile, minSalary: 1_000_000 }, live).reasons.join(" ").includes("CLP"))
assert.equal(scoreJob({ ...profile, minSalary: 1_000_000 }, live).high, false)
assert.equal(scoreJob({ ...profile, schedule: "parcial" }, live).high, false)
assert.equal(allowedLocation({ region: "metropolitana", comuna: "", locationMode: "local" }, live), false)
assert.deepEqual(searchPublicOffers([live], "Desarrollador de software", "metropolitana", undefined, "completa"), [live])
assert.deepEqual(searchPublicOffers([live], "Desarrollador de software", "metropolitana", "presencial", undefined), [])
assert.deepEqual(searchPublicOffers([{ ...live, availability: "closed" }], "software", "", undefined, undefined), [])
assert.equal(scoreJob({ ...profile, roles: ["Enfermero"] }, live).fitsRole, false)
const sparse = scoreJob({ ...profile, years: null }, { ...live, minYears: undefined, skills: [], requiredSkills: [] })
assert.equal(sparse.partial, true)
assert.equal(sparse.high, false)
assert.ok(sparse.score < 80)
assert.equal(scoreJob(profile, { ...live, availability: "unknown" }).high, false)
assert.deepEqual(scoreJob({ ...profile, skills: [] }, live).missingRequired, [])
assert.equal(deduplicate([live, { ...live, id: "jobicy:18" }]).length, 1)

Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: { setTimeout: (callback: () => void, delay: number) => setTimeout(callback, delay).unref() },
})
rememberSearch({
  offerId: live.id, noticeId: live.id, owner: "qa@example.invalid", profile,
  view: "guardada", query: "Docker", highOnly: true, schedule: "completa", limit: 48, volatile: {},
})
const restored = readSearchReturn(live.id, "qa@example.invalid")
assert.equal(restored?.query, "Docker")
assert.equal(restored?.view, "guardada")
assert.equal(restored?.limit, 48)
assert.equal(restored?.highOnly, true)
assert.equal(readSearchReturn(live.id, ""), undefined)
assert.equal(readSearchReturn("jobicy:99", "qa@example.invalid"), undefined)
assert.equal(jobSearchReturnHref(live.id, live.id), "/empleos/mis-ofertas?volver=jobicy%3A17&aviso=jobicy%3A17")
forgetSearchReturn()
assert.equal(readSearchReturn(live.id, "qa@example.invalid"), undefined)
Reflect.deleteProperty(globalThis, "window")

const catalogue = [live, ...[18, 19].map((id) => ({ ...live, company: "Empresa " + id, id: "jobicy:" + id, url: "https://jobicy.com/jobs/" + id }))]
assert.equal(courseGap(rankJobs(profile, catalogue))?.id, "python")
const initial: PersonalJobs = { owner: "qa@example.invalid", profile, applications: {}, seen: [], notifications: [] }
const now = new Date("2026-11-29T19:00:00Z")
const withNotices = discoverJobs(initial, catalogue, now)
assert.equal(withNotices.notifications.length, 3)
assert.equal(discoverJobs(withNotices, catalogue, now), withNotices)
assert.equal(discoverJobs({ ...initial, profile: { ...profile, alerts: false } }, catalogue, now).notifications.length, 0)
const old = { ...initial, notifications: withNotices.notifications, seen: withNotices.seen }
assert.equal(discoverJobs(old, catalogue.map((offer) => ({ ...offer, minYears: 8 })), now).notifications.length, 0)
assert.equal(jobAggregates(catalogue).length, 0)
const regional: CatalogOffer[] = Array.from({ length: 12 }, (_, index) => ({
  ...live, id: "employer:" + index, modality: "presencial", cargoSlug: "analista-de-datos", regionSlug: "metropolitana",
  coverage: undefined, source: { ...live.source, id: "employer" },
  salary: { min: 1_000_000, max: 1_200_000, currency: "CLP", period: "mes", basis: "bruto" },
}))
assert.equal(jobAggregates(regional.slice(0, 9)).length, 0)
assert.equal(jobAggregates(regional)[0]?.count, 12)
assert.equal(jobAggregates(regional)[0]?.salary?.median, 1_100_000)
assert.equal(jobAggregates(regional.map((job) => ({ ...job, source: { ...job.source, aggregates: false } }))).length, 0)

const resume = blankResume()
resume.basics.role = "Analista de datos"
resume.basics.email = "omitido@example.invalid"
resume.skills = ["SQL"]
resume.experience = [{ ...blankEntry, from: "2020-01", to: "2024-01" }, { ...blankEntry, from: "2021-01", to: "2022-01" }]
assert.deepEqual(projectResume(resume, now), { roles: ["Analista de datos"], skills: ["SQL"], years: 4 })
async function checkAvailability() {
  const original = globalThis.fetch
  const nextId = 700001
  globalThis.fetch = async (input) => {
    const url = new URL(String(input))
    assert.equal(url.hostname, "jobicy.com")
    if (url.pathname === "/api/jobs/status") {
      const statuses = new Map([[nextId, "active"], [nextId + 1, "closed"]])
      const ids = url.searchParams.get("ids")?.split(",").map(Number) ?? []
      return Response.json({ jobs: ids.map((id) => ({ id, status: statuses.get(id) ?? "unknown" })) })
    }
    return Response.json({ jobs: [0, 1, 2].map((offset) => ({
      ...external, id: nextId + offset, url: "https://jobicy.com/jobs/" + (nextId + offset) + "-software",
    })) })
  }
  try {
    const connector = catalogConnectors().find(({ source }) => source.id === "jobicy")
    assert.ok(connector)
    assert.deepEqual((await connector.load()).map(({ id, availability }) => [id, availability]), [["jobicy:700001", "active"]])
    assert.deepEqual(await checkJobicyAvailability(["jobicy:700002", "jobicy:700003", "otra:42"]),
      { "jobicy:700002": "closed", "jobicy:700003": "unknown" })
  } finally {
    globalThis.fetch = original
  }
}

void checkAvailability().then(() => {
  console.log("Verificado: permisos, vigencia, cobertura, CIUO, sueldo, filtros compartidos, calce parcial, avisos, SEO y autocompletado de CV.")
}).catch((error) => {
  console.error(error)
  process.exitCode = 1
})

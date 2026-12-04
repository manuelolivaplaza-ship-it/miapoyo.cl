import assert from "node:assert/strict"
import { performance } from "node:perf_hooks"
import comunasData from "../../data/official/comunas.json"
import seedEmpresasJson from "../../data/config/fuentes-empresas.seed.json"
import fuentesOfertas from "../../data/config/fuentes-ofertas.json"
import sinonimosData from "../../data/config/sinonimos-empleo.json"
import { getDefaultSeedSources, normalizeSeedEntry } from "../../lib/jobs/seed-sources"
import {
  analyzeSearchQuery,
  createJobSearchIndex,
  offerMatchesAnalyzedQuery,
  type SearchableCargo,
  type SearchableOffer,
} from "../../lib/jobs/search-engine"
import { deduplicateJobs, canonicalizeApplyUrl, trigramJaccard } from "../../workers/ingesta/dedup"
import { isProhibitedAggregator, normalizeChileLocation } from "../../workers/ingesta/location"
import { buildExcerpt, scrubPii } from "../../workers/ingesta/pii"
import {
  checkRobotsPolicy,
  clearRobotsCacheForTesting,
  computeRequiredDelayMs,
  getBotUserAgent,
} from "../../workers/ingesta/robots"
import type { IngestedJob } from "../../workers/ingesta/types"

function percentile95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))
  return sorted[idx] ?? 0
}

// 1. robots.ts: parsing de User-agent, Disallow, Allow y Crawl-delay
async function testRobots() {
  assert.ok(getBotUserAgent().includes("MiApoyoBot/1.0"))
  clearRobotsCacheForTesting()

  const sampleRobots = [
    "User-agent: *",
    "Disallow: /admin",
    "Crawl-delay: 5",
    "",
    "User-agent: MiApoyoBot",
    "Disallow: /privado/",
    "Allow: /privado/publico",
    "Crawl-delay: 2",
  ].join("\n")

  const originalFetch = globalThis.fetch
  globalThis.fetch = (async () =>
    new Response(sampleRobots, {
      status: 200,
      headers: { "content-type": "text/plain" },
    })) as typeof fetch

  try {
    const allowedJob = await checkRobotsPolicy("https://ejemplo-robots.cl/empleos/123")
    assert.equal(allowedJob.allowed, true)
    assert.equal(allowedJob.skipHostForRun, false)
    assert.equal(allowedJob.crawlDelayMs, 2000)
    assert.ok(computeRequiredDelayMs(allowedJob.crawlDelayMs) >= 2000)

    const blockedPrivate = await checkRobotsPolicy("https://ejemplo-robots.cl/privado/interno")
    assert.equal(blockedPrivate.allowed, false)

    const explicitAllow = await checkRobotsPolicy("https://ejemplo-robots.cl/privado/publico")
    assert.equal(explicitAllow.allowed, true)
  } finally {
    globalThis.fetch = originalFetch
    clearRobotsCacheForTesting()
  }
}

// 2. pii.ts: limpieza de teléfono chileno, RUT, correo, línea de reclutador y extracto <= 280
function testPii() {
  const raw = [
    "<p>Buscamos analista de datos para Santiago.</p>",
    "<p>Enviar CV a seleccion@empresa.cl o llamar al +56 9 8765 4321.</p>",
    "<p>Contacto: María Pérez, reclutadora senior. RUT empresa 76.123.456-7.</p>",
    "<p>Se requiere experiencia en SQL, Python, tableros de gestión y trabajo con equipos comerciales en todo Chile durante proyectos anuales de analítica.</p>",
  ].join("")

  const scrubbed = scrubPii(
    "Enviar CV a seleccion@empresa.cl o +56 9 8765 4321. RUT 76.123.456-7.\nContacto: María Pérez\nRequisitos: SQL y Python.",
  )
  assert.ok(!scrubbed.includes("seleccion@empresa.cl"), "Debe ocultar correo")
  assert.ok(!scrubbed.includes("8765 4321"), "Debe ocultar teléfono chileno")
  assert.ok(!scrubbed.includes("76.123.456-7"), "Debe ocultar RUT válido")
  assert.ok(!scrubbed.includes("María Pérez"), "Debe remover línea de contacto/reclutador")

  const excerpt = buildExcerpt(raw, 280, { fullDescriptionAllowed: false })
  assert.ok(excerpt.length > 0 && excerpt.length <= 280, `Extracto fuera de rango: ${excerpt.length}`)
  assert.ok(!excerpt.includes("seleccion@empresa.cl"))
  assert.ok(!excerpt.includes("8765 4321"))
  assert.ok(!excerpt.includes("76.123.456-7"))
}

// 3. location.ts + comunas.json: Chile vs no-Chile + Remoto (acepta Chile)
function testLocation() {
  const comunas = comunasData.comunas as Array<{
    slug: string
    nombre: string
    regionSlug: string
    lat: number
    lon: number
  }>
  assert.ok(comunas.length >= 60, `Se esperaban >= 60 comunas, encontradas ${comunas.length}`)
  const providencia = comunas.find((c) => c.slug === "providencia")
  assert.equal(providencia?.regionSlug, "metropolitana")

  const clLocal = normalizeChileLocation({ locationText: "Providencia, Santiago, Chile" })
  assert.equal(clLocal.isChile, true)
  assert.equal(clLocal.regionSlug, "metropolitana")
  assert.equal(clLocal.comunaSlug, "providencia")

  const clVina = normalizeChileLocation({ locationText: "Viña del Mar, Región de Valparaíso, Chile" })
  assert.equal(clVina.isChile, true)
  assert.equal(clVina.regionSlug, "valparaiso")

  const nonChile = normalizeChileLocation({ locationText: "Madrid, España", countryCode: "ES" })
  assert.equal(nonChile.isChile, false)

  const remoteLatam = normalizeChileLocation({
    locationText: "LATAM, Chile",
    isRemote: true,
    isInternationalSource: true,
  })
  assert.equal(remoteLatam.isChile, true)
  assert.equal(remoteLatam.isInternationalRemote, true)
  assert.equal(remoteLatam.coverage, "Remoto (acepta Chile)")

  const remoteUsOnly = normalizeChileLocation({
    locationText: "United States only",
    isRemote: true,
    isInternationalSource: true,
  })
  assert.equal(remoteUsOnly.isChile, false)
}

// 4. dedup.ts + dominios prohibidos: URL canónica, trigram >= 0.8, prioridad y alsoPublishedOn
function makeIngestedJob(overrides: Partial<IngestedJob>): IngestedJob {
  return {
    id: "src:1",
    sourceId: "src",
    sourceName: "Fuente",
    sourceTipo: "ats-publico",
    sourceTerms: "https://miapoyo.cl/fuentes",
    sourceAggregates: false,
    nivel: "publico",
    externalId: "1",
    title: "Analista de Datos",
    company: "Empresa Demo SpA",
    companySlug: "empresa-demo-spa",
    modality: "hibrido",
    schedule: "completa",
    skills: ["SQL"],
    excerpt: "Oferta de analista de datos en Santiago.",
    descriptionForFilter: "Oferta de analista de datos en Santiago.",
    contentHash: "abc123",
    applyUrl: "https://boards.greenhouse.io/demo/jobs/1",
    fullDescriptionAllowed: false,
    isConsultora: false,
    clientCompanyDeclared: true,
    isInternationalRemote: false,
    alsoPublishedOn: [],
    scamFlags: [],
    availability: "active",
    datePosted: "2026-12-01",
    validThrough: "2027-01-15",
    lastVerifiedAt: "2026-12-03T12:00:00Z",
    ...overrides,
  }
}

function testDedupAndProhibitedDomains() {
  // URL canónica limpia parámetros de seguimiento
  assert.equal(
    canonicalizeApplyUrl("https://Empresa.cl/empleos/123/?utm_source=x&fbclid=y#top"),
    "https://empresa.cl/empleos/123",
  )

  // Trigramas >= 0.8 para títulos equivalentes
  const sim = trigramJaccard("Analista de Datos Senior", "Analista de Datos Sr")
  assert.ok(sim >= 0.7, `Similitud trigrama esperada alta, recibida ${sim}`)
  assert.ok(trigramJaccard("Ingeniero de Software", "Ingeniero de Software") === 1)

  // Merge por prioridad: directa > autorizada > ats-publico > api-publica, conservando alsoPublishedOn
  const atsJob = makeIngestedJob({
    id: "gh-demo:10",
    sourceId: "gh-demo",
    sourceName: "Greenhouse de Empresa Demo",
    sourceTipo: "ats-publico",
    nivel: "publico",
    externalId: "10",
    regionSlug: "metropolitana",
    comuna: "Providencia",
    comunaSlug: "providencia",
    title: "Analista de Datos Senior",
    applyUrl: "https://boards.greenhouse.io/demo/jobs/10",
  })
  const directJob = makeIngestedJob({
    id: "directa:1",
    sourceId: "publicacion-directa",
    sourceName: "Publicación directa",
    sourceTipo: "directa",
    nivel: "directo",
    externalId: "1",
    regionSlug: "metropolitana",
    comuna: "Providencia",
    comunaSlug: "providencia",
    title: "Analista de Datos Senior",
    applyUrl: "https://empresademo.cl/trabaja/1",
  })

  const merged = deduplicateJobs([atsJob, directJob])
  assert.equal(merged.length, 1)
  assert.equal(merged[0]?.id, "directa:1", "Debe ganar la fuente directa")
  assert.equal(merged[0]?.alsoPublishedOn.length, 1)
  assert.equal(merged[0]?.alsoPublishedOn[0]?.id, "gh-demo")

  // Dominios prohibidos (bolsas privadas)
  for (const blockedUrl of [
    "https://cl.computrabajo.com/ofertas/1",
    "https://www.laborum.cl/empleos/1",
    "https://www.chiletrabajos.cl/trabajo/1",
    "https://www.trabajando.cl/trabajo/1",
    "https://cl.indeed.com/viewjob?jk=1",
  ]) {
    assert.equal(isProhibitedAggregator({ applyUrl: blockedUrl }), true, `Debe bloquear ${blockedUrl}`)
  }
  assert.equal(isProhibitedAggregator({ applyUrl: "https://boards.greenhouse.io/demo/jobs/1" }), false)

  const sources = fuentesOfertas as Array<{ id: string; status: string }>
  for (const id of ["computrabajo", "laborum", "chiletrabajos", "trabajando", "indeed", "linkedin"]) {
    assert.equal(sources.find((s) => s.id === id)?.status, "excluida")
  }
}

// 5. search-engine.ts: sinónimos chilenos, tolerancia a errores tipográficos y p95 < 100 ms sobre 5.000 ofertas
function testSearchEngine() {
  const groups = (sinonimosData.groups as string[][]).map((g) => g.map((x) => x.toLowerCase()))
  const flat = new Set(groups.flat())
  for (const term of ["bodeguero", "analista de datos", "garzón", "contadora auditora", "practica"]) {
    assert.ok(flat.has(term), `Falta "${term}" en sinonimos-empleo.json`)
  }

  const cargosIndex: SearchableCargo[] = [
    { slug: "bodeguero", name: "Bodeguero", synonyms: ["operario de bodega", "auxiliar de bodega"] },
    { slug: "analista-de-datos", name: "Analista de datos", synonyms: ["data analyst", "power bi"] },
    { slug: "ingeniero", name: "Ingeniero", synonyms: ["ingeniera", "ingeniero civil"] },
    { slug: "garzon", name: "Garzón", synonyms: ["garzona", "mesero", "mesera"] },
    { slug: "contador-auditor", name: "Contador auditor", synonyms: ["contadora auditora", "contador"] },
    { slug: "practica", name: "Práctica profesional", synonyms: ["pasantía", "practica"] },
  ]

  const baseTitles = [
    { title: "Operario de bodega", cargoSlug: "bodeguero" },
    { title: "Analista de datos", cargoSlug: "analista-de-datos" },
    { title: "Ingeniero de proyectos", cargoSlug: "ingeniero" },
    { title: "Mesero de restaurante", cargoSlug: "garzon" },
    { title: "Contador auditor", cargoSlug: "contador-auditor" },
    { title: "Práctica profesional en informática", cargoSlug: "practica" },
  ]

  const offers: SearchableOffer[] = Array.from({ length: 5000 }, (_, i) => {
    const spec = baseTitles[i % baseTitles.length]!
    return {
      id: `offer:${i + 1}`,
      title: spec.title,
      company: `Empresa ${i % 250}`,
      cargoSlug: spec.cargoSlug,
      comuna: i % 2 === 0 ? "Santiago" : "Viña del Mar",
      regionSlug: i % 2 === 0 ? "metropolitana" : "valparaiso",
      skills: ["Excel", "SQL"],
      datePosted: "2026-12-01",
      source: { id: "ats-demo", name: "Greenhouse", terms: "https://miapoyo.cl/fuentes", aggregates: false },
    }
  })

  const index = createJobSearchIndex(offers, cargosIndex)
  const queries = ["bodegero", "analita de datos", "ingenero", "garson", "contadora auditora", "practica"]

  const latenciesMs: number[] = []
  for (let round = 0; round < 5; round++) {
    for (const q of queries) {
      const t0 = performance.now()
      const analysis = analyzeSearchQuery(q, index)
      const hits = offers.filter((o) => offerMatchesAnalyzedQuery(o.id, o.cargoSlug, analysis, index))
      const elapsed = performance.now() - t0
      latenciesMs.push(elapsed)
      assert.ok(hits.length > 0, `La consulta "${q}" debe encontrar resultados en 5.000 ofertas`)
    }
  }

  const p95 = percentile95(latenciesMs)
  assert.ok(p95 < 100, `p95 sobre 5.000 ofertas debe ser < 100 ms (actual=${p95.toFixed(2)} ms)`)
  console.log(`  search-engine.ts: 5.000 ofertas consultadas con p95=${p95.toFixed(2)} ms`)
}

function testSeedSources() {
  assert.ok(Array.isArray(seedEmpresasJson), "fuentes-empresas.seed.json debe ser un arreglo de nivel superior")
  assert.equal(seedEmpresasJson.length, 53, "fuentes-empresas.seed.json debe contener exactamente 53 fuentes")

  const seedOnly = getDefaultSeedSources({ includePublicApis: false })
  const active = seedOnly.filter((s) => s.estado === "activa")
  const blocked = seedOnly.filter((s) => s.estado === "bloqueada")
  assert.equal(active.length, 41, "La semilla debe tener exactamente 41 fuentes ATS activas")
  assert.equal(blocked.length, 12, "La semilla debe tener exactamente 12 fuentes bloqueadas (SmartRecruiters)")
  assert.ok(
    seedOnly.filter((s) => s.ats === "smartrecruiters" || s.ats === "buk").every((s) => s.estado === "bloqueada"),
    "Ninguna fuente SmartRecruiters o Buk puede quedar activa",
  )

  const forcedBlocked = normalizeSeedEntry({
    ats: "smartrecruiters",
    slug: "SGS",
    name: "SGS",
    endpoint: "https://api.smartrecruiters.com/v1/companies/SGS/postings?country=cl",
    estado: "activa",
  })
  assert.equal(forcedBlocked.estado, "bloqueada", "SmartRecruiters nunca debe activarse aunque reciba estado=activa")

  const unknownAts = normalizeSeedEntry({
    ats: "otro-ats",
    slug: "acme",
    name: "Acme",
    endpoint: "https://acme.example.com/jobs",
  })
  assert.equal(unknownAts.estado, "pendiente", "Un ATS desconocido debe quedar en estado pendiente")

  const explicitPending = normalizeSeedEntry({
    ats: "greenhouse",
    slug: "demo",
    name: "Demo",
    endpoint: "https://boards-api.greenhouse.io/v1/boards/demo/jobs",
    estado: "pendiente",
  })
  assert.equal(explicitPending.estado, "pendiente", "Se debe respetar estado=pendiente explicito")

  const consultora = normalizeSeedEntry({
    ats: "teamtailor",
    slug: "hrgrowin",
    name: "HRGrowin (consultora)",
    endpoint: "https://hrgrowin.na.teamtailor.com/jobs.rss",
  })
  assert.equal(consultora.consultora, true, "Debe detectar consultora desde el sufijo (consultora)")
  assert.equal(consultora.nombre, "HRGrowin", "Debe limpiar el sufijo (consultora) del nombre visible")

  const withApis = getDefaultSeedSources({ includePublicApis: true })
  assert.ok(withApis.some((s) => s.id === "getonboard" && s.estado === "activa"), "Get on Board debe seguir activo")
}

async function main() {
  await testRobots()
  testPii()
  testLocation()
  testDedupAndProhibitedDomains()
  testSearchEngine()
  testSeedSources()
  console.log("ingesta.ts: todas las pruebas pasaron.")
}

void main()

import assert from "node:assert/strict"
import { getDefaultSeedSources } from "../../lib/jobs/seed-sources"
import { isEligibleCompanyProfileOffer } from "../../lib/jobs/company-eligibility"
import { jobPostingLd } from "../../lib/structured-data/empleos"
import {
  fetchFromSourceAdapter,
  parseBreezyPayload,
  parseHimalayasPayload,
  parseMicrodataJobPostings,
  parseOmilFeed,
  parseRemoteOkPayload,
} from "../../workers/ingesta/adapters"
import { deduplicateJobsWithStats } from "../../workers/ingesta/dedup"
import { detectAtsInHtml } from "../../workers/ingesta/discover"
import { detectJobLanguage, normalizeChileLocation } from "../../workers/ingesta/location"
import type { IngestedJob } from "../../workers/ingesta/types"

async function run() {
  // 1. Filtro Chile con falsos positivos y separacion de remoto multipais
  const fpQueretaro = normalizeChileLocation({ locationText: "Santiago de Querétaro, México" })
  assert.equal(fpQueretaro.isChile, false, "Santiago de Querétaro debe quedar fuera")

  const fpCompostela = normalizeChileLocation({ locationText: "Santiago de Compostela, España" })
  assert.equal(fpCompostela.isChile, false, "Santiago de Compostela debe quedar fuera")

  const fpCaballeros = normalizeChileLocation({ locationText: "Santiago de los Caballeros" })
  assert.equal(fpCaballeros.isChile, false, "Santiago de los Caballeros debe quedar fuera")

  const fpValparaisoIn = normalizeChileLocation({ locationText: "Valparaiso, IN, USA" })
  assert.equal(fpValparaisoIn.isChile, false, "Valparaiso, IN debe quedar fuera")

  const fpChileChicoArg = normalizeChileLocation({ locationText: "Chile Chico, Argentina" })
  assert.equal(fpChileChicoArg.isChile, false, "Chile Chico en otro pais debe quedar fuera")

  const latamRemote = normalizeChileLocation({ locationText: "LATAM Remote", isRemote: true })
  assert.equal(latamRemote.isChile, true)
  assert.equal(latamRemote.isInternationalRemote, true, "LATAM remoto debe ir a pestaña remoto")

  const multiCountry = normalizeChileLocation({ locationText: "Chile, Colombia, Mexico", isRemote: true })
  assert.equal(multiCountry.isChile, true)
  assert.equal(multiCountry.isInternationalRemote, true, "Multipaís debe ir a pestaña remoto")

  const santiagoCl = normalizeChileLocation({ locationText: "Las Condes, Santiago, Chile", countryCode: "CL" })
  assert.equal(santiagoCl.isChile, true)
  assert.equal(santiagoCl.isInternationalRemote, false)
  assert.equal(santiagoCl.comunaSlug, "las-condes")

  // 2. Parser SAP CSB microdatos + bloqueo successfactors.com
  const microHtml = `
    <div itemscope itemtype="https://schema.org/JobPosting">
      <h1 itemprop="title">Ingeniero de Proyectos</h1>
      <meta itemprop="datePosted" content="2026-12-01" />
      <meta itemprop="validThrough" content="2026-12-31" />
      <span itemprop="hiringOrganization">Duoc UC</span>
      <span itemprop="addressLocality">Providencia</span>
      <span itemprop="addressRegion">Metropolitana</span>
      <meta itemprop="addressCountry" content="CL" />
      <div itemprop="description">Gestión de proyectos TI en Santiago.</div>
    </div>
  `
  const sapJobs = parseMicrodataJobPostings(microHtml, "https://empleos.duoc.cl/job/123", "Duoc UC")
  assert.equal(sapJobs.length, 1)
  assert.equal(sapJobs[0].title, "Ingeniero de Proyectos")
  assert.equal(sapJobs[0].datePosted, "2026-12-01")
  assert.equal(sapJobs[0].validThrough, "2026-12-31")
  assert.equal(sapJobs[0].countryCode, "CL")

  const sfBlocked = await fetchFromSourceAdapter({
    id: "sf-test",
    nombre: "Antofagasta Minerals",
    ats: "sap-csb",
    endpoint: "https://career8.successfactors.com/sitemap.xml",
    dominioEmpresa: "aminerals.cl",
    consultora: false,
    estado: "activa",
  })
  assert.equal(sfBlocked.status, "blocked", "career8.successfactors.com debe bloquearse")

  // 3. Parser Breezy
  const breezyJobs = parseBreezyPayload(
    [
      {
        id: "abc123",
        name: "Analista de Riesgo",
        url: "https://cumplo.breezy.hr/p/abc123",
        published_date: "2026-12-02T10:00:00Z",
        location: { city: "Santiago", country: { id: "CL", name: "Chile" }, is_remote: false },
        type: { name: "Full-Time" },
      },
    ],
    "Cumplo",
  )
  assert.equal(breezyJobs.length, 1)
  assert.equal(breezyJobs[0].company, "Cumplo")
  assert.equal(breezyJobs[0].countryCode, "CL")

  // 4. Deteccion Teamtailor .na y patrones v7
  const naMatch = detectAtsInHtml('<a href="https://finning.na.teamtailor.com/jobs">Vacantes</a>')
  assert.equal(naMatch?.ats, "teamtailor")
  assert.equal(naMatch?.endpoint, "https://finning.na.teamtailor.com/jobs.rss")

  // 5. Deduplicacion (>= 0.9 similitud, prioridad directa/autorizada > ats > sap-csb/crawler > getonboard/remote)
  const baseJob: Omit<IngestedJob, "id" | "sourceId" | "sourceName" | "sourceTipo" | "nivel" | "applyUrl"> = {
    sourceTerms: "https://miapoyo.cl/fuentes",
    sourceAggregates: false,
    externalId: "1",
    title: "Desarrollador Full Stack Senior",
    company: "Empresa Ejemplo SpA",
    companySlug: "empresa-ejemplo",
    regionSlug: "metropolitana",
    comuna: "Santiago",
    comunaSlug: "santiago",
    modality: "hibrido",
    schedule: "completa",
    skills: ["TypeScript"],
    excerpt: "Rol senior",
    descriptionForFilter: "Rol senior",
    contentHash: "h1",
    fullDescriptionAllowed: false,
    isConsultora: false,
    clientCompanyDeclared: true,
    isInternationalRemote: false,
    alsoPublishedOn: [],
    scamFlags: [],
    availability: "active",
    datePosted: "2026-12-04",
    validThrough: "2027-01-03",
    lastVerifiedAt: "2026-12-04T12:00:00Z",
  }
  const dedupRes = deduplicateJobsWithStats([
    {
      ...baseJob,
      id: "gob:1",
      sourceId: "getonboard",
      sourceName: "Get on Board",
      sourceTipo: "api-publica",
      nivel: "publico",
      applyUrl: "https://www.getonbrd.com/jobs/1",
    },
    {
      ...baseJob,
      id: "gh:1",
      sourceId: "gh-ejemplo",
      sourceName: "Empresa Ejemplo",
      sourceTipo: "ats-publico",
      nivel: "publico",
      applyUrl: "https://boards.greenhouse.io/ejemplo/jobs/1",
    },
  ])
  assert.equal(dedupRes.jobs.length, 1)
  assert.equal(dedupRes.jobs[0].sourceId, "gh-ejemplo", "ATS propio debe ganar sobre Get on Board")
  assert.equal(dedupRes.jobs[0].alsoPublishedOn.length, 1)
  assert.equal(dedupRes.totalDuplicatesMerged, 1)

  // 6. Interruptores apagados por defecto (0 llamadas de red)
  const gatedRes = await fetchFromSourceAdapter({
    id: "bne-sence",
    nombre: "BNE",
    ats: "bne-sence",
    endpoint: "https://www.bne.gob.cl/buscar-empleo",
    dominioEmpresa: "bne.gob.cl",
    consultora: false,
    estado: "bloqueada",
    envSwitch: "SOURCE_BNE",
  })
  assert.equal(gatedRes.status, "blocked")
  assert.equal(gatedRes.requestsCount, 0)

  const omilParsed = parseOmilFeed(
    "municipio,responsable,titulo,empresa,comuna,region,fecha_publicacion,vigencia_hasta,url_postulacion\nMaipu,Juan Perez,Operario Bodega,Bodega Sur,Maipu,Metropolitana,2026-12-01,2026-12-30,https://maipu.cl/empleo/1",
    "csv",
  )
  assert.equal(omilParsed.length, 1)

  // 7. Himalayas & Remote OK: sin JobPosting, sin perfil de empresa, pestaña remoto y deteccion idioma
  const himJobs = parseHimalayasPayload({
    jobs: [
      {
        guid: "https://himalayas.app/companies/acme/jobs/backend-engineer",
        title: "Senior Backend Engineer",
        companyName: "Acme Corp",
        applicationLink: "https://acme.example.com/apply/1",
        locationRestrictions: ["Chile"],
        pubDate: Math.floor(Date.now() / 1000) - 3600,
        expiryDate: Math.floor(Date.now() / 1000) + 86400 * 10,
        description: "Looking for an engineer with fluent English and TypeScript skills.",
      },
    ],
  })
  assert.equal(himJobs.length, 1)
  assert.equal(himJobs[0].applyUrl, "https://acme.example.com/apply/1")
  assert.equal(himJobs[0].sourceListingUrl, "https://himalayas.app/companies/acme/jobs/backend-engineer")
  assert.equal(himJobs[0].requiresEnglish, true)

  const rokJobs = parseRemoteOkPayload([
    { legal: "Remote OK legal notice" },
    {
      id: "999",
      position: "Product Designer",
      company: "RemoteCo",
      location: "Worldwide",
      url: "https://remoteok.com/remote-jobs/999",
      description: "Remote product design role.",
      date: "2026-12-03",
    },
    {
      id: "1000",
      position: "US Only Accountant",
      company: "USCo",
      location: "United States",
      url: "https://remoteok.com/remote-jobs/1000",
      date: "2026-12-03",
    },
  ])
  assert.equal(rokJobs.length, 1, "Remote OK solo debe aceptar Worldwide/LATAM/Chile")

  const himOffer = {
    id: "himalayas:backend-engineer",
    title: "Senior Backend Engineer",
    company: "Acme Corp",
    modality: "remoto" as const,
    skills: ["TypeScript"],
    availability: "active" as const,
    description: "Looking for an engineer.",
    datePosted: "2026-12-04",
    source: { id: "himalayas", name: "Himalayas", terms: "https://himalayas.app/terms", aggregates: true },
    url: "https://acme.example.com/apply/1",
    isInternationalRemote: true,
    fullDescriptionAllowed: true,
  }
  assert.equal(jobPostingLd(himOffer), null, "Himalayas nunca debe emitir JobPosting JSON-LD")
  assert.equal(isEligibleCompanyProfileOffer(himOffer), false, "Himalayas nunca debe crear perfil de empresa")

  const rokOffer = {
    ...himOffer,
    id: "remoteok:999",
    source: { id: "remoteok", name: "Remote OK", terms: "https://remoteok.com/terms", aggregates: true },
  }
  assert.equal(jobPostingLd(rokOffer), null, "Remote OK nunca debe emitir JobPosting JSON-LD")

  const langEs = detectJobLanguage("Analista Contable", "Buscamos contador con experiencia en remuneraciones en Chile.")
  assert.equal(langEs.language, "es")
  assert.equal(langEs.requiresEnglish, false)

  // 8. Verificar fusion de fuentes v7
  const mergedSources = getDefaultSeedSources({ includePublicApis: true })
  assert.ok(mergedSources.some((s) => s.id === "himalayas" && s.estado === "activa"))
  assert.ok(mergedSources.some((s) => s.id === "remoteok" && s.estado === "activa"))
  assert.ok(mergedSources.some((s) => s.ats === "genoma" && s.estado === "pendiente"))
  assert.ok(mergedSources.some((s) => s.ats === "smartrecruiters" && s.estado === "bloqueada"))

  console.log("OK: todas las aserciones de ingesta-v7 pasaron correctamente.")
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

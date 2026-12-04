import assert from "node:assert/strict"
import type { CatalogOffer } from "../../lib/jobs/catalog-model"
import { isEligibleCompanyProfileOffer } from "../../lib/jobs/company-eligibility"
import { formatOfferSeoTitle } from "../../lib/jobs/offer-title"
import { buildSitemapIndexXmlFromOffers } from "../../lib/sitemaps/index"
import { empleos } from "../../lib/sitemaps/segments/empleos"
import { empresasFromOffers } from "../../lib/sitemaps/segments/empresas"

function makeOffer(overrides: Partial<CatalogOffer> = {}): CatalogOffer {
  return {
    id: "ats:1",
    title: "Analista de Datos",
    company: "Empresa Real SpA",
    employerSlug: "empresa-real-spa",
    regionSlug: "metropolitana",
    comuna: "Santiago",
    modality: "hibrido",
    schedule: "completa",
    skills: ["SQL", "Python"],
    description: "Extracto limpio de prueba.",
    datePosted: "2026-12-03",
    validThrough: "2027-01-02",
    source: { id: "greenhouse-demo", name: "Greenhouse", terms: "https://miapoyo.cl/fuentes", aggregates: false },
    url: "https://boards.greenhouse.io/demo/jobs/1",
    availability: "active",
    fullDescriptionAllowed: false,
    ...overrides,
  }
}

function testOfferTitles() {
  const short = formatOfferSeoTitle("Analista de Datos", "Fintual")
  assert.equal(short.pageTitle, "Analista de Datos en Fintual")
  assert.ok(short.fullTitle.length <= 60, `Título demasiado largo: ${short.fullTitle.length}`)

  const longTitle = formatOfferSeoTitle(
    "Ingeniero Senior de Infraestructura Cloud y Observabilidad",
    "BTG Pactual Chile",
  )
  assert.ok(longTitle.fullTitle.length <= 60, `Largo=${longTitle.fullTitle.length}: ${longTitle.fullTitle}`)
  assert.ok(longTitle.pageTitle.includes("BTG Pactual Chile"), "Debe preservar la empresa")
  assert.ok(!longTitle.pageTitle.endsWith(" en"), "Nunca debe terminar en ' en'")
  assert.ok(!longTitle.fullTitle.includes(" en · MiApoyo"), "Nunca debe dejar ' en · MiApoyo'")

  const noCompany = formatOfferSeoTitle("Desarrollador Backend Senior", "")
  assert.equal(noCompany.pageTitle, "Desarrollador Backend Senior")
  assert.ok(!noCompany.pageTitle.includes(" en "))

  const gobPlaceholder = formatOfferSeoTitle("Tech Lead", "Get on Board")
  assert.equal(gobPlaceholder.pageTitle, "Tech Lead")
}

async function testCompanyEligibilityAndSitemap() {
  const gobOffer = makeOffer({
    id: "getonboard:1",
    company: "Get on Board",
    employerSlug: "get-on-board",
    source: { id: "getonboard", name: "Get on Board", terms: "https://www.getonbrd.com/about/tos", aggregates: true },
  })
  assert.equal(isEligibleCompanyProfileOffer(gobOffer), false, "Get on Board no debe tener perfil de empresa")

  const jobicyOffer = makeOffer({
    id: "jobicy:10",
    company: "Acme Corp",
    employerSlug: "acme-corp",
    isInternationalRemote: true,
    source: { id: "jobicy", name: "Jobicy", terms: "https://jobicy.com", aggregates: true },
  })
  assert.equal(isEligibleCompanyProfileOffer(jobicyOffer), false, "Jobicy internacional no debe entrar a empresas")

  const eligibleOffers = [
    ...Array.from({ length: 10 }, (_, idx) =>
      makeOffer({ id: `gh:${idx + 1}`, salary: { min: 1500000 + idx * 50000, currency: "CLP", period: "mes" } }),
    ),
    gobOffer,
    jobicyOffer,
  ]

  const empresaUrls = await empresasFromOffers(eligibleOffers)
  assert.ok(empresaUrls.some((u) => u.path === "/empresas/empresa-real-spa"))
  assert.ok(!empresaUrls.some((u) => u.path.includes("get-on-board")), "sitemap-empresas no debe incluir get-on-board")
  assert.ok(!empresaUrls.some((u) => u.path.includes("acme-corp")), "sitemap-empresas no debe incluir empresas Jobicy")

  const prevIndexing = process.env.MIAPOYO_INDEXING
  process.env.MIAPOYO_INDEXING = "on"
  try {
    const publicEmpleoUrls = empleos()
    assert.ok(
      !publicEmpleoUrls.some((u) => u.path.startsWith("/empleos/aviso/")),
      "Avisos ingestados nivel publico no deben emitirse en sitemap-empleos.xml",
    )

    const indexXml = await buildSitemapIndexXmlFromOffers(eligibleOffers)
    assert.ok(indexXml.includes("sitemap-empresas.xml"), "sitemap.xml debe incluir sitemap-empresas.xml")
  } finally {
    if (prevIndexing === undefined) delete process.env.MIAPOYO_INDEXING
    else process.env.MIAPOYO_INDEXING = prevIndexing
  }
}

async function main() {
  testOfferTitles()
  await testCompanyEligibilityAndSitemap()
  console.log("seo.ts: todas las pruebas pasaron.")
}

void main()

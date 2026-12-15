import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { cargos } from "@/lib/data/official"
import { cargoForTitle } from "@/lib/jobs/catalog-normalize"
import { snapshotConnector } from "@/lib/jobs/connectors"
import { comunaNameBySlug, fullRegionName, humanFacetLinkLabel, isKnownComunaSlug } from "@/lib/seo/facet-labels"
import { computeEmployerConcentration, evaluateHysteresisIndexing, isFacetIndexableSync } from "@/lib/seo/indexing"
import { cargoIndexable } from "@/lib/seo/publicacion"
import { empleosFacetas } from "@/lib/sitemaps/segments/empleos-facetas"
import { empresasFromOffers } from "@/lib/sitemaps/segments/empresas"

async function main() {
  // 1. B1: Regla de concentración > 80% anula histéresis y excluye de sitemap
  const concentrated = Array.from({ length: 20 }, (_, i) => ({
    company: i < 17 ? "Agrosuper" : `Empresa ${i}`,
    employerSlug: i < 17 ? "agrosuper" : `empresa-${i}`,
  }))
  const conc = computeEmployerConcentration(concentrated)
  assert.equal(conc.topEmployer, "agrosuper")
  assert.equal(conc.topCount, 17)
  assert.ok(Math.abs(conc.topShare - 0.85) < 1e-9)
  assert.equal(conc.exceedsMaxShare, true)

  const blockedByConc = evaluateHysteresisIndexing({
    activeCount: 20,
    threshold: 20,
    previouslyIndexed: true,
    lastMetThresholdAt: new Date().toISOString(),
    topEmployerShare: conc.topShare,
  })
  assert.equal(blockedByConc.indexable, false)
  assert.equal(blockedByConc.reason, "employer_concentration")

  const okConc = evaluateHysteresisIndexing({
    activeCount: 20,
    threshold: 20,
    topEmployerShare: 0.8,
  })
  assert.equal(okConc.indexable, true)

  // 2. B2: Normalización de cargos en español e inglés + backfill en snapshot
  const tax = cargos.map((c) => ({ slug: c.slug, name: c.name, synonyms: c.synonyms, ciuoCode: c.ciuo.code }))
  assert.equal(cargoForTitle("Senior Full Stack Software Engineer", tax)?.slug, "desarrollador-de-software")
  assert.equal(cargoForTitle("Desarrollador/a de software", tax)?.slug, "desarrollador-de-software")
  assert.equal(cargoForTitle("Data Engineer", tax)?.slug, "analista-de-datos")
  assert.equal(cargoForTitle("Growth Marketing Manager", tax)?.slug, "especialista-de-marketing")
  assert.equal(cargoForTitle("Technical Project Manager", tax)?.slug, "jefe-de-proyectos")
  assert.equal(cargoForTitle("Product Designer UX/UI", tax)?.slug, "disenador-ux-ui")
  assert.equal(cargoForTitle("Maintenance Technician", tax)?.slug, "tecnico-de-mantenimiento")

  const snapOffers = await snapshotConnector.load()
  assert.ok(snapOffers.length > 500, "Debe cargar el snapshot de avisos")
  const chileActive = snapOffers.filter(
    (o) => o.availability !== "closed" && o.source.id !== "jobicy" && !o.isInternationalRemote,
  )
  const facetUrls = empleosFacetas(chileActive)
  const cargoFacets = facetUrls.filter((u) => /^\/empleos\/[^/]+$/.test(u.path) && !["/empleos/remoto", "/empleos/part-time", "/empleos/sin-experiencia", "/empleos/practica-profesional"].includes(u.path))
  assert.ok(cargoFacets.length > 1, `Se esperaba >1 faceta de cargo indexable, obtenido ${cargoFacets.length}`)
  assert.ok(!facetUrls.some((u) => u.path === "/empleos/region/ohiggins"), "O'Higgins (>80% Agrosuper) no debe estar en el sitemap")
  assert.ok(!facetUrls.some((u) => u.path === "/empleos/comuna/rancagua"), "Rancagua (>80% Agrosuper) no debe estar en el sitemap")
  assert.ok(!facetUrls.some((u) => u.path === "/empleos/comuna/melipilla"), "Melipilla (>80% DuocUC) no debe estar en el sitemap")

  // 3. B3: Histéresis en empresas
  const twoOffers = [
    {
      id: "ats:1",
      title: "Analista",
      company: "Empresa Prueba",
      employerSlug: "empresa-prueba",
      availability: "active" as const,
      datePosted: "2026-12-10",
      url: "https://ejemplo.cl/1",
      description: "Desc",
      skills: [],
      source: { id: "ats-publicos", name: "ATS", terms: "https://miapoyo.cl/fuentes", aggregates: true },
    },
    {
      id: "ats:2",
      title: "Desarrollador",
      company: "Empresa Prueba",
      employerSlug: "empresa-prueba",
      availability: "active" as const,
      datePosted: "2026-12-11",
      url: "https://ejemplo.cl/2",
      description: "Desc",
      skills: [],
      source: { id: "ats-publicos", name: "ATS", terms: "https://miapoyo.cl/fuentes", aggregates: true },
    },
  ]
  assert.equal((await empresasFromOffers(twoOffers)).length, 0)
  const withHyst = new Map([
    [
      "/empresas/empresa-prueba",
      {
        path: "/empresas/empresa-prueba",
        first_above_threshold_at: "2026-12-01T00:00:00Z",
        last_above_threshold_at: new Date().toISOString(),
        currently_indexed: true,
        updated_at: new Date().toISOString(),
      },
    ],
  ])
  assert.equal((await empresasFromOffers(twoOffers, withHyst)).length, 1)
  assert.equal(isFacetIndexableSync("company", 2, { previouslyIndexed: true, lastMetThresholdAt: new Date().toISOString() }), true)

  // 4. B5: Etiquetas humanas sin slugs
  assert.equal(fullRegionName("los-lagos"), "Región de Los Lagos")
  assert.equal(fullRegionName("metropolitana"), "Región Metropolitana")
  assert.equal(fullRegionName("ohiggins"), "Región de O'Higgins")
  assert.equal(comunaNameBySlug("vina-del-mar"), "Viña del Mar")
  assert.equal(isKnownComunaSlug("vina-del-mar"), true)
  assert.equal(isKnownComunaSlug("no-existe-xyz"), false)

  const linkLabel1 = humanFacetLinkLabel("/empleos/region/los-lagos")
  const linkLabel2 = humanFacetLinkLabel("/empleos/comuna/vina-del-mar")
  const linkLabel3 = humanFacetLinkLabel("/empleos/ejecutivo-comercial/metropolitana")
  assert.equal(linkLabel1, "Empleos en la Región de Los Lagos")
  assert.equal(linkLabel2, "Empleos en Viña del Mar")
  assert.equal(linkLabel3, "Ejecutivo/a comercial en Región Metropolitana")
  assert.ok(!linkLabel1.includes(" · ") && !linkLabel2.includes(" · ") && !linkLabel3.includes(" · "))

  // 5. C1 & C2: Occupation noindex y llms.txt sin /carreras
  assert.equal(cargoIndexable("analista-de-datos"), false)
  const llmsSource = fs.readFileSync(path.join(process.cwd(), "app/llms.txt/route.ts"), "utf8")
  assert.ok(!llmsSource.includes("/carreras"), "llms.txt no debe enlazar a /carreras (noindex)")

  console.log("ok  v11 (B1, B2, B3, B5, C1, C2)")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

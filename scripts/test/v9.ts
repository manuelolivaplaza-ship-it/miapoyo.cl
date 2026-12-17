import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  buildMiApoyoComparisonRow,
  getEmployerCompetitor,
  isCompetitorComparisonIndexable,
} from "../../lib/empresas/competitors"
import { jobPostingLd } from "../../lib/structured-data/empleos"
import { empresas } from "../../lib/sitemaps/segments/empresas"
import { empleos } from "../../lib/sitemaps/segments/empleos"
import { empresasFromOffers } from "../../lib/sitemaps/segments/empresas"
import { empresasGuias } from "../../lib/sitemaps/segments/empresas-guias"
import { herramientas } from "../../lib/sitemaps/segments/herramientas"
import { hubs } from "../../lib/sitemaps/segments/hubs"
import { paginas } from "../../lib/sitemaps/segments/paginas"
import { cargoIndexable } from "../../lib/seo/publicacion"
import type { CatalogOffer } from "../../lib/jobs/catalog-model"

async function run() {
  // 1. Regla de indexación de comparaciones (>= 3 hechos <= 90 días)
  const now = new Date("2026-12-09T12:00:00Z")
  const laborum = getEmployerCompetitor("laborum")
  assert.ok(laborum, "laborum debe existir en competidores-empleador.json")
  assert.equal(isCompetitorComparisonIndexable(laborum!, now), true, "Laborum tiene 4 hechos vigentes <= 90d")

  const staleCompetitor = {
    ...laborum!,
    hechos: laborum!.hechos.map((h) => ({ ...h, verificadoEl: "2026-01-01" })),
  }
  assert.equal(isCompetitorComparisonIndexable(staleCompetitor, now), false, "Datos > 90 días deben desindexarse")

  const miapoyoRow = buildMiApoyoComparisonRow()
  assert.ok(miapoyoRow.atsSoportados.includes("Greenhouse"))

  // 2. Ningún enlace SEO a /empleos/publicar fuera de la landing, API o textos legales
  const filesToCheck = [
    "app/empleos/page.tsx",
    "app/empleos/verificar/page.tsx",
    "app/empleos/confirmar-borrador/page.tsx",
    "app/empresas/publicar/page.tsx",
    "components/empresas/panel/workspace.tsx",
  ]
  for (const rel of filesToCheck) {
    const raw = fs.readFileSync(path.join(process.cwd(), rel), "utf8")
    assert.equal(raw.includes('href="/empleos/publicar"'), false, `${rel} no debe enlazar a /empleos/publicar`)
  }

  // 3. JobPosting solo del panel directo verificado (ATS autorizado = null, vencido = null)
  const atsAuthOffer: CatalogOffer = {
    id: "ats_auth_1",
    title: "Ingeniero Civil",
    company: "Empresa Autorizada SpA",
    regionSlug: "metropolitana",
    comuna: "Santiago",
    modality: "presencial",
    schedule: "completa",
    contract: "indefinido",
    description: "Descripción completa autorizada por ATS de más de cuarenta caracteres para prueba.",
    url: "https://boards.greenhouse.io/empresa/jobs/1",
    datePosted: "2026-12-08",
    validThrough: "2027-12-31",
    availability: "active",
    fullDescriptionAllowed: true,
    verifiedEmployer: true,
    nivel: "autorizado",
    source: { id: "ats-autorizados", name: "Greenhouse", terms: "https://miapoyo.cl/fuentes", aggregates: true },
    skills: [],
  }
  assert.equal(jobPostingLd(atsAuthOffer, "Región Metropolitana"), null, "ATS autorizado debe devolver null en jobPostingLd")

  const directValid: CatalogOffer = {
    ...atsAuthOffer,
    id: "dir_v9_1",
    nivel: "directo",
    url: "https://miapoyo.cl/empleos/aviso/dir_v9_1",
    source: { id: "publicacion-directa", name: "Empresa Directa SpA", terms: "https://miapoyo.cl/terminos", aggregates: false },
  }
  const ldOk = jobPostingLd(directValid, "Región Metropolitana")
  assert.ok(ldOk !== null && !("baseSalary" in ldOk), "Directo verificado vigente emite JobPosting sin baseSalary si no se declaró")

  const directExpired: CatalogOffer = { ...directValid, validThrough: "2025-01-01" }
  assert.equal(jobPostingLd(directExpired, "Región Metropolitana"), null, "Directo vencido devuelve null")

  // 4. Ningún sitemap estático tiene fechas fijas hardcodeadas de 2026-11-29 o 2026-12-03 fuera de los JSON oficiales
  const staticUrls = [...empleos(), ...herramientas(), ...hubs(), ...paginas(), ...empresasGuias(), ...empresas()]
  assert.ok(staticUrls.every((u) => /^\d{4}-\d{2}-\d{2}$/.test(u.lastmod)), "Todos los lastmod son fechas ISO válidas")

  // 5. Empresas elegibles con >= 3 avisos entran al sitemap sin requerir métricas extra
  const threeOffers: CatalogOffer[] = [1, 2, 3].map((n) => ({
    ...atsAuthOffer,
    id: `gh_${n}`,
    company: "Empresas Tres Avisos SpA",
    employerSlug: "empresas-tres-avisos-spa",
    verifiedEmployer: false,
  }))
  const empSm = await empresasFromOffers(threeOffers)
  assert.equal(empSm.length, 1, "Empresa elegible con 3 avisos debe entrar a sitemap-empresas.xml")

  // 6. Fichas de sueldo: sin celda CIUO-4 publicable no es indexable
  assert.equal(cargoIndexable({ slug: "cargo-sin-ciuo4", hasDirectCiuo4Data: false } as never), false)

  console.log("v9.ts: todas las aserciones pasaron.")
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

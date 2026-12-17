import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { snapshotConnector } from "@/lib/jobs/connectors"
import { jobPostingLd } from "@/lib/structured-data/empleos"

function assertValidGoogleJobPosting(ld: Record<string, unknown> | null, expectedDirectApply: boolean) {
  assert.ok(ld !== null, "JobPosting JSON-LD no debe ser null")
  assert.equal(ld["@context"], "https://schema.org")
  assert.equal(ld["@type"], "JobPosting")
  assert.ok(typeof ld.title === "string" && ld.title.trim().length > 0, "title requerido")
  assert.ok(typeof ld.description === "string" && ld.description.trim().length >= 40, "description >= 40 chars")
  assert.ok(typeof ld.datePosted === "string" && ld.datePosted.length >= 10, "datePosted requerido")
  assert.ok(typeof ld.validThrough === "string" && ld.validThrough.length >= 10, "validThrough requerido")

  const org = ld.hiringOrganization as Record<string, unknown> | undefined
  assert.ok(org && typeof org.name === "string" && org.name.trim().length > 0, "hiringOrganization.name requerido")

  const hasPlace = Boolean(ld.jobLocation)
  const isTelecommute = ld.jobLocationType === "TELECOMMUTE" && Boolean(ld.applicantLocationRequirements)
  assert.ok(hasPlace || isTelecommute, "Debe tener jobLocation o jobLocationType=TELECOMMUTE + applicantLocationRequirements")

  assert.equal(ld.directApply, expectedDirectApply, `directApply debe ser ${expectedDirectApply}`)
}

async function main() {
  const baseOffer: CatalogOffer = {
    id: "dir_validate_1",
    title: "Ingeniero de Datos Senior",
    company: "Empresa Verificada SpA",
    regionSlug: "metropolitana",
    comuna: "Providencia",
    modality: "presencial",
    schedule: "completa",
    contract: "indefinido",
    description: "Responsable de pipelines ETL, modelado analítico en SQL y gobierno de datos para operaciones en Chile.",
    url: "https://miapoyo.cl/empleos/aviso/miapoyo%3Adir_validate_1",
    datePosted: "2026-12-10",
    validThrough: "2027-12-31",
    availability: "active",
    fullDescriptionAllowed: true,
    verifiedEmployer: true,
    nivel: "directo",
    applyMode: "internal",
    showSalary: true,
    salary: { min: 1800000, max: 2200000, currency: "CLP", period: "mes", basis: "liquido" },
    employerSlug: "empresa-verificada",
    employerWebsite: "https://empresaverificada.cl",
    companyLogoUrl192: "/company-logos/empresa-verificada-192.webp",
    source: { id: "publicacion-directa", name: "Empresa Verificada SpA", terms: "https://miapoyo.cl/terminos", aggregates: false },
    skills: ["SQL"],
  }

  // 1. Oferta directa presencial internal con logo, sameAs y baseSalary
  const ldInternal = jobPostingLd(baseOffer, "Región Metropolitana de Santiago")
  assertValidGoogleJobPosting(ldInternal, true)
  const orgInternal = ldInternal!.hiringOrganization as Record<string, unknown>
  assert.equal(orgInternal.sameAs, "https://empresaverificada.cl/")
  assert.equal(orgInternal.logo, "https://miapoyo.cl/company-logos/empresa-verificada-192.webp")
  assert.ok(ldInternal!.baseSalary, "baseSalary debe emitirse cuando showSalary !== false")
  assert.equal(ldInternal!.url, "https://miapoyo.cl/empleos/aviso/miapoyo%3Adir_validate_1")

  // 2. Oferta directa external -> directApply === false, showSalary=false -> sin baseSalary, sin miapoyo.cl/empresas en sameAs
  const ldExternal = jobPostingLd(
    {
      ...baseOffer,
      id: "dir_validate_2",
      applyMode: "external",
      showSalary: false,
      employerWebsite: "https://miapoyo.cl/empresas/empresa-verificada",
    },
    "Región Metropolitana de Santiago",
    { logoUrl: "https://evil-hotlink.example.com/logo.png", officialWebsite: "https://oficial.cl" },
  )
  assertValidGoogleJobPosting(ldExternal, false)
  const orgExternal = ldExternal!.hiringOrganization as Record<string, unknown>
  assert.equal(orgExternal.sameAs, "https://oficial.cl/")
  assert.equal(orgExternal.logo, undefined, "Logo externo no permitido debe omitirse")
  assert.equal("baseSalary" in ldExternal!, false, "showSalary=false debe omitir baseSalary")

  // 3. Oferta remota directa -> TELECOMMUTE + applicantLocationRequirements
  const ldRemote = jobPostingLd({
    ...baseOffer,
    id: "dir_validate_3",
    modality: "remoto",
    comuna: undefined,
    regionSlug: undefined,
  })
  assertValidGoogleJobPosting(ldRemote, true)
  assert.equal(ldRemote!.jobLocationType, "TELECOMMUTE")

  // 4. Oferta cerrada nunca emite JobPosting
  const ldClosed = jobPostingLd({ ...baseOffer, availability: "closed" }, "Región Metropolitana de Santiago")
  assert.equal(ldClosed, null, "Oferta cerrada nunca debe emitir JobPosting")

  // 5. Snapshot completo: 0 JobPosting en todas las ofertas ingestadas
  const snapOffers = await snapshotConnector.load()
  assert.ok(snapOffers.length > 0, "El snapshot debe contener ofertas")
  for (const offer of snapOffers) {
    assert.equal(jobPostingLd(offer, offer.regionSlug), null, `Oferta ingestada ${offer.id} no debe emitir JobPosting`)
  }

  // 6. Verificación estática: páginas de listado y empresas no importan ni emiten jobPostingLd
  const root = process.cwd()
  const nonJobPostingFiles = [
    "app/empleos/page.tsx",
    "app/empresas/[slug]/page.tsx",
    "components/jobs/facet-page-view.tsx",
  ]
  for (const relPath of nonJobPostingFiles) {
    const content = fs.readFileSync(path.join(root, relPath), "utf8")
    assert.equal(
      content.includes("jobPostingLd"),
      false,
      `${relPath} no debe importar ni emitir jobPostingLd`,
    )
  }

  console.log(`job-posting-validate.ts: OK (${snapOffers.length} ofertas ingestadas verificadas con 0 JobPosting).`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

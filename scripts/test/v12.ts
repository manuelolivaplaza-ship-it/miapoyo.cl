import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import iaConfig from "@/data/config/ia-empleadores.json"
import { evaluateEmployerAutoVerification } from "@/lib/empresas/verification-policy"
import { sanitizeEmployerEventMetadata } from "@/lib/empresas/events"
import { detectAtsFromSourceId, getClaimPreload } from "@/lib/empresas/claim-preload"
import { getEmployerCompetitorsData, getPublishedFacts } from "@/lib/empresas/competitors"
import { deduplicate } from "@/lib/jobs/catalog-normalize"
import { generateQrSvg } from "@/lib/qr"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"

async function main() {
  // 1. E1: 6 casos de verificación automática de empleadores
  const valid = evaluateEmployerAutoVerification({
    rut: "76.123.456-K",
    email: "talento@miapoyo.cl",
    website: "https://miapoyo.cl",
    domainAlreadyUsed: false,
    configOverride: { autoVerify: true },
  })
  // Nota: 76.123.456-K -> calcular DV real: 76.123.456-K puede no ser válido; usamos 76.123.456-2? Mejor usar un RUT válido conocido: 11.111.111-1
  const validReal = evaluateEmployerAutoVerification({
    rut: "11.111.111-1",
    email: "talento@miapoyo.cl",
    website: "https://www.miapoyo.cl",
    domainAlreadyUsed: false,
    configOverride: { autoVerify: true },
  })
  assert.equal(validReal.status, "verified", `Se esperaba verified, obtenido ${validReal.reasonCode}`)
  assert.equal(validReal.rule, "auto_v1")

  const badRut = evaluateEmployerAutoVerification({
    rut: "11.111.111-9",
    email: "talento@miapoyo.cl",
    website: "https://miapoyo.cl",
    domainAlreadyUsed: false,
    configOverride: { autoVerify: true },
  })
  assert.equal(badRut.status, "pending_review")
  assert.equal(badRut.reasonCode, "rut_invalido")

  const freeEmail = evaluateEmployerAutoVerification({
    rut: "11.111.111-1",
    email: "rrhh@gmail.com",
    website: "https://miapoyo.cl",
    domainAlreadyUsed: false,
    configOverride: { autoVerify: true },
  })
  assert.equal(freeEmail.status, "pending_review")
  assert.equal(freeEmail.reasonCode, "correo_gratuito")

  const mismatchDomain = evaluateEmployerAutoVerification({
    rut: "11.111.111-1",
    email: "rrhh@otraempresa.cl",
    website: "https://miapoyo.cl",
    domainAlreadyUsed: false,
    configOverride: { autoVerify: true },
  })
  assert.equal(mismatchDomain.status, "pending_review")
  assert.equal(mismatchDomain.reasonCode, "dominio_distinto_sitio")

  const duplicateDomain = evaluateEmployerAutoVerification({
    rut: "11.111.111-1",
    email: "rrhh@miapoyo.cl",
    website: "https://miapoyo.cl",
    domainAlreadyUsed: true,
    configOverride: { autoVerify: true },
  })
  assert.equal(duplicateDomain.status, "pending_review")
  assert.equal(duplicateDomain.reasonCode, "dominio_ya_registrado")

  const toggleOff = evaluateEmployerAutoVerification({
    rut: "11.111.111-1",
    email: "rrhh@miapoyo.cl",
    website: "https://miapoyo.cl",
    domainAlreadyUsed: false,
    configOverride: { autoVerify: false },
  })
  assert.equal(toggleOff.status, "pending_review")
  assert.equal(toggleOff.reasonCode, "verificacion_manual_activada")
  void valid

  // 2. E3: Sanitización PII en eventos de embudo
  const cleanMeta = sanitizeEmployerEventMetadata({
    email: "secret@empresa.cl",
    rut: "11.111.111-1",
    nombre: "Juan",
    step: "form_start",
    count: 3,
    inlineEmail: "persona@correo.cl",
  })
  assert.deepEqual(cleanMeta, { step: "form_start", count: 3 })

  // 3. E5: Detección de ATS + preload en snapshot + dedup sin duplicados
  assert.deepEqual(detectAtsFromSourceId("greenhouse-cabify"), { provider: "greenhouse", slug: "cabify" })
  assert.deepEqual(detectAtsFromSourceId("lever-fintual"), { provider: "lever", slug: "fintual" })
  assert.deepEqual(detectAtsFromSourceId("ats-teamtailor-arkho"), { provider: "teamtailor", slug: "arkho" })

  const preload = await getClaimPreload("fintual")
  assert.ok(preload && preload.atsProvider === "lever" && preload.atsSlug === "fintual")

  const ingested: CatalogOffer = {
    id: "lever-fintual:123",
    title: "Software Engineer",
    company: "Fintual",
    regionSlug: "metropolitana",
    comuna: "Providencia",
    modality: "hibrido",
    description: "Descripción pública de ejemplo.",
    url: "https://jobs.lever.co/fintual/123",
    datePosted: "2026-12-10",
    availability: "active",
    skills: [],
    source: { id: "lever-fintual", name: "Lever", terms: "https://miapoyo.cl/fuentes", aggregates: true },
  }
  const direct: CatalogOffer = {
    ...ingested,
    id: "miapoyo:dir_123",
    nivel: "directo",
    verifiedEmployer: true,
    fullDescriptionAllowed: true,
    source: { id: "publicacion-directa", name: "Fintual", terms: "https://miapoyo.cl/terminos", aggregates: false },
  }
  const deduped = deduplicate([ingested, direct])
  assert.equal(deduped.length, 1)
  assert.equal(deduped[0]?.id, "miapoyo:dir_123")

  // 4. E6: Competidores con fuente + fecha y llms.txt sin /carreras
  const compData = getEmployerCompetitorsData()
  for (const id of ["linkedin", "getonboard", "computrabajo", "redte", "ulvior", "cazvid", "bne", "laborum", "trabajando", "chiletrabajos"]) {
    const portal = compData.portales.find((p) => p.id === id)
    assert.ok(portal, `Falta competidor ${id} en competidores-empleador.json`)
    const published = getPublishedFacts(portal)
    assert.ok(published.length > 0, `${id} debe tener al menos un hecho publicado`)
    for (const f of published) {
      assert.ok(f.fuente.startsWith("https://"), `${id}.${f.campo} debe tener URL https`)
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(f.verificadoEl), `${id}.${f.campo} debe tener fecha`)
    }
  }
  const llmsRaw = fs.readFileSync(path.join(process.cwd(), "app/llms.txt/route.ts"), "utf8")
  assert.ok(llmsRaw.includes("100 % gratis"))
  assert.ok(!llmsRaw.includes("/carreras"))

  // 5. E8: Configuración de tope USD 0.50/día y PDF 5 MB
  assert.equal(iaConfig.dailyBudgetUsdPerCompany, 0.5)
  assert.equal(iaConfig.maxPdfBytes, 5_242_880)

  // 6. E11: QR SVG válido
  const svg = generateQrSvg("https://miapoyo.cl/e/cabify")
  assert.ok(svg.startsWith("<svg") && svg.includes("<path"))

  console.log("ok  v12 (E1, E3, E5, E6, E8, E11)")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

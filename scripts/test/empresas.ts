import assert from "node:assert/strict"
import JSZip from "jszip"
import { canRole, rolePermissions } from "../../lib/empresas/roles"
import { neutralizeCsvCell, toSafeCsv } from "../../lib/empresas/formula-safe"
import { autoMapBulkHeaders, buildTemplateCsvBuffer, buildTemplateXlsx, parseCsvBufferSafe } from "../../lib/empresas/bulk-import"
import { parseXlsxBufferSafe } from "../../lib/empresas/xlsx-ooxml"
import { isBlockedIp } from "../../lib/security/ssrf"
import { jobPostingLd } from "../../lib/structured-data/empleos"
import { deduplicate } from "../../lib/jobs/catalog-normalize"
import { isTalentSearchEnabled } from "../../lib/empresas/talent"
import { notifyGoogleIndexing } from "../../lib/seo/google-indexing"
import type { CatalogOffer } from "../../lib/jobs/catalog-model"

async function run() {
  // 1. RBAC roles y permisos
  assert.equal(canRole("propietario", "view_audit"), true)
  assert.equal(canRole("administrador", "view_audit"), false)
  assert.equal(canRole("reclutador", "manage_offers"), true)
  assert.equal(canRole("lector", "manage_offers"), false)
  assert.equal(canRole("lector", "view_stats"), true)
  assert.ok(rolePermissions("propietario").includes("manage_team"))

  // 2. Neutralización de fórmulas CSV
  assert.equal(neutralizeCsvCell("=CMD()"), "'=CMD()")
  assert.equal(neutralizeCsvCell("+1+1"), "'+1+1")
  assert.equal(neutralizeCsvCell("-10"), "'-10")
  assert.equal(neutralizeCsvCell("@SUM(A1)"), "'@SUM(A1)")
  const safeCsv = toSafeCsv(["Cargo", "Sueldo"], [["=HYPERLINK()", 800000]])
  assert.match(safeCsv, /'=HYPERLINK\(\)/)

  // 3. Plantilla CSV y parser seguro (incluye ; y BOM + rechazo fórmula y PII)
  const csvTpl = buildTemplateCsvBuffer()
  const parsedTpl = parseCsvBufferSafe(csvTpl)
  assert.ok(parsedTpl.headers.includes("titulo"))
  assert.ok(parsedTpl.rows.length >= 2)

  assert.throws(() => parseCsvBufferSafe(Buffer.from("titulo;descripcion\n=1+1;texto largo de prueba", "utf8")))
  const piiCheck = autoMapBulkHeaders(["titulo", "rut_postulante"])
  assert.equal(piiCheck.rejectedPiiHeader, "rut_postulante")

  // 4. Plantilla XLSX + parser seguro OOXML + rechazo .xlsm/vbaProject.bin y fórmulas <f>
  const xlsxBuf = await buildTemplateXlsx()
  const parsedXlsx = await parseXlsxBufferSafe(xlsxBuf)
  assert.ok(parsedXlsx.headers.includes("titulo"))
  assert.ok(parsedXlsx.rows.length >= 2)

  const macroZip = new JSZip()
  macroZip.file("xl/vbaProject.bin", "fake-macro")
  macroZip.file("xl/worksheets/sheet1.xml", "<worksheet><sheetData/></worksheet>")
  const macroBuf = await macroZip.generateAsync({ type: "nodebuffer" })
  await assert.rejects(() => parseXlsxBufferSafe(macroBuf), /macros/i)

  const formulaZip = new JSZip()
  formulaZip.file("xl/worksheets/sheet1.xml", '<worksheet><sheetData><row r="1"><c r="A1"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>')
  const formulaBuf = await formulaZip.generateAsync({ type: "nodebuffer" })
  await assert.rejects(() => parseXlsxBufferSafe(formulaBuf), /fórmulas/i)

  // 5. SSRF bloqueos IP privados/loopback/metadata/CGNAT/IPv6 ULA
  assert.equal(isBlockedIp("127.0.0.1"), true)
  assert.equal(isBlockedIp("10.0.0.5"), true)
  assert.equal(isBlockedIp("169.254.169.254"), true)
  assert.equal(isBlockedIp("100.64.0.1"), true)
  assert.equal(isBlockedIp("192.168.1.10"), true)
  assert.equal(isBlockedIp("::1"), true)
  assert.equal(isBlockedIp("fc00::1"), true)
  assert.equal(isBlockedIp("::ffff:127.0.0.1"), true)
  assert.equal(isBlockedIp("8.8.8.8"), false)

  // 6. Strict JobPosting JSON-LD: 0 en ingestadas, válido solo en directa verificada
  const baseDirectOffer: CatalogOffer = {
    id: "dir_test_1",
    title: "Analista de Operaciones",
    company: "Empresa Test SpA",
    regionSlug: "metropolitana",
    comuna: "Santiago",
    modality: "presencial",
    schedule: "completa",
    contract: "indefinido",
    description: "Descripción completa y real de al menos cuarenta caracteres para validar JobPosting en MiApoyo.",
    url: "https://miapoyo.cl/empleos/aviso/dir_test_1",
    datePosted: "2026-12-08",
    validThrough: "2027-12-31",
    availability: "active",
    fullDescriptionAllowed: true,
    verifiedEmployer: true,
    nivel: "directo",
    showSalary: false,
    salary: { min: 900000, max: 1100000, currency: "CLP", period: "mes", basis: "liquido" },
    source: { id: "publicacion-directa", name: "Empresa Test SpA", terms: "https://miapoyo.cl/terminos", aggregates: false },
    skills: [],
  }

  const ldDirect = jobPostingLd(baseDirectOffer, "Región Metropolitana")
  assert.ok(ldDirect !== null, "Oferta directa verificada debe emitir JobPosting")
  assert.equal("baseSalary" in (ldDirect ?? {}), false, "showSalary=false debe omitir baseSalary")

  const ldIngested = jobPostingLd(
    {
      ...baseDirectOffer,
      id: "ats_1",
      nivel: "autorizado",
      source: { id: "greenhouse-test", name: "Greenhouse", terms: "https://miapoyo.cl/fuentes", aggregates: true },
    },
    "Región Metropolitana",
  )
  assert.equal(ldIngested, null, "Oferta ingestada nunca debe emitir JobPosting")

  const ldUnverified = jobPostingLd({ ...baseDirectOffer, verifiedEmployer: false }, "Región Metropolitana")
  assert.equal(ldUnverified, null, "Oferta directa de empresa no verificada no debe emitir JobPosting")

  // 7. Dedup prioriza oferta directa sobre ATS
  const atsDup: CatalogOffer = {
    ...baseDirectOffer,
    id: "ats_dup_1",
    nivel: "publico",
    datePosted: "2026-12-09",
    url: "https://boards.greenhouse.io/empresa/jobs/1",
    source: { id: "greenhouse", name: "Greenhouse", terms: "https://miapoyo.cl/fuentes", aggregates: true },
  }
  const deduped = deduplicate([atsDup, baseDirectOffer])
  assert.equal(deduped.length, 1)
  assert.equal(deduped[0]?.id, "dir_test_1", "La oferta directa debe ganar en deduplicación frente a ATS")

  // 8. Talent search encendida por defecto
  delete process.env.TALENT_SEARCH_ENABLED
  assert.equal(isTalentSearchEnabled(), true)
  process.env.TALENT_SEARCH_ENABLED = "off"
  assert.equal(isTalentSearchEnabled(), false)
  delete process.env.TALENT_SEARCH_ENABLED

  // 9. Google Indexing API omitida mientras MIAPOYO_INDEXING !== "on"
  const prevIndexing = process.env.MIAPOYO_INDEXING
  const prevSa = process.env.GOOGLE_INDEXING_SA_JSON
  process.env.MIAPOYO_INDEXING = "off"
  process.env.GOOGLE_INDEXING_SA_JSON = '{"client_email":"test@example.com","private_key":"fake"}'
  const idxRes = await notifyGoogleIndexing("https://miapoyo.cl/empleos/aviso/dir_1", "URL_DELETED")
  assert.deepEqual(idxRes, { ok: false, skipped: true })
  if (prevIndexing === undefined) delete process.env.MIAPOYO_INDEXING
  else process.env.MIAPOYO_INDEXING = prevIndexing
  if (prevSa === undefined) delete process.env.GOOGLE_INDEXING_SA_JSON
  else process.env.GOOGLE_INDEXING_SA_JSON = prevSa

  console.log("empresas.ts: todas las aserciones pasaron.")
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

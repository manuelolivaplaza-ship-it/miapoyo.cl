import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { decryptSecret, encryptSecret } from "../../lib/security/crypto"
import { detectProhibitedDraftContent } from "../../lib/jobs/inbound-draft"
import { cleanZohoManpowerTitle, parseAdpCsv, parseZohoRecruitPortalHtml } from "../../workers/ingesta/adapters"

// 1. Cero referencias a trabajando.c en directorios visibles y portales de enlace
const configFiles = [
  "data/config/empresas-contratando.json",
  "data/config/portales-enlace.json",
]

for (const rel of configFiles) {
  const raw = fs.readFileSync(path.join(process.cwd(), rel), "utf8")
  assert.equal(/trabajando\.c/i.test(raw), false, `${rel} no debe contener trabajando.c`)
}

const v8cRaw = fs.readFileSync(path.join(process.cwd(), "data/config/fuentes-candidatas-v8c.json"), "utf8")
const v8cParsed = JSON.parse(v8cRaw) as {
  fuentes_nuevas?: unknown[]
  descartadas?: unknown[]
}
assert.equal(
  /trabajando\.c/i.test(JSON.stringify(v8cParsed.fuentes_nuevas ?? [])),
  false,
  "fuentes_nuevas de v8c no debe contener trabajando.c",
)

const hiringJson = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "data/config/empresas-contratando.json"), "utf8"),
) as Array<{ nombre: string; url_vacantes: string; estado?: string }>
const visibleCompanies = hiringJson.filter((c) => c.estado !== "oculta")
assert.ok(visibleCompanies.length >= 100, "empresas-contratando.json debe tener >= 100 empresas visibles")

// 2. Zoho Recruit parser y limpieza de código ManpowerGroup
const cleanedTitle = cleanZohoManpowerTitle("Analista Contable Senior - Santiago - Región Metropolitana - S012345")
assert.equal(cleanedTitle.title, "Analista Contable Senior")
assert.match(cleanedTitle.locationText, /Santiago/i)

const sampleZohoHtml = `
<html><body>
  <script type="application/ld+json">
    {"@type":"JobPosting","title":"Ingeniero de Soporte - Providencia - Región Metropolitana - S099881","url":"https://manpowerchile.zohorecruit.com/jobs/Careers/123","jobLocation":{"address":{"addressLocality":"Providencia","addressRegion":"Metropolitana"}}}
  </script>
</body></html>
`
const zohoJobs = parseZohoRecruitPortalHtml(
  sampleZohoHtml,
  "https://manpowerchile.zohorecruit.com/jobs/Careers",
  "ManpowerGroup Chile",
)
assert.equal(zohoJobs.length, 1)
assert.equal(zohoJobs[0]?.title, "Ingeniero de Soporte")

// 3. ADP Servicio Civil CSV parser
const sampleAdpCsv = [
  "Tipo de Cargo,Nivel Jerárquico,Concurso,Ministerio,Servicio,Nombre Cargo,Id Cargo,Fecha Convocatoria,Región del Cargo,Fecha_Actualizacion",
  '"ADP","I Nivel","1234","Ministerio de Hacienda","Servicio de Impuestos Internos","Director Regional Metropolitana","99881","2026-12-01","Región Metropolitana de Santiago","2026-12-08"',
].join("\n")
const adpJobs = parseAdpCsv(sampleAdpCsv)
assert.equal(adpJobs.length, 1)
assert.equal(adpJobs[0]?.title, "Director Regional Metropolitana")
assert.match(adpJobs[0]?.applyUrl ?? "", /empleospublicos\.cl/)
assert.equal(adpJobs[0]?.externalId, "adp-1234")

// 4. Cifrado AES-256-GCM para claves Buk
process.env.ATS_CREDENTIALS_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
const enc = encryptSecret("buk_secret_api_token_123")
assert.notEqual(enc, "buk_secret_api_token_123")
assert.equal(decryptSecret(enc), "buk_secret_api_token_123")

// 5. Rechazo de RUT persona natural en borradores entrantes
const rutCheck = detectProhibitedDraftContent("Busco asistente. Enviar CV a nombre de Juan Perez RUT 11.111.111-1")
assert.equal(rutCheck.rejected, true)

console.log("v8c.ts: todas las aserciones pasaron.")

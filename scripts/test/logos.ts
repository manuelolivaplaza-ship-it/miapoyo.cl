import assert from "node:assert/strict"
import sharp from "sharp"
import {
  companyAvatarPalette,
  companyInitials,
  isOwnLogoUrl,
  toAbsoluteLogoUrl,
} from "../../lib/jobs/company-logo"
import type { CatalogOffer } from "../../lib/jobs/catalog-model"
import { resolveCompanyLogoForOffer, type CompanyLogoDirectory } from "../../lib/jobs/company-logos"
import {
  detectRealImageType,
  MAX_WEBP_192_BYTES,
  MAX_WEBP_96_BYTES,
  normalizeLogoBuffer,
  validateSvgSafe,
} from "../../lib/jobs/logo-processor"
import { jobPostingLd } from "../../lib/structured-data/empleos"

async function run() {
  // 1. Helpers isOwnLogoUrl & toAbsoluteLogoUrl (anti-hotlinking)
  assert.equal(isOwnLogoUrl("/company-logos/fintual-96.webp"), true)
  assert.equal(
    isOwnLogoUrl("https://mubmuglserjblaezekva.supabase.co/storage/v1/object/public/company-logos/fintual-96.webp"),
    true,
  )
  assert.equal(isOwnLogoUrl("https://cdn.evil.com/logo.webp"), false, "Debe rechazar host externo")
  assert.equal(isOwnLogoUrl("https://www.computrabajo.cl/logo.webp"), false, "Debe rechazar portales de empleo")
  assert.equal(isOwnLogoUrl("http://miapoyo.cl/company-logos/a.webp"), false, "Debe rechazar HTTP plano")
  assert.equal(isOwnLogoUrl("/company-logos/../secret.webp"), false, "Debe rechazar path traversal")
  assert.equal(isOwnLogoUrl("data:image/png;base64,AAA"), false, "Debe rechazar data URI")
  assert.equal(
    toAbsoluteLogoUrl("/company-logos/fintual-192.webp", "https://miapoyo.cl"),
    "https://miapoyo.cl/company-logos/fintual-192.webp",
  )
  assert.equal(toAbsoluteLogoUrl("https://external.com/a.webp", "https://miapoyo.cl"), null)

  // 2. Paleta e iniciales consistentes
  assert.equal(companyInitials("Fintual"), "FI")
  assert.equal(companyInitials("BTG Pactual Chile"), "BP")
  assert.equal(companyInitials(""), "EM")
  const p1 = companyAvatarPalette("Fintual")
  const p2 = companyAvatarPalette("Fintual")
  assert.deepEqual(p1, p2)

  // 3. Validación de SVG seguro vs malicioso
  assert.equal(validateSvgSafe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#121210"/></svg>').safe, true)
  assert.equal(validateSvgSafe('<svg><script>alert(1)</script></svg>').safe, false)
  assert.equal(validateSvgSafe('<svg onload="alert(1)"><rect width="10" height="10"/></svg>').safe, false)
  assert.equal(validateSvgSafe('<svg><foreignObject><body>x</body></foreignObject></svg>').safe, false)
  assert.equal(validateSvgSafe('<svg><a href="javascript:alert(1)"><rect width="10" height="10"/></a></svg>').safe, false)
  assert.equal(validateSvgSafe('<svg><image href="https://evil.com/track.png"/></svg>').safe, false)

  // 4. normalizeLogoBuffer: PNG, JPEG, WebP, SVG válido y logo horizontal sin recorte
  const pngHorizontal = await sharp({
    create: { width: 240, height: 80, channels: 4, background: { r: 20, g: 90, b: 200, alpha: 1 } },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 120, height: 40, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
        })
          .png()
          .toBuffer(),
        left: 60,
        top: 20,
      },
    ])
    .png()
    .toBuffer()
  assert.equal(detectRealImageType(pngHorizontal), "png")
  const resPng = await normalizeLogoBuffer(pngHorizontal)
  assert.equal(resPng.ok, true, "PNG horizontal válido debe normalizarse")
  if (resPng.ok) {
    assert.ok(resPng.bytes96 <= MAX_WEBP_96_BYTES, `96x96 excede 15 KB: ${resPng.bytes96}`)
    assert.ok(resPng.bytes192 <= MAX_WEBP_192_BYTES, `192x192 excede 30 KB: ${resPng.bytes192}`)
    const meta96 = await sharp(resPng.webp96).metadata()
    const meta192 = await sharp(resPng.webp192).metadata()
    assert.equal(meta96.width, 96)
    assert.equal(meta96.height, 96)
    assert.equal(meta96.format, "webp")
    assert.equal(meta192.width, 192)
    assert.equal(meta192.height, 192)
  }

  const jpgValid = await sharp({
    create: { width: 120, height: 120, channels: 3, background: { r: 220, g: 40, b: 40 } },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 60, height: 60, channels: 3, background: { r: 20, g: 20, b: 20 } },
        })
          .png()
          .toBuffer(),
        left: 30,
        top: 30,
      },
    ])
    .jpeg()
    .toBuffer()
  const resJpg = await normalizeLogoBuffer(jpgValid)
  assert.equal(resJpg.ok, true)

  const webpValid = await sharp(jpgValid).webp().toBuffer()
  const resWebp = await normalizeLogoBuffer(webpValid)
  assert.equal(resWebp.ok, true)

  const svgValid = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="16" fill="#0c6aa8"/><circle cx="50" cy="50" r="20" fill="#ffffff"/></svg>',
  )
  const resSvg = await normalizeLogoBuffer(svgValid)
  assert.equal(resSvg.ok, true)

  // 5. Rechazos de seguridad y calidad en normalizeLogoBuffer
  const tinyPng = await sharp({
    create: { width: 16, height: 16, channels: 4, background: { r: 10, g: 10, b: 10, alpha: 1 } },
  })
    .png()
    .toBuffer()
  const resTiny = await normalizeLogoBuffer(tinyPng)
  assert.equal(resTiny.ok, false, "Imagen < 32px debe rechazarse")

  const spoofed = Buffer.from("<html><body>not a png</body></html>", "utf8")
  assert.equal((await normalizeLogoBuffer(spoofed)).ok, false, "Archivo falsificado debe rechazarse")

  const oversized = Buffer.alloc(2 * 1024 * 1024 + 10, 0x41)
  assert.equal((await normalizeLogoBuffer(oversized)).ok, false, "Archivo > 2MB debe rechazarse")

  const whiteOnTransparent = await sharp({
    create: { width: 80, height: 80, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 40, height: 40, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
        })
          .png()
          .toBuffer(),
        left: 20,
        top: 20,
      },
    ])
    .png()
    .toBuffer()
  const resInvisible = await normalizeLogoBuffer(whiteOnTransparent, {
    rejectInvisibleWhiteOnTransparent: true,
  })
  assert.equal(resInvisible.ok, false, "Logo blanco sobre transparente debe rechazarse en ingesta automática")

  // 6. Resolución en runtime: Remote OK nunca muestra logo, opt-out de dominio excluye logo
  const dir: CompanyLogoDirectory = {
    logosBySlug: new Map([
      ["acme", { url96: "/company-logos/acme-96.webp", url192: "/company-logos/acme-192.webp", source: "official-site" }],
      ["excluded-co", { url96: "/company-logos/excluded-co-96.webp", url192: "/company-logos/excluded-co-192.webp", source: "ats-api" }],
    ]),
    excludedSlugs: new Set(["excluded-co"]),
    excludedDomains: new Set(["optout-logo.cl"]),
  }

  assert.equal(
    resolveCompanyLogoForOffer(
      {
        company: "Acme",
        employerSlug: "acme",
        url: "https://remoteok.com/jobs/1",
        source: { id: "remoteok", name: "Remote OK", terms: "https://remoteok.com/terms", aggregates: true },
      },
      dir,
    ),
    null,
    "Remote OK nunca debe mostrar logo",
  )

  assert.equal(
    resolveCompanyLogoForOffer(
      {
        company: "Acme",
        employerSlug: "acme",
        url: "https://jobs.optout-logo.cl/1",
        source: { id: "crawler-test", name: "Acme", terms: "https://miapoyo.cl/fuentes", aggregates: true },
      },
      dir,
    ),
    null,
    "Dominio con opt-out de logo debe caer a monograma",
  )

  assert.equal(
    resolveCompanyLogoForOffer(
      {
        company: "Excluded Co",
        employerSlug: "excluded-co",
        url: "https://boards.greenhouse.io/excluded/jobs/1",
        source: { id: "greenhouse-excluded", name: "Excluded Co", terms: "https://miapoyo.cl/fuentes", aggregates: true },
      },
      dir,
    ),
    null,
  )

  // 7. JobPosting sigue siendo null en avisos ingeridos (solo directo verificado)
  const ingestedOffer: CatalogOffer = {
    id: "getonboard:123",
    title: "Ingeniero de Datos",
    company: "Acme",
    employerSlug: "acme",
    regionSlug: "metropolitana",
    comuna: "Santiago",
    modality: "hibrido",
    schedule: "completa",
    skills: ["SQL"],
    description: "Descripción de prueba con más de cuarenta caracteres para validar regla de JobPosting.",
    datePosted: "2026-12-12",
    validThrough: "2027-01-12",
    availability: "active",
    fullDescriptionAllowed: false,
    verifiedEmployer: false,
    url: "https://www.getonbrd.com/jobs/123",
    source: { id: "getonboard", name: "Get on Board", terms: "https://www.getonbrd.com/about/tos", aggregates: true },
    companyLogoUrl: "/company-logos/acme-96.webp",
    companyLogoUrl192: "/company-logos/acme-192.webp",
  }
  assert.equal(jobPostingLd(ingestedOffer, "Región Metropolitana"), null)

  console.log("logos.ts: todas las pruebas pasaron.")
}

void run()

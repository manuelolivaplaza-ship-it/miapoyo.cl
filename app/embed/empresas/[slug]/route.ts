import { NextResponse } from "next/server"
import { loadSearchCatalogWithoutConnection } from "@/lib/jobs/catalog"
import { catalogScheduleLabels, contractLabels, type CatalogOffer } from "@/lib/jobs/catalog-model"
import { isEligibleCompanyProfileOffer, resolveCompanyProfileSlug } from "@/lib/jobs/company-eligibility"
import { siteConfig } from "@/lib/site"

const SLUG_RE = /^[a-z0-9-]+$/

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const MODALITY_LABELS: Record<string, string> = {
  presencial: "Presencial",
  hibrido: "Híbrido",
  remoto: "Remoto",
}

const CSS = `
*{box-sizing:border-box}
body{margin:0;padding:16px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;background:#fff}
h1{margin:0;font-size:18px;line-height:1.25;font-weight:600}
.sub{margin:4px 0 16px;color:#525252;font-size:13px}
ul{list-style:none;margin:0;padding:0}
li{margin:0 0 10px;padding:12px;border:1px solid #e5e5e5;border-radius:10px}
.title{display:block;font-size:14px;font-weight:600;color:#111;text-decoration:none}
.title:hover{text-decoration:underline;text-underline-offset:2px}
.meta{margin-top:4px;font-size:12px;color:#525252}
.empty{margin:12px 0;padding:14px;border:1px dashed #d4d4d4;border-radius:10px;color:#525252;font-size:13px}
footer{margin-top:16px;padding-top:12px;border-top:1px solid #e5e5e5;font-size:12px;color:#525252;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
a{color:#111;text-decoration:underline;text-underline-offset:2px}
a:focus-visible{outline:2px solid #111;outline-offset:2px}
.credit{font-size:13px;font-weight:600}
`

function formatOfferMeta(offer: CatalogOffer): string {
  const parts: string[] = []
  if (offer.modality === "remoto") {
    parts.push("Remoto")
  } else {
    if (offer.comuna) parts.push(offer.comuna)
    if (offer.modality && MODALITY_LABELS[offer.modality]) parts.push(MODALITY_LABELS[offer.modality])
  }
  if (offer.schedule && offer.schedule in catalogScheduleLabels) {
    parts.push(catalogScheduleLabels[offer.schedule])
  }
  if (offer.contract && offer.contract in contractLabels) {
    parts.push(contractLabels[offer.contract])
  }
  return parts.join(" · ")
}

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params
  if (!slug || !SLUG_RE.test(slug)) {
    return new NextResponse("Empresa no encontrada.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } })
  }

  const catalog = await loadSearchCatalogWithoutConnection()
  const offers = catalog.offers
    .filter((o) => isEligibleCompanyProfileOffer(o) && resolveCompanyProfileSlug(o) === slug)
    .slice(0, 20)

  const companyName = offers[0]?.company?.trim() || slug
  const companyUrl = `${siteConfig.url}/empresas/${slug}`

  const listHtml =
    offers.length === 0
      ? `<p class="empty">No hay vacantes activas en este momento.</p>`
      : `<ul>${offers
          .map((offer) => {
            const href = `${siteConfig.url}/empleos/aviso/${encodeURIComponent(offer.id)}`
            const meta = formatOfferMeta(offer)
            return `<li><a class="title" href="${esc(href)}" target="_blank" rel="noopener">${esc(offer.title)}</a>${meta ? `<div class="meta">${esc(meta)}</div>` : ""}</li>`
          })
          .join("")}</ul>`

  const html = `<!doctype html>
<html lang="es-CL">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Empleos en ${esc(companyName)} · MiApoyo</title>
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="${esc(companyUrl)}">
<style>${CSS}</style>
</head>
<body>
<article>
<h1>Empleos en ${esc(companyName)}</h1>
<p class="sub">${offers.length === 1 ? "1 vacante activa" : `${offers.length} vacantes activas`}</p>
${listHtml}
<footer>
<a class="credit" href="${esc(companyUrl)}" target="_blank" rel="noopener">Ver ficha completa en MiApoyo.cl</a>
<span>Postula directo y gratis</span>
</footer>
</article>
</body>
</html>
`

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, follow",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  })
}

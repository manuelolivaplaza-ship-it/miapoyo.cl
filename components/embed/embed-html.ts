import type { ChartData } from "@/content/indice/datos"
import { LICENSE } from "@/content/indice/ediciones"
import { siteConfig } from "@/lib/site"
import { embedOriginPath } from "./charts"

// HTML mínimo para /embed/[chart]: sin header, footer, JS ni analítica. Se sirve desde un
// route handler para que el layout raíz del sitio no se renderice dentro del iframe.

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const CSS = `
*{box-sizing:border-box}
body{margin:0;padding:16px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;background:#fff}
h1{margin:0;font-size:18px;line-height:1.25;font-weight:600}
.sub{margin:4px 0 16px;color:#525252}
ol{list-style:none;margin:0;padding:0}
li{margin:0 0 10px}
.row{display:flex;justify-content:space-between;gap:12px}
.v{font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}
svg{display:block;width:100%;height:8px;margin-top:3px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
footer{margin-top:16px;padding-top:12px;border-top:1px solid #e5e5e5;font-size:12px;color:#525252}
footer p{margin:0 0 6px}
a{color:#111;text-decoration:underline;text-underline-offset:2px}
a:focus-visible{outline:2px solid #111;outline-offset:2px}
.credit{font-size:13px;font-weight:600}
`

export function embedHtml(chart: ChartData): string {
  const origin = `${siteConfig.url}${embedOriginPath}`
  const max = Math.max(...chart.rows.map((r) => r.value), 1)
  const { note } = chart

  const bars = chart.rows
    .map((r) => {
      const pct = Math.max(1, Math.round((r.value / max) * 1000) / 10)
      return `<li><div class="row"><span>${esc(r.label)}</span><span class="v">${esc(r.display)}</span></div><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="8" fill="#e5e5e5"/><rect width="${pct}" height="8" fill="#111"/></svg></li>`
    })
    .join("")

  const table = chart.rows
    .map((r) => `<tr><th scope="row">${esc(r.label)}</th><td>${esc(r.display)}</td></tr>`)
    .join("")

  return `<!doctype html>
<html lang="es-CL">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(chart.title)} · MiApoyo</title>
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="${esc(origin)}">
<style>${CSS}</style>
</head>
<body>
<article>
<h1>${esc(chart.title)}</h1>
<p class="sub">${esc(chart.description)}</p>
<ol aria-hidden="true">${bars}</ol>
<table class="sr"><caption>${esc(chart.title)}</caption><thead><tr><th scope="col">Categoría</th><th scope="col">Valor</th></tr></thead><tbody>${table}</tbody></table>
<footer>
<p>Datos de <a href="${esc(note.sourceUrl)}" target="_blank" rel="noopener">${esc(note.sourceName)}</a>. ${esc(note.series)}. Periodo: ${esc(note.period)}. Descargado el ${esc(chart.updatedLabel)}.</p>
<p>Datos y gráfico bajo licencia <a href="${esc(LICENSE.url)}" target="_blank" rel="noopener">${esc(LICENSE.name)}</a>.</p>
<p><a class="credit" href="${esc(origin)}" target="_blank" rel="noopener">Fuente: MiApoyo.cl</a></p>
</footer>
</article>
</body>
</html>
`
}

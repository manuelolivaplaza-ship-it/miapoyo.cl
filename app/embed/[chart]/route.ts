import { embedChartIds, isEmbedChart } from "@/components/embed/charts"
import { embedHtml } from "@/components/embed/embed-html"
import { chartData } from "@/content/indice/datos"

// Gráficos insertables (iframe). Estático: se genera al construir.
// Es un route handler y no una página para que el layout raíz (header, footer, GA) no entre al iframe.
// noindex por meta y por cabecera X-Robots-Tag (ver next.config.ts); canonical a la página de origen.

export function generateStaticParams() {
  return embedChartIds.map((chart) => ({ chart }))
}

export async function GET(_request: Request, ctx: RouteContext<"/embed/[chart]">) {
  const { chart } = await ctx.params
  if (!isEmbedChart(chart)) return new Response("Gráfico no encontrado", { status: 404 })
  return new Response(embedHtml(chartData(chart)), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, follow",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  })
}

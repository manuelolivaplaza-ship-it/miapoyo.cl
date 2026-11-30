import { ImageResponse } from "next/og"
import { embedChartIds, isEmbedChart } from "@/components/embed/charts"
import { chartData } from "@/content/indice/datos"
import { LICENSE } from "@/content/indice/ediciones"
import { siteConfig } from "@/lib/site"

// PNG de cada gráfico para prensa: /prensa/graficos/{grafico}.png. Se genera una vez al construir.
// Incluye fuente, periodo, licencia y crédito «Fuente: MiApoyo.cl».

export function generateStaticParams() {
  return embedChartIds.map((chart) => ({ chart: `${chart}.png` }))
}

const ROW = 38

export async function GET(_request: Request, ctx: RouteContext<"/prensa/graficos/[chart]">) {
  const { chart: param } = await ctx.params
  const id = param.replace(/\.png$/, "")
  if (!param.endsWith(".png") || !isEmbedChart(id)) return new Response("Gráfico no encontrado", { status: 404 })

  const data = chartData(id)
  const max = Math.max(...data.rows.map((r) => r.value), 1)
  const labelW = id === "sueldos-grupos" ? 520 : 240
  const barMax = 1200 - 2 * 64 - labelW - 150
  const height = 250 + data.rows.length * ROW

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          color: "#111111",
          padding: "48px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, fontWeight: 600 }}>{data.title}</div>
        <div style={{ display: "flex", fontSize: 24, color: "#555555", marginTop: 6, marginBottom: 24 }}>
          {data.description}
        </div>
        {data.rows.map((r) => (
          <div key={r.label} style={{ display: "flex", alignItems: "center", height: ROW, fontSize: 22 }}>
            <div style={{ display: "flex", width: labelW }}>{r.label}</div>
            <div style={{ display: "flex", width: barMax, height: 18, background: "#e5e5e5" }}>
              <div style={{ display: "flex", width: Math.max(4, (r.value / max) * barMax), height: 18, background: "#111111" }} />
            </div>
            <div style={{ display: "flex", width: 150, justifyContent: "flex-end", fontWeight: 600 }}>{r.display}</div>
          </div>
        ))}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
            borderTop: "2px solid #e5e5e5",
            paddingTop: 16,
            fontSize: 18,
            color: "#555555",
          }}
        >
          <div style={{ display: "flex" }}>
            {`Datos de ${data.note.sourceName}. Periodo: ${data.note.period}. Licencia ${LICENSE.name}.`}
          </div>
          <div style={{ display: "flex", color: "#111111", fontWeight: 600, marginTop: 4 }}>
            {`Fuente: MiApoyo.cl (${siteConfig.domain})`}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height },
  )
}

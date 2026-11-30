import { ImageResponse } from "next/og"

// Imagen Open Graph dinámica: /og?title=...&kicker=...
// Misma paleta del sitio: blanco, negro y gris.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const title = (searchParams.get("title") ?? "Empleo, sueldos y orientación laboral en Chile").slice(0, 110)
  const kicker = searchParams.get("kicker")?.slice(0, 60)

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          color: "#111111",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 600 }}>
          <span>Mi</span>
          <span style={{ background: "#111111", color: "#ffffff", padding: "0 8px", borderRadius: 6 }}>Apoyo</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {kicker ? <div style={{ fontSize: 30, color: "#555555" }}>{kicker}</div> : null}
          <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.08, letterSpacing: -2, maxWidth: 1000 }}>
            {title}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 26,
            color: "#555555",
            borderTop: "2px solid #e5e5e5",
            paddingTop: 24,
          }}
        >
          <span>miapoyo.cl</span>
          <span>Una iniciativa de ProgramBI</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}

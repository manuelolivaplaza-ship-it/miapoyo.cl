import { ImageResponse } from "next/og"

export const ogSize = { width: 1200, height: 630 }

interface OgCardProps {
  kicker: string
  title: string
  /** Cifra principal (mediana). null si no hay dato: la imagen no muestra cifras. */
  figure: string | null
  range: string | null
  footnote: string
  levelBadge?: string
}

/** Imagen OG de las fichas de sueldo. Solo negro, grises y blanco. Se genera al construir. */
export function salaryOgImage({ kicker, title, figure, range, footnote, levelBadge }: OgCardProps) {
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
          padding: "64px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 600 }}>
            <span>Mi</span>
            <span style={{ background: "#111111", color: "#ffffff", padding: "0 8px", borderRadius: 6 }}>Apoyo</span>
          </div>
          {levelBadge ? (
            <div
              style={{
                display: "flex",
                fontSize: 22,
                fontWeight: 500,
                color: "#111111",
                background: "#f4f4f5",
                border: "1px solid #d4d4d8",
                padding: "8px 18px",
                borderRadius: 999,
              }}
            >
              {levelBadge}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 28, color: "#555555" }}>{kicker}</div>
          <div style={{ fontSize: 60, fontWeight: 600, lineHeight: 1.08, letterSpacing: -2, maxWidth: 1040 }}>{title}</div>
          {figure ? (
            <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 8 }}>
              <span style={{ background: "#111111", color: "#ffffff", fontSize: 72, fontWeight: 600, padding: "0 16px", borderRadius: 8 }}>
                {figure}
              </span>
              {range ? <span style={{ fontSize: 30, color: "#555555" }}>{range}</span> : null}
            </div>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 24,
            color: "#555555",
            borderTop: "2px solid #e5e5e5",
            paddingTop: 20,
          }}
        >
          <span>{footnote}</span>
          <span>miapoyo.cl</span>
        </div>
      </div>
    ),
    ogSize,
  )
}

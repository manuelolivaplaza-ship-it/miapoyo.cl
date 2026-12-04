"use client"

import { ArrowUpDownIcon, MapPinIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"

interface RegionMapItem {
  slug: string
  name: string
  count: number
}

interface JobMapProps {
  regions: { slug: string; name: string }[]
  countsByRegion: Record<string, number>
  remoteCount: number
  selectedRegion: string
  onSelectRegion: (regionSlug: string) => void
}

// Geometría simplificada norte-sur de las 16 regiones de Chile para coropleta ligera sin dependencias pesadas.
const CHILE_REGION_PATHS: { slug: string; code: string; d: string; labelX: number; labelY: number }[] = [
  { slug: "arica-y-parinacota", code: "XV", d: "M 92,14 L 122,12 L 128,36 L 94,38 Z", labelX: 110, labelY: 27 },
  { slug: "tarapaca", code: "I", d: "M 94,40 L 128,38 L 130,68 L 92,70 Z", labelX: 110, labelY: 55 },
  { slug: "antofagasta", code: "II", d: "M 88,72 L 132,70 L 138,118 L 84,120 Z", labelX: 110, labelY: 96 },
  { slug: "atacama", code: "III", d: "M 84,122 L 134,120 L 130,162 L 80,162 Z", labelX: 106, labelY: 142 },
  { slug: "coquimbo", code: "IV", d: "M 80,164 L 128,164 L 124,200 L 76,200 Z", labelX: 102, labelY: 183 },
  { slug: "valparaiso", code: "V", d: "M 74,202 L 116,202 L 114,228 L 72,228 Z", labelX: 94, labelY: 216 },
  { slug: "metropolitana", code: "RM", d: "M 86,230 L 124,230 L 124,254 L 86,254 Z", labelX: 105, labelY: 244 },
  { slug: "ohiggins", code: "VI", d: "M 74,256 L 120,256 L 118,280 L 72,280 Z", labelX: 96, labelY: 269 },
  { slug: "maule", code: "VII", d: "M 70,282 L 118,282 L 114,310 L 68,310 Z", labelX: 94, labelY: 297 },
  { slug: "nuble", code: "XVI", d: "M 68,312 L 112,312 L 110,332 L 66,332 Z", labelX: 89, labelY: 324 },
  { slug: "biobio", code: "VIII", d: "M 64,334 L 110,334 L 106,364 L 62,364 Z", labelX: 86, labelY: 350 },
  { slug: "araucania", code: "IX", d: "M 66,366 L 110,366 L 106,398 L 64,398 Z", labelX: 87, labelY: 383 },
  { slug: "los-rios", code: "XIV", d: "M 64,400 L 104,400 L 102,424 L 62,424 Z", labelX: 83, labelY: 413 },
  { slug: "los-lagos", code: "X", d: "M 58,426 L 104,426 L 98,472 L 54,472 Z", labelX: 80, labelY: 450 },
  { slug: "aysen", code: "XI", d: "M 54,474 L 98,474 L 92,538 L 48,538 Z", labelX: 74, labelY: 506 },
  { slug: "magallanes", code: "XII", d: "M 48,540 L 106,540 L 118,608 L 58,610 Z", labelX: 82, labelY: 576 },
]

function formatCountLabel(count: number, detailed: boolean): string {
  if (count === 0) return "0"
  if (detailed && count > 0 && count < 3) return "1-2"
  return count.toLocaleString("es-CL")
}

function choroplethFill(count: number, maxCount: number, isSelected: boolean): string {
  if (isSelected) return "#111111"
  if (count === 0) return "#f4f4f5"
  const ratio = maxCount > 0 ? count / maxCount : 0
  if (ratio > 0.6) return "#27272a"
  if (ratio > 0.3) return "#52525b"
  if (ratio > 0.1) return "#a1a1aa"
  return "#d4d4d8"
}

export function JobMap({
  regions,
  countsByRegion,
  remoteCount,
  selectedRegion,
  onSelectRegion,
}: JobMapProps) {
  const [detailedZoom, setDetailedZoom] = useState(false)
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<"orden" | "avisos" | "nombre">("avisos")
  const [sortDesc, setSortDesc] = useState(true)

  const regionNameMap = useMemo(() => new Map(regions.map((r) => [r.slug, r.name])), [regions])

  const items: RegionMapItem[] = useMemo(
    () =>
      CHILE_REGION_PATHS.map((r) => ({
        slug: r.slug,
        name: regionNameMap.get(r.slug) ?? r.slug,
        count: countsByRegion[r.slug] ?? 0,
      })),
    [regionNameMap, countsByRegion],
  )

  const maxCount = useMemo(() => Math.max(0, ...items.map((i) => i.count)), [items])

  const sortedItems = useMemo(() => {
    const copy = [...items]
    if (sortBy === "avisos") {
      copy.sort((a, b) => (sortDesc ? b.count - a.count : a.count - b.count))
    } else if (sortBy === "nombre") {
      copy.sort((a, b) =>
        sortDesc ? b.name.localeCompare(a.name, "es-CL") : a.name.localeCompare(b.name, "es-CL"),
      )
    }
    return copy
  }, [items, sortBy, sortDesc])

  const hoveredItem = hoveredSlug ? items.find((i) => i.slug === hoveredSlug) : null

  return (
    <section
      aria-label="Mapa de avisos por región en Chile"
      className="grid gap-6 rounded-2xl border border-black/[0.1] bg-background p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
    >
      {/* Columna izquierda: SVG Coropleta */}
      <div className="flex flex-col items-center gap-3">
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Coropleta regional</h2>
            <p className="text-xs text-muted-foreground">
              Haz clic en una región para filtrar los avisos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDetailedZoom((z) => !z)}
            aria-pressed={detailedZoom}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-3 text-xs font-medium text-foreground hover:bg-muted/60"
          >
            {detailedZoom ? (
              <>
                <ZoomOutIcon className="size-3.5" aria-hidden="true" />
                <span>Vista general</span>
              </>
            ) : (
              <>
                <ZoomInIcon className="size-3.5" aria-hidden="true" />
                <span>Detalle (&lt; 3)</span>
              </>
            )}
          </button>
        </div>

        <div className="relative flex w-full items-center justify-center rounded-xl border border-black/[0.08] bg-muted/20 p-4">
          <svg
            viewBox="0 0 200 625"
            role="img"
            aria-label="Mapa simplificado de las 16 regiones de Chile"
            className={cn("h-auto w-full transition-transform", detailedZoom ? "max-w-[230px]" : "max-w-[190px]")}
          >
            {CHILE_REGION_PATHS.map((region) => {
              const count = countsByRegion[region.slug] ?? 0
              const isSelected = selectedRegion === region.slug
              const fill = choroplethFill(count, maxCount, isSelected)
              const name = regionNameMap.get(region.slug) ?? region.slug
              const darkBg = isSelected || (maxCount > 0 && count / maxCount > 0.3)

              return (
                <g
                  key={region.slug}
                  role="button"
                  tabIndex={0}
                  aria-label={`${name}: ${formatCountLabel(count, detailedZoom)} avisos`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectRegion(isSelected ? "" : region.slug)}
                  onMouseEnter={() => setHoveredSlug(region.slug)}
                  onMouseLeave={() => setHoveredSlug(null)}
                  onFocus={() => setHoveredSlug(region.slug)}
                  onBlur={() => setHoveredSlug(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onSelectRegion(isSelected ? "" : region.slug)
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <path
                    d={region.d}
                    fill={fill}
                    stroke={isSelected ? "#000000" : "#ffffff"}
                    strokeWidth={isSelected ? 2 : 1.2}
                    className="transition-colors hover:opacity-85"
                  />
                  <text
                    x={region.labelX}
                    y={region.labelY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={detailedZoom ? 8.5 : 8}
                    fontWeight={isSelected ? 700 : 500}
                    fill={darkBg ? "#ffffff" : "#18181b"}
                    pointerEvents="none"
                  >
                    {detailedZoom ? formatCountLabel(count, true) : region.code}
                  </text>
                </g>
              )
            })}
          </svg>

          {hoveredItem && (
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-lg border border-black/[0.12] bg-background/95 px-3 py-2 text-xs shadow-sm">
              <span className="font-semibold text-foreground">{hoveredItem.name}:</span>{" "}
              <span className="tabular-nums text-muted-foreground">
                {formatCountLabel(hoveredItem.count, detailedZoom)} avisos
              </span>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Además hay{" "}
          <span className="font-semibold text-foreground">{remoteCount.toLocaleString("es-CL")}</span>{" "}
          avisos remotos disponibles desde cualquier región.
        </p>
      </div>

      {/* Columna derecha: Tabla accesible y ordenable */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Avisos por región (16 regiones)</h3>
          {selectedRegion && (
            <button
              type="button"
              onClick={() => onSelectRegion("")}
              className="min-h-8 rounded-full border border-black/[0.12] px-3 text-xs font-medium text-foreground hover:bg-muted/60"
            >
              Ver todo Chile
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-black/[0.09]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-black/[0.08] bg-muted/40 text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortBy === "nombre") setSortDesc((d) => !d)
                      else {
                        setSortBy("nombre")
                        setSortDesc(false)
                      }
                    }}
                    className="inline-flex min-h-7 items-center gap-1 hover:text-foreground"
                  >
                    <span>Región</span>
                    <ArrowUpDownIcon className="size-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortBy === "avisos") setSortDesc((d) => !d)
                      else {
                        setSortBy("avisos")
                        setSortDesc(true)
                      }
                    }}
                    className="inline-flex min-h-7 items-center gap-1 hover:text-foreground"
                  >
                    <span>Avisos</span>
                    <ArrowUpDownIcon className="size-3" aria-hidden="true" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {sortedItems.map((item) => {
                const active = selectedRegion === item.slug
                return (
                  <tr
                    key={item.slug}
                    className={cn(
                      "transition-colors",
                      active ? "bg-foreground text-background" : "hover:bg-muted/40",
                    )}
                  >
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => onSelectRegion(active ? "" : item.slug)}
                        className="flex min-h-7 w-full items-center gap-2 text-left font-medium"
                      >
                        <MapPinIcon className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                        <span>{item.name}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCountLabel(item.count, detailedZoom)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

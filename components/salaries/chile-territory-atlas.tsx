"use client"

import { ArrowUpRightIcon, CompassIcon } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useMemo, useState } from "react"
import { formatCLP, formatCLPShort } from "@/lib/format"
import { cn } from "@/lib/utils"

export type Macrozone = "norte" | "centro" | "sur"

export interface TerritoryRegionRow {
  slug: string
  name: string
  officialName: string
  macrozone: Macrozone
  p25: number | null
  p50: number | null
  p75: number | null
  unemploymentRate: number | null
}

const MACROZONE_LABELS: Record<Macrozone, string> = {
  norte: "Norte",
  centro: "Zona Central",
  sur: "Sur y Austral",
}

export function ChileTerritoryAtlas({
  regions,
  nationalMedian,
  noData,
}: {
  regions: TerritoryRegionRow[]
  nationalMedian: number | null
  noData: ReactNode
}) {
  const [zone, setZone] = useState<"todas" | Macrozone>("todas")
  const [sortBy, setSortBy] = useState<"geografico" | "sueldo">("geografico")

  const filtered = useMemo(() => {
    const base = zone === "todas" ? regions : regions.filter((r) => r.macrozone === zone)
    if (sortBy === "geografico") return base
    return [...base].sort((a, b) => (b.p50 ?? -1) - (a.p50 ?? -1))
  }, [regions, sortBy, zone])

  const maxMedian = useMemo(
    () => Math.max(nationalMedian ?? 1, ...regions.map((r) => r.p50 ?? 0)) * 1.12,
    [nationalMedian, regions],
  )

  return (
    <div className="overflow-hidden rounded-[1.75rem] bg-background shadow-[0_1px_2px_rgb(16_24_40/0.04)]">
      {/* Barra interactiva de filtro por macrozona y ordenamiento */}
      <div className="flex flex-col gap-3 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="no-scrollbar flex flex-wrap items-center gap-1.5 max-md:relative max-md:flex-nowrap max-md:overflow-x-auto" role="group" aria-label="Filtrar por macrozona">
          {(
            [
              ["todas", "De Arica a Magallanes (16)"],
              ["norte", "Norte (5)"],
              ["centro", "Centro (5)"],
              ["sur", "Sur y Austral (6)"],
            ] as const
          ).map(([id, label]) => {
            const active = zone === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setZone(id)}
                className={cn(
                  "inline-flex min-h-8.5 items-center rounded-full border px-3.5 text-xs font-medium transition-colors max-md:min-h-11 max-md:shrink-0 max-md:whitespace-nowrap",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                )}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-black/[0.09] bg-background p-1" role="group" aria-label="Ordenar regiones">
          {(
            [
              ["geografico", "Norte a Sur"],
              ["sueldo", "Mayor mediana"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={sortBy === id}
              onClick={() => setSortBy(id)}
              className={cn(
                "rounded-lg px-3 py-1 text-xs font-medium transition-colors",
                sortBy === id ? "bg-[#F2F2F0] font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {nationalMedian !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
          <span className="inline-flex items-center gap-1.5">
            <CompassIcon className="size-3.5 text-foreground" aria-hidden="true" />
            Línea punteada: mediana nacional de Chile (<strong className="font-semibold text-foreground tabular-nums">{formatCLP(nationalMedian)}</strong>)
          </span>
          <span>Haz clic en cualquier región para abrir su ficha completa</span>
        </div>
      )}

      {/* Grilla comparativa longitudinal */}
      <ul className="grid divide-y divide-black/[0.06] md:grid-cols-2 md:divide-x">
        {filtered.map((reg) => {
          const delta =
            reg.p50 !== null && nationalMedian !== null && nationalMedian > 0
              ? Math.round(((reg.p50 - nationalMedian) / nationalMedian) * 100)
              : null

          return (
            <li key={reg.slug} className="transition-colors hover:bg-[#FAFAFA]">
              <Link
                href={`/sueldos/region/${reg.slug}`}
                prefetch={false}
                aria-label={`Sueldos en ${reg.officialName}`}
                className="group flex h-full flex-col justify-between gap-3 p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[0.6875rem] font-medium text-muted-foreground">
                      {MACROZONE_LABELS[reg.macrozone]}
                    </span>
                    <h3 className="mt-0.5 text-base font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">
                      {reg.name}
                    </h3>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {delta !== null && (
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[0.6875rem] font-semibold tabular-nums",
                          delta > 0
                            ? "bg-foreground text-background"
                            : delta === 0
                              ? "bg-muted text-foreground"
                              : "border border-black/[0.08] bg-[#FAFAFA] text-muted-foreground",
                        )}
                      >
                        {delta > 0 ? `+${delta}%` : `${delta}%`} vs país
                      </span>
                    )}
                    <ArrowUpRightIcon
                      className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Barra longitudinal frente a la mediana nacional */}
                <div className="space-y-1.5">
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                    {reg.p50 !== null && (
                      <span
                        className={cn(
                          "absolute inset-y-0 left-0 rounded-full transition-all",
                          delta !== null && delta >= 0 ? "bg-foreground" : "bg-foreground/55",
                        )}
                        style={{ width: `${Math.min(98, (reg.p50 / maxMedian) * 100)}%` }}
                      />
                    )}
                    {nationalMedian !== null && (
                      <span
                        className="absolute inset-y-0 border-l-2 border-dashed border-background mix-blend-difference"
                        style={{ left: `${(nationalMedian / maxMedian) * 100}%` }}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-muted-foreground">Mediana: </span>
                      <strong className="text-sm font-bold text-foreground">
                        {reg.p50 !== null ? formatCLP(reg.p50) : noData}
                      </strong>
                      {reg.p25 !== null && reg.p75 !== null && (
                        <span className="ml-1.5 text-[0.6875rem] text-muted-foreground">
                          ({formatCLPShort(reg.p25)} a {formatCLPShort(reg.p75)})
                        </span>
                      )}
                    </div>

                    {reg.unemploymentRate !== null && (
                      <span className="text-[0.6875rem] text-muted-foreground">
                        Desocupación: <strong className="font-medium text-foreground">{reg.unemploymentRate.toFixed(1).replace(".", ",")}%</strong>
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

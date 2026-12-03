"use client"

import { ArrowRightIcon, ChevronDownIcon, UsersIcon } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useMemo, useState } from "react"
import { formatCLP, formatCLPShort, formatNumber } from "@/lib/format"
import type { SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"
import {
  salaryMetricLabels,
  SalaryMetricPicker,
  SalaryRegionFilter,
  type SalaryGroup,
  type SalaryMetric,
  type SalaryStats,
} from "./explorer-filters"

export function SalaryComparison({
  groups,
  regions,
  totals,
  noData,
}: {
  groups: SalaryGroup[]
  regions: SearchRegion[]
  totals: Record<string, SalaryStats>
  noData: ReactNode
}) {
  const [region, setRegion] = useState("nacional")
  const [metric, setMetric] = useState<SalaryMetric>("p50")
  const [expandedCode, setExpandedCode] = useState<string | null>("2")

  const regionName = regions.find(({ slug }) => slug === region)?.name ?? "Todo Chile"
  const isRegional = region !== "nacional"
  const total = totals[region]
  const nationalTotal = totals.nacional

  const rows = useMemo(
    () =>
      groups
        .map((group) => {
          const stats = group.byRegion[region]
          const natStats = group.byRegion.nacional
          return {
            ...group,
            stats,
            value: stats?.[metric] ?? null,
            national: natStats?.[metric] ?? null,
          }
        })
        .sort((a, b) => (b.value ?? -1) - (a.value ?? -1)),
    [groups, metric, region],
  )

  // Eje máximo considerando P90/P75/media para dibujar bigotes y cajas reales
  const axisMax = useMemo(() => {
    let highest = 2_500_000
    for (const r of rows) {
      const candidates = [r.value ?? 0, r.national ?? 0, r.stats?.p75 ?? 0, r.stats?.p90 ?? 0]
      for (const c of candidates) {
        if (c > highest) highest = c
      }
    }
    return Math.ceil((highest * 1.08) / 500_000) * 500_000
  }, [rows])

  const ticks = useMemo(() => {
    const step = axisMax > 4_000_000 ? 1_000_000 : 500_000
    const list: number[] = []
    for (let t = 0; t <= axisMax; t += step) list.push(t)
    return list
  }, [axisMax])

  const pct = (v: number) => `${Math.min(99, Math.max(0, (v / axisMax) * 100))}%`
  const showValue = (v: number | null | undefined) => (v == null ? noData : formatCLP(v))

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background shadow-[0_20px_48px_-34px_rgb(0_0_0/0.15)]">
      {/* Controles superiores */}
      <div className="flex flex-col gap-4 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <div className="w-full sm:max-w-72">
          <SalaryRegionFilter
            value={region}
            regions={regions}
            onChange={setRegion}
            totalsByRegion={totals}
            label="Región a observar"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden items-center gap-3 text-xs text-muted-foreground md:flex" aria-hidden="true">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-6 rounded-full bg-foreground/22" />
              Mitad central (P25 a P75)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-1 rounded-full bg-foreground" />
              {salaryMetricLabels[metric]}
            </span>
            {isRegional && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3.5 border-l-2 border-dashed border-foreground/55" />
                Referencia Chile
              </span>
            )}
          </div>
          <SalaryMetricPicker metric={metric} onChange={setMetric} />
        </div>
      </div>

      {/* Cinta de referencia general de personas ocupadas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-4 py-3 text-xs sm:px-6 sm:text-sm">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-muted-foreground">Total de personas ocupadas en {regionName}:</span>
          <strong className="font-bold text-foreground tabular-nums">{showValue(total?.[metric])}</strong>
          {total?.p25 != null && total?.p75 != null && (
            <span className="text-xs text-muted-foreground tabular-nums">
              (mitad central de {formatCLPShort(total.p25)} a {formatCLPShort(total.p75)})
            </span>
          )}
        </div>
        {isRegional && nationalTotal?.[metric] != null && (
          <span className="text-xs text-muted-foreground tabular-nums">
            Nacional Chile: <strong className="font-semibold text-foreground">{formatCLP(nationalTotal[metric]!)}</strong>
          </span>
        )}
      </div>

      {/* Observatorio de distribución (Caja y bigotes P10 - P25 - P50 - P75 - P90) */}
      <figure className="p-4 sm:p-6">
        <figcaption className="sr-only" aria-live="polite">
          Distribución de {salaryMetricLabels[metric].toLowerCase()} y rangos salariales por gran grupo ocupacional en {regionName}
        </figcaption>

        {/* Eje numérico en escritorio */}
        <div className="mb-2 hidden grid-cols-[15.5rem_minmax(0,1fr)_8.5rem] gap-5 px-2 text-[0.6875rem] text-muted-foreground lg:grid" aria-hidden="true">
          <span>Haz clic en un grupo para ver sus cargos</span>
          <span className="relative h-4">
            {ticks.map((t) => (
              <span
                key={t}
                className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
                style={{ left: pct(t) }}
              >
                {t === 0 ? "$0" : formatCLPShort(t)}
              </span>
            ))}
          </span>
          <span className="text-right">{salaryMetricLabels[metric]}</span>
        </div>

        <ol aria-label="Grupos ocupacionales ordenados por sueldo" className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
          {rows.map((row) => {
            const isOpen = expandedCode === row.code
            const p10 = row.stats?.p10 ?? null
            const p25 = row.stats?.p25 ?? null
            const p75 = row.stats?.p75 ?? null
            const p90 = row.stats?.p90 ?? null
            const hasBox = p25 !== null && p75 !== null && p75 > p25
            const hasWhisker = p10 !== null && p90 !== null && p90 > p10

            return (
              <li key={row.code} className="transition-colors hover:bg-[#FAFAFA]/80">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedCode(isOpen ? null : row.code)}
                  className="grid w-full items-center gap-x-5 gap-y-2.5 px-2 py-4 text-left lg:grid-cols-[15.5rem_minmax(0,1fr)_8.5rem]"
                >
                  {/* Nombre del grupo */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <span className="truncate">{row.shortName}</span>
                        <ChevronDownIcon
                          className={cn(
                            "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                            isOpen && "rotate-180 text-foreground",
                          )}
                          aria-hidden="true"
                        />
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {row.cargoSamples.length > 0
                          ? `${row.cargoSamples.length} fichas de cargo`
                          : `Grupo CIUO ${row.code}`}
                      </p>
                    </div>
                    <span className="text-right text-sm font-bold tabular-nums lg:hidden">
                      {showValue(row.value)}
                    </span>
                  </div>

                  {/* Gráfico horizontal de bigotes y rango central */}
                  <div className="relative h-8 w-full" aria-hidden="true">
                    {ticks.map((t) => (
                      <span
                        key={t}
                        className="absolute inset-y-0 hidden border-l border-black/[0.05] lg:block"
                        style={{ left: pct(t) }}
                      />
                    ))}
                    <span className="absolute top-1/2 h-px w-full -translate-y-1/2 bg-black/[0.07]" />

                    {/* Bigote externo P10 - P90 cuando es publicable */}
                    {hasWhisker && (
                      <span
                        className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-foreground/25"
                        style={{
                          left: pct(p10!),
                          width: `calc(${pct(p90!)} - ${pct(p10!)})`,
                        }}
                      />
                    )}

                    {/* Caja de la mitad central P25 - P75 */}
                    {hasBox ? (
                      <span
                        className="absolute top-1/2 h-3.5 -translate-y-1/2 rounded-full bg-foreground/20"
                        style={{
                          left: pct(p25!),
                          width: `calc(${pct(p75!)} - ${pct(p25!)})`,
                        }}
                      />
                    ) : row.value !== null ? (
                      <span
                        className="absolute top-1/2 left-0 h-2.5 -translate-y-1/2 rounded-r-full bg-foreground/15"
                        style={{ width: pct(row.value) }}
                      />
                    ) : null}

                    {/* Marca punteada nacional al mirar una región */}
                    {isRegional && row.national !== null && (
                      <span
                        className="absolute top-1/2 h-5 -translate-x-1/2 -translate-y-1/2 border-l-2 border-dashed border-foreground/55"
                        style={{ left: pct(row.national) }}
                      />
                    )}

                    {/* Marcador principal (Mediana o Promedio) */}
                    {row.value !== null && (
                      <span
                        className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow-2xs"
                        style={{ left: pct(row.value) }}
                      />
                    )}
                  </div>

                  {/* Cifra derecha */}
                  <div className="hidden text-right tabular-nums lg:block">
                    <p className="text-base font-bold tracking-tight text-foreground">
                      {showValue(row.value)}
                    </p>
                    {hasBox && (
                      <p className="text-[0.6875rem] text-muted-foreground">
                        {formatCLPShort(p25!)} a {formatCLPShort(p75!)}
                      </p>
                    )}
                  </div>
                </button>

                {/* Panel desplegable con percentiles completos + cargos reales del grupo */}
                {isOpen && (
                  <div className="mb-3 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{row.name}</p>
                        <span className="rounded-md border border-black/[0.08] bg-background px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                          Dato del grupo INE ESI
                        </span>
                        <Link
                          href={`/sueldos/grupo/${row.code}`}
                          className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                        >
                          Ver página del grupo
                        </Link>
                      </div>
                      {row.employedCount !== null && region === "nacional" && (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground tabular-nums">
                          <UsersIcon className="size-3.5" aria-hidden="true" />
                          {formatNumber(Math.round(row.employedCount))} personas ocupadas en Chile (INE ENE)
                        </span>
                      )}
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
                      {(
                        [
                          ["P10 (piso)", row.stats?.p10],
                          ["P25", row.stats?.p25],
                          ["Mediana (P50)", row.stats?.p50],
                          ["P75", row.stats?.p75],
                          ["P90 (tramo alto)", row.stats?.p90],
                        ] as const
                      ).map(([lbl, val]) => (
                        <div key={lbl} className="rounded-lg border border-black/[0.06] bg-background p-2.5">
                          <dt className="text-[0.6875rem] text-muted-foreground">{lbl}</dt>
                          <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                            {val != null ? formatCLP(val) : "Sin muestra"}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    {row.cargoSamples.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-xs text-muted-foreground">Cargos de este grupo:</span>
                        {row.cargoSamples.map((c) => (
                          <Link
                            key={c.slug}
                            href={`/sueldos/${c.slug}`}
                            className="inline-flex min-h-7.5 items-center gap-1 rounded-lg border border-black/[0.08] bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                          >
                            {c.name}
                            <ArrowRightIcon className="size-3" aria-hidden="true" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </figure>
    </div>
  )
}

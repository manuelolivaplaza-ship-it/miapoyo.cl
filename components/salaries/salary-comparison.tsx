"use client"

import { ChevronDownIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { DataBar } from "@/components/unemployment/data-bar"
import { formatCLP } from "@/lib/format"
import type { SearchRegion } from "@/lib/salary-search"
import { salaryMetricLabels, SalaryMetricPicker, SalaryRegionFilter, type SalaryGroup, type SalaryMetric, type SalaryStats } from "./explorer-filters"

export function SalaryComparison({ groups, regions, totals, noData }: {
  groups: SalaryGroup[]
  regions: SearchRegion[]
  totals: Record<string, SalaryStats>
  noData: ReactNode
}) {
  const [region, setRegion] = useState("nacional")
  const [metric, setMetric] = useState<SalaryMetric>("p50")
  const regionName = regions.find(({ slug }) => slug === region)!.name
  const isRegional = region !== "nacional"
  const total = totals[region]
  const nationalTotal = totals.nacional
  const rows = groups.map(({ code, name, shortName, byRegion }) => ({
    code,
    name,
    shortName,
    stats: byRegion[region],
    value: byRegion[region]?.[metric] ?? null,
    national: byRegion.nacional?.[metric] ?? null,
  })).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
  const max = Math.max(1, ...rows.map(({ value, national }) => Math.max(value ?? 0, national ?? 0)))
  const chartTitle = `${salaryMetricLabels[metric]} por grupo · ${regionName}`
  const tableRows = [{ code: "total", name: "Total de personas ocupadas", stats: total }, ...rows]
  const showValue = (value: number | null | undefined) => value == null ? noData : formatCLP(value)
  const showRange = (stats: SalaryStats | undefined) =>
    stats?.p25 != null && stats.p75 != null ? `${formatCLP(stats.p25)} a ${formatCLP(stats.p75)}` : noData

  return (
    <div className="rounded-2xl border bg-background sm:rounded-[1.5rem]">
      <div className="grid items-end gap-4 border-b p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6">
        <div className="w-full sm:max-w-64">
          <SalaryRegionFilter value={region} regions={regions} onChange={setRegion} />
        </div>
        <SalaryMetricPicker metric={metric} onChange={setMetric} />
      </div>

      <figure className="p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <figcaption className="text-base font-semibold sm:text-lg" aria-live="polite">{chartTitle}</figcaption>
          {isRegional && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-4 border-l border-dashed border-foreground" aria-hidden="true" /> Valor nacional de cada grupo
            </p>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg bg-muted px-3.5 py-3 text-sm sm:px-4">
          <span className="text-muted-foreground">Total de personas ocupadas</span>
          <span className="font-semibold tabular-nums">{showValue(total?.[metric])}</span>
          {isRegional && <span className="text-muted-foreground">Chile {showValue(nationalTotal?.[metric])}</span>}
        </div>
        <ol aria-label="Grupos ordenados por sueldo" className="mt-5 grid gap-4 sm:gap-3.5">
          {rows.map(({ code, shortName, name, value, national }) => (
            <li key={code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_8rem] sm:gap-x-5">
              <span className="text-sm font-medium" title={name}>{shortName}</span>
              <span className="text-right text-sm font-medium tabular-nums sm:col-start-3 sm:row-start-1">
                {showValue(value)}
                {isRegional && national != null && <span className="block text-xs font-normal text-muted-foreground">Chile {formatCLP(national)}</span>}
              </span>
              <DataBar
                value={value}
                max={max}
                reference={isRegional ? national : null}
                highlighted
                className="col-span-2 h-4 bg-muted sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:h-5"
              />
            </li>
          ))}
        </ol>
      </figure>

      <details className="group border-t">
        <summary className="flex min-h-13 list-none items-center justify-between gap-3 rounded-b-2xl px-4 py-3 font-medium transition-colors hover:bg-muted/65 sm:px-6 [&::-webkit-details-marker]:hidden">
          Ver mediana, promedio y rango típico
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-4 pb-5 sm:px-6">
          <p className="mb-3 text-sm text-muted-foreground">El rango típico abarca a la mitad central de las personas ocupadas, entre los percentiles 25 y 75.</p>
          <ul aria-label={`Detalle de sueldos en ${regionName}`} className="divide-y rounded-lg border sm:hidden">
            {tableRows.map(({ code, name, stats }) => (
              <li key={code} className="p-3">
                <h3 className="text-sm font-semibold">{name}</h3>
                <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm tabular-nums">
                  <div>
                    <dt className="text-xs text-muted-foreground">Mediana</dt>
                    <dd className="mt-0.5">{showValue(stats?.p50)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Promedio</dt>
                    <dd className="mt-0.5">{showValue(stats?.media)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">Rango típico</dt>
                    <dd className="mt-0.5">{showRange(stats)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div tabIndex={0} role="region" aria-label={`Tabla de sueldos en ${regionName}`} className="hidden overflow-x-auto rounded-lg border sm:block">
            <table className="w-full min-w-[39rem] text-sm">
              <caption className="sr-only">Sueldo líquido mensual por grupo ocupacional en {regionName}</caption>
              <thead className="border-b bg-muted">
                <tr>
                  <th scope="col" className="p-3 text-left font-medium">Grupo ocupacional</th>
                  <th scope="col" className="p-3 text-right font-medium">Mediana</th>
                  <th scope="col" className="p-3 text-right font-medium">Promedio</th>
                  <th scope="col" className="p-3 text-right font-medium">Rango típico</th>
                </tr>
              </thead>
              <tbody className="divide-y tabular-nums">
                {tableRows.map(({ code, name, stats }) => (
                  <tr key={code}>
                    <th scope="row" className="p-3 text-left font-normal">{name}</th>
                    <td className="p-3 text-right">{showValue(stats?.p50)}</td>
                    <td className="p-3 text-right">{showValue(stats?.media)}</td>
                    <td className="p-3 text-right">{showRange(stats)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </div>
  )
}

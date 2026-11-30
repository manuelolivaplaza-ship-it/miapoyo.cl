import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"
import { formatNumber, formatSignedNumber, formatSignedPct } from "@/lib/format"
import { DataBar } from "./data-bar"

export interface ChangeRow {
  code: string
  name: string
  employed: number
  change: number
  changePct: number
}

export function RegionOccupationChanges({ name, rows, totalGroups }: {
  name: string
  rows: ChangeRow[]
  totalGroups: number
}) {
  const changes = [...rows].sort((a, b) => b.change - a.change)
  const gain = changes[0]
  const loss = changes.at(-1)
  const max = Math.max(1, ...changes.map(({ change }) => Math.abs(change)))
  const highlights = [
    gain && gain.change > 0 ? { row: gain, label: "Mayor aumento", icon: ArrowUpRightIcon } : null,
    loss && loss.change < 0 ? { row: loss, label: "Mayor baja", icon: ArrowDownRightIcon } : null,
  ].filter((item) => item !== null)

  return (
    <figure className="rounded-2xl border bg-background p-4 sm:p-6" aria-label={`Cambio anual de personas ocupadas en ${name}`}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">{name}</h3>
        <p role="status" className="text-sm text-muted-foreground">{rows.length} de {totalGroups} grupos con datos suficientes</p>
      </figcaption>
      {highlights.length > 0 && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 sm:gap-3">
          {highlights.map(({ row, label, icon: Icon }) => (
            <div key={label} className="min-w-0 rounded-xl border bg-muted/45 p-3.5">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Icon className="size-4" aria-hidden="true" />{label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{formatSignedNumber(row.change)} <span className="text-xs font-medium text-muted-foreground">personas</span></p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{row.name}</p>
            </div>
          ))}
        </div>
      )}
      {changes.length ? (
        <>
          <div aria-hidden="true" className="mt-5 grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3 text-xs font-medium text-muted-foreground sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_7.5rem]">
            <span className="hidden sm:inline">Grupo ocupacional</span>
            <span className="grid grid-cols-3 text-center"><span>Baja</span><span>0</span><span>Alza</span></span>
            <span className="text-right">Cambio</span>
          </div>
          <ol className="mt-1 divide-y">
            {changes.map((item) => (
              <li key={item.code} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_7.5rem]">
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-sm leading-snug font-medium">{item.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatNumber(item.employed)} personas ocupadas</p>
                </div>
                <DataBar value={item.change} max={max} signed />
                <p className="text-right text-xs font-semibold tabular-nums">
                  {formatSignedNumber(item.change)}
                  <span className="ml-1 font-normal text-muted-foreground sm:ml-2">{formatSignedPct(item.changePct)}</span>
                </p>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Sin datos suficientes para graficar cambios en esta región.</p>
      )}
    </figure>
  )
}

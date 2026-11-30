import { ChartFigure } from "@/components/charts/chart-figure"
import { formatNumber, formatRate } from "@/lib/format"
import { DataBar } from "./data-bar"

export interface OccupationIndicator {
  code: string
  name: string
  employed: number | null
  annual: number | null
  annualPct: number | null
  informality: number | null
}

function OccupationChart({ rows, metric, reference }: {
  rows: OccupationIndicator[]
  metric: "employed" | "informality"
  reference?: number | null
}) {
  const rate = metric === "informality"
  const values = rows.flatMap((row) => row[metric] === null ? [] : [{ code: row.code, label: row.name, value: row[metric] }])
    .sort((a, b) => b.value - a.value)
  const max = rate ? 100 : Math.max(1, ...values.map(({ value }) => value))
  const title = rate ? "Informalidad por grupo" : "Personas ocupadas por grupo"
  const description = rate ? "Porcentaje de las personas ocupadas de cada grupo." : "Cantidad estimada de personas que trabajan en cada grupo."
  const format = rate ? formatRate : formatNumber

  return (
    <ChartFigure
      title={title}
      description={description}
      className="rounded-2xl p-4 sm:p-6"
      table={{
        caption: title,
        columns: ["Grupo ocupacional", rate ? "Tasa de informalidad" : "Personas ocupadas"],
        rows: values.map(({ label, value }) => [label, format(value)]),
      }}
    >
      {values.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin estimaciones publicables para este indicador.</p>
      ) : (
        <>
          {reference !== undefined && reference !== null && (
            <p className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground">
              <span aria-hidden="true" className="h-3 border-l border-dashed border-foreground" />
              Chile {formatRate(reference)}
            </p>
          )}
          <ol aria-hidden="true" className="space-y-3">
            {values.map(({ code, label, value }) => (
              <li key={code}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                  <span className="leading-snug">{label}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{format(value)}</span>
                </div>
                <DataBar value={value} max={max} reference={reference} className="h-3.5" />
              </li>
            ))}
          </ol>
        </>
      )}
    </ChartFigure>
  )
}

export function OccupationOverview({ rows, nationalInformality }: { rows: OccupationIndicator[]; nationalInformality: number | null }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      <OccupationChart rows={rows} metric="employed" />
      <OccupationChart rows={rows} metric="informality" reference={nationalInformality} />
    </div>
  )
}

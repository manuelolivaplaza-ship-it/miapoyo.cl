import { LazyBarChart } from "@/components/charts/lazy"
import { NoData } from "@/components/site/source-note"
import type { SalaryEstimate } from "@/lib/data/schema"
import { formatCLP } from "@/lib/format"
import { statValue } from "@/lib/seo/publicacion"

const ROWS = [
  { key: "p10", label: "Percentil 10", short: "p10" },
  { key: "p25", label: "Percentil 25", short: "p25" },
  { key: "p50", label: "Mediana (percentil 50)", short: "Mediana" },
  { key: "p75", label: "Percentil 75", short: "p75" },
  { key: "p90", label: "Percentil 90", short: "p90" },
  { key: "media", label: "Promedio", short: "Promedio" },
] as const

/** Distribución del sueldo: gráfico y tabla HTML (la tabla es el contenido principal). */
export function Distribution({ estimate, monthLabel }: { estimate: SalaryEstimate; monthLabel: string }) {
  const rows = ROWS.map((r) => ({ ...r, value: statValue(estimate, r.key) }))
  const chart = rows.flatMap((r) => (r.value !== null ? [{ label: r.short, value: r.value }] : []))
  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:items-start">
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[320px] text-sm">
          <caption className="sr-only">Distribución del sueldo líquido mensual del grupo ocupacional</caption>
          <thead>
            <tr className="border-b bg-muted/40 text-left">
              <th scope="col" className="px-4 py-3 font-medium">
                Medida
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Líquido mensual
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r) => (
              <tr key={r.key} className="border-b last:border-0">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  {r.label}
                </th>
                <td className="px-4 py-3 text-right">{r.value !== null ? formatCLP(r.value) : <NoData />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {chart.length > 0 && (
        <figure className="min-w-0 rounded-xl border bg-card p-5">
          <figcaption className="mb-4 text-sm text-muted-foreground">Pesos de {monthLabel}. Misma información que la tabla.</figcaption>
          <LazyBarChart data={chart} format="clp" seriesLabel="Sueldo líquido" labelWidth={80} />
        </figure>
      )}
    </div>
  )
}

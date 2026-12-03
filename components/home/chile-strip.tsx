import Link from "next/link"
import { pricesMonthLabel, regions, rollingQuarterLabel } from "@/lib/data/official"
import { formatPp, salaryCells, unemploymentFor } from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatRate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChileStripTabs } from "./chile-strip-tabs"

// «Chile, de norte a sur»: las 16 regiones en el orden del mapa, como una franja.
// Es el motivo visual del inicio: el país es largo y angosto, y los datos se leen igual.
// Todo se renderiza en el servidor; las barras se animan solo con CSS.

interface Row {
  slug: string
  name: string
  value: number
  label: string
  note?: string
}

const MOBILE_FEATURED_REGIONS = new Set([
  "antofagasta",
  "valparaiso",
  "metropolitana",
  "biobio",
  "los-lagos",
  "magallanes",
])

function Bars({ rows, reference, referenceLabel, unit }: { rows: Row[]; reference: number; referenceLabel: string; unit: string }) {
  const max = Math.max(...rows.map((r) => r.value), reference) * 1.04
  const refPct = (reference / max) * 100
  return (
    <div className="relative mt-4">
      {/* Línea de referencia del promedio nacional, alineada a la columna de barras. */}
      <div className="pointer-events-none absolute inset-y-0 right-[5.125rem] left-[7.125rem] sm:left-[8.125rem]" aria-hidden="true">
        <div className="absolute inset-y-0 border-l border-dashed border-foreground/35" style={{ left: `${refPct}%` }}>
          <span className="absolute -top-5 -translate-x-1/2 text-[0.6875rem] whitespace-nowrap text-muted-foreground">
            {referenceLabel}
          </span>
        </div>
      </div>
      <ol className="space-y-1 sm:space-y-px">
        {rows.map((r, i) => {
          const isMobileFeatured = MOBILE_FEATURED_REGIONS.has(r.slug)
          return (
            <li
              key={r.slug}
              className={cn(!isMobileFeatured && "hidden group-data-[mobile-expanded=true]/strip:block sm:block")}
            >
              <Link
                href={`/sueldos/region/${r.slug}`}
                className="group grid min-h-9.5 grid-cols-[6.25rem_1fr_4.25rem] items-center gap-2 rounded-lg px-1.5 py-1.5 text-[0.8125rem] transition-colors hover:bg-muted focus-visible:bg-muted sm:min-h-0 sm:rounded-md sm:py-[3px] sm:grid-cols-[7.25rem_1fr_4.25rem]"
              >
                <span className="truncate text-muted-foreground group-hover:text-foreground">{r.name}</span>
                <span className="relative h-2.5 overflow-hidden rounded-full bg-muted group-hover:bg-background" aria-hidden="true">
                  <span
                    className="bar-grow absolute inset-y-0 left-0 rounded-full bg-foreground"
                    style={{ width: `${(r.value / max) * 100}%`, ["--d" as string]: `${i * 28}ms` }}
                  />
                </span>
                <span className="text-right font-medium tabular-nums">
                  {r.label}
                  <span className="sr-only">
                    {" "}
                    {unit} en {r.name}
                    {r.note ? `, ${r.note}` : ""}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function ChileStrip({ glass = false }: { glass?: boolean }) {
  const national = salaryCells("total")
  const nationalUnemployment = unemploymentFor("nacional")
  if (!national?.p50 || !nationalUnemployment) return null

  const salaryRows: Row[] = regions.flatMap((r) => {
    const p50 = salaryCells("total", r.slug)?.p50
    return p50 != null ? [{ slug: r.slug, name: r.name, value: p50, label: formatCLPShort(p50) }] : []
  })
  const unemploymentRows: Row[] = regions.flatMap((r) => {
    const u = unemploymentFor(r.slug)
    if (!u) return []
    return [
      {
        slug: r.slug,
        name: r.name,
        value: u.rate,
        label: formatRate(u.rate),
        note: u.yearChangePp != null ? `${formatPp(u.yearChangePp)} en 12 meses` : undefined,
      },
    ]
  })

  const month = pricesMonthLabel(national.estimate.pricesMonth)
  const quarter = rollingQuarterLabel(nationalUnemployment.period)

  return (
    <section
      aria-labelledby="chile-titulo"
      className={cn(
        "relative rounded-2xl p-5 sm:p-6",
        glass
          ? "glass glass-dense"
          : "border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04),0_24px_48px_-24px_rgb(0_0_0/0.22)] dark:shadow-none",
      )}
    >
      <ChileStripTabs
        title={
          <h2 id="chile-titulo" className="text-sm font-medium">
            Chile, de norte a sur
            <span className="block text-xs font-normal text-muted-foreground">Toca una región para ver sus sueldos</span>
          </h2>
        }
        tabs={[
          {
            id: "sueldo",
            label: "Sueldo",
            panel: (
              <div className="pt-5">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    <span className="ink">{formatCLP(national.p50)}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">mediana líquida mensual en Chile</span>
                </p>
                <div className="pt-7">
                  <Bars rows={salaryRows} reference={national.p50} referenceLabel="Chile" unit="mediana líquida mensual" />
                </div>
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Personas ocupadas, pesos de {month}.{" "}
                  <a href="https://www.ine.gob.cl" className="underline underline-offset-2 hover:text-foreground" target="_blank" rel="noopener">
                    INE, Encuesta Suplementaria de Ingresos 2025
                    <span className="sr-only"> (abre en una pestaña nueva)</span>
                  </a>
                  .{" "}
                  <Link href="/metodologia#sueldos" className="underline underline-offset-2 hover:text-foreground">
                    Cómo lo calculamos
                  </Link>
                </p>
              </div>
            ),
          },
          {
            id: "desempleo",
            label: "Desempleo",
            panel: (
              <div className="pt-5">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    <span className="ink">{formatRate(nationalUnemployment.rate)}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    tasa de desocupación en Chile
                    {nationalUnemployment.yearChangePp != null && <>, {formatPp(nationalUnemployment.yearChangePp)} en 12 meses</>}
                  </span>
                </p>
                <div className="pt-7">
                  <Bars
                    rows={unemploymentRows}
                    reference={nationalUnemployment.rate}
                    referenceLabel="Chile"
                    unit="tasa de desocupación"
                  />
                </div>
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Trimestre {quarter}.{" "}
                  <a href="https://www.ine.gob.cl" className="underline underline-offset-2 hover:text-foreground" target="_blank" rel="noopener">
                    INE, Encuesta Nacional de Empleo
                    <span className="sr-only"> (abre en una pestaña nueva)</span>
                  </a>
                  .{" "}
                  <Link href="/datos/desempleo" className="underline underline-offset-2 hover:text-foreground">
                    Desempleo por región y ocupación
                  </Link>
                </p>
              </div>
            ),
          },
        ]}
      />
    </section>
  )
}

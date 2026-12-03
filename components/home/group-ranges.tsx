import Link from "next/link"
import { cargos, groupName } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { formatCLP, formatCLPShort } from "@/lib/format"

// Rango de sueldo por gran grupo ocupacional: barra de p25 a p75 (donde gana la mitad
// de las personas) y una marca en la mediana. Sin librería de gráficos: HTML del servidor.

const CODES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]
const SHORT: Record<string, string> = {
  "1": "Directores y gerentes",
  "2": "Profesionales",
  "3": "Técnicos de nivel medio",
  "4": "Apoyo administrativo",
  "5": "Servicios y comercio",
  "6": "Agro y pesca",
  "7": "Oficios",
  "8": "Operadores y conductores",
  "9": "Ocupaciones elementales",
}

export function GroupRanges() {
  const rows = CODES.flatMap((code) => {
    const c = salaryCells(code)
    if (!c || c.p50 == null || c.p25 == null || c.p75 == null) return []
    const examples = cargos.filter((k) => k.dataGroup.code === code).slice(0, 3)
    return [{ code, p25: c.p25, p50: c.p50, p75: c.p75, examples }]
  }).sort((a, b) => b.p50 - a.p50)

  // Margen a la derecha para la etiqueta del p75 del grupo más alto.
  const max = Math.ceil((Math.max(...rows.map((r) => r.p75)) * 1.15) / 500_000) * 500_000
  const ticks = Array.from({ length: max / 1_000_000 + 1 }, (_, i) => i * 1_000_000).filter((t) => t <= max)
  const pct = (v: number) => `${(v / max) * 100}%`

  return (
    <div>
      {/* Eje: solo en pantallas anchas, alineado con la columna de barras. */}
      <div className="hidden grid-cols-[17rem_1fr_7rem] gap-6 text-xs text-muted-foreground lg:grid" aria-hidden="true">
        <span />
        <span className="relative h-4">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums" style={{ left: pct(t) }}>
              {t === 0 ? "$0" : `$${t / 1_000_000} M`}
            </span>
          ))}
        </span>
        <span className="text-right">Mediana</span>
      </div>

      <ol className="mt-2 divide-y border-y">
        {rows.map((r) => (
          <li key={r.code} className="grid gap-x-6 gap-y-2 py-3.5 sm:py-5 lg:grid-cols-[17rem_1fr_7rem] lg:items-center">
            <div className="flex items-baseline justify-between gap-4 lg:block">
              <h3 className="text-sm font-medium sm:text-base">
                <Link
                  href={`/sueldos/grupo/${r.code}`}
                  className="inline-flex min-h-10 items-center underline-offset-4 hover:underline"
                >
                  {SHORT[r.code]}
                  <span className="sr-only"> ({groupName(r.code)})</span>
                </Link>
              </h3>
              <p className="text-right text-base font-semibold tabular-nums sm:text-lg lg:hidden">{formatCLPShort(r.p50)}</p>
              <p className="mt-1 hidden text-sm text-muted-foreground lg:block">
                {r.examples.map((k, i) => (
                  <span key={k.slug}>
                    {i > 0 && ", "}
                    <Link href={`/sueldos/${k.slug}`} className="inline-flex min-h-7 items-center underline-offset-4 hover:text-foreground hover:underline">
                      {k.name.toLowerCase()}
                    </Link>
                  </span>
                ))}
              </p>
            </div>

            <div aria-hidden="true">
              <div className="relative h-6 sm:h-8">
                {ticks.map((t) => (
                  <span key={t} className="absolute inset-y-0 hidden border-l border-border lg:block" style={{ left: pct(t) }} />
                ))}
                <span className="absolute top-1/2 h-px w-full -translate-y-1/2 bg-border" />
                <span
                  className="bar-grow absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-foreground/20 sm:h-3"
                  style={{ left: pct(r.p25), width: `calc(${pct(r.p75)} - ${pct(r.p25)})` }}
                />
                <span
                  className="absolute top-1/2 h-5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground sm:h-6"
                  style={{ left: pct(r.p50) }}
                />
                <span className="absolute top-1/2 hidden -translate-x-full -translate-y-1/2 pr-2 text-[0.6875rem] text-muted-foreground tabular-nums sm:inline" style={{ left: pct(r.p25) }}>
                  {formatCLPShort(r.p25)}
                </span>
                <span
                  className="absolute top-1/2 hidden -translate-y-1/2 pl-2 text-[0.6875rem] text-muted-foreground tabular-nums sm:inline"
                  style={{ left: pct(r.p75) }}
                >
                  {formatCLPShort(r.p75)}
                </span>
              </div>
              <div className="mt-0.5 flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums sm:hidden">
                <span>P25: {formatCLPShort(r.p25)}</span>
                <span>P75: {formatCLPShort(r.p75)}</span>
              </div>
            </div>

            <p className="hidden text-right text-lg font-semibold tabular-nums lg:block">{formatCLPShort(r.p50)}</p>
            <p className="sr-only">
              Mediana {formatCLP(r.p50)}; la mitad gana entre {formatCLP(r.p25)} y {formatCLP(r.p75)}.
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}

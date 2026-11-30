import { ChevronDownIcon } from "lucide-react"
import type { ReactNode } from "react"
import { NoData } from "@/components/site/source-note"
import type { Informality, Unemployment } from "@/lib/data/schema"
import { qualityLabel } from "@/lib/data/views"
import { formatNumber, formatPp, formatRate, formatSignedNumber, formatSignedPct } from "@/lib/format"
import { isPublishable } from "@/lib/data/official"
import type { OccupationIndicator } from "./occupation-overview"

export interface RegionalTableRow {
  slug: string
  name: string
  unemployment?: Unemployment
  informality?: Informality
}

const decimal = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const cell = "px-3 py-3 text-right sm:px-4"
const rowHeading = "sticky left-0 bg-background px-3 py-3 text-left font-medium sm:px-4"

function TableDetails({ title, caption, headings, children }: {
  title: string
  caption: string
  headings: string[]
  children: ReactNode
}) {
  return (
    <details className="group rounded-xl border bg-background">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium hover:bg-muted/35 [&::-webkit-details-marker]:hidden">
        {title} <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div tabIndex={0} role="region" aria-label={caption} className="overflow-x-auto border-t focus-visible:-outline-offset-2">
        <table className="w-full min-w-[43rem] text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b bg-muted/65">
            <tr>
              {headings.map((title, index) => (
                <th key={title} scope="col" className={index === 0 ? rowHeading : `${cell} font-medium`}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y tabular-nums">{children}</tbody>
        </table>
      </div>
    </details>
  )
}

export function RegionalTable({ rows }: { rows: RegionalTableRow[] }) {
  return (
    <TableDetails title="Ver tabla de todas las regiones" caption="Desempleo e informalidad por región"
      headings={["Región", "Desempleo", "Error estándar", "Variación en 12 meses", "Calidad", "Informalidad"]}>
      {rows.map(({ slug, name, unemployment, informality }) => {
        const ok = unemployment && isPublishable(unemployment.quality)
        return (
          <tr key={slug}>
            <th scope="row" className={rowHeading}>{name}</th>
            <td className={cell}>{ok ? formatRate(unemployment.rate) : <NoData />}</td>
            <td className={cell}>{ok ? `${decimal.format(unemployment.se)} pp` : <NoData />}</td>
            <td className={cell}>{ok && unemployment.yearChangePp !== null ? formatPp(unemployment.yearChangePp) : <NoData />}</td>
            <td className={cell}>{unemployment ? qualityLabel(unemployment.quality) : <NoData />}</td>
            <td className={cell}>{informality && isPublishable(informality.quality) ? formatRate(informality.rate) : <NoData />}</td>
          </tr>
        )
      })}
    </TableDetails>
  )
}

export function OccupationTable({ rows }: { rows: OccupationIndicator[] }) {
  return (
    <TableDetails title="Ver tabla de grupos ocupacionales" caption="Personas ocupadas e informalidad por grupo"
      headings={["Grupo ocupacional", "Personas ocupadas", "Variación en 12 meses", "Informalidad"]}>
      {rows.map(({ code, name, employed, annual, annualPct, informality }) => (
        <tr key={code}>
          <th scope="row" className={rowHeading}>{name}</th>
          <td className={cell}>{employed === null ? <NoData /> : formatNumber(employed)}</td>
          <td className={cell}>{annual === null || annualPct === null ? <NoData /> : `${formatSignedNumber(annual)} (${formatSignedPct(annualPct)})`}</td>
          <td className={cell}>{informality === null ? <NoData /> : formatRate(informality)}</td>
        </tr>
      ))}
    </TableDetails>
  )
}

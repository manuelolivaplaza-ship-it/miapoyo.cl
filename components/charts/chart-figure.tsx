import { SampleBadge } from "@/components/site/sample-badge"
import { cn } from "@/lib/utils"

interface ChartFigureProps {
  title: string
  description?: string
  /** Filas para la tabla equivalente (lectores de pantalla y sin JS). */
  table: { caption: string; columns: [string, string]; rows: [string, string][] }
  sample?: boolean
  className?: string
  children: React.ReactNode
  footer?: React.ReactNode
}

// El gráfico es decorativo para tecnologías de asistencia (aria-hidden);
// la misma información va en una tabla visualmente oculta.
export function ChartFigure({ title, description, table, sample, className, children, footer }: ChartFigureProps) {
  return (
    <figure className={cn("relative min-w-0 rounded-xl border bg-card p-5 sm:p-6", className)}>
      <figcaption className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <span>
          <span className="block font-medium">{title}</span>
          {description && <span className="mt-1 block text-sm text-muted-foreground">{description}</span>}
        </span>
        {sample && <SampleBadge />}
      </figcaption>
      {children}
      <div className="sr-only">
      <table>
        <caption>{table.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{table.columns[0]}</th>
            <th scope="col">{table.columns[1]}</th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map(([a, b]) => (
            <tr key={a}>
              <th scope="row">{a}</th>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {footer && <div className="mt-4 text-sm text-muted-foreground">{footer}</div>}
    </figure>
  )
}

import {
  CoinsIcon,
  FilesIcon,
  FileUpIcon,
  GraduationCapIcon,
  LayoutGridIcon,
  ListChecksIcon,
  MapIcon,
  TrendingDownIcon,
  type LucideIcon,
} from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export { CvFaq } from "./cv-faq"
export { CvTemplates } from "./cv-templates"

export const sectionTitle = "display text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[0.98] tracking-[-0.025em]"

/** Marco editorial de la página: líneas verticales a los lados y divisores limpios entre bloques. */
export function CvFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12", className)}>
      <div className="border-x [&>section]:border-t [&>section:first-child]:border-t-0">{children}</div>
    </div>
  )
}

export function Reveal({
  children,
  className,
}: {
  children: ReactNode
  className?: string
  delay?: number
  x?: number
}) {
  return <div className={className}>{children}</div>
}

export function CvStats({ stats }: { stats: { id: string; value: number; label: string }[] }) {
  const icons: Record<string, LucideIcon> = {
    plantillas: LayoutGridIcon,
    secciones: ListChecksIcon,
    cargos: CoinsIcon,
    caminos: FileUpIcon,
    regiones: MapIcon,
    desocupacion: TrendingDownIcon,
    carreras: GraduationCapIcon,
  }
  return (
    <section aria-labelledby="cifras-cv">
      <h2 id="cifras-cv" className="sr-only">
        El creador en cifras
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4">
        {stats.map(({ id, value, label }) => {
          const StatIcon = icons[id] ?? FilesIcon
          return (
            <div
              key={id}
              className="group relative flex flex-col items-center justify-center gap-y-3 overflow-hidden border-b p-8 text-center transition-colors not-nth-[2n]:border-r hover:bg-secondary/30 lg:border-b-0 lg:not-last:border-r xl:py-11"
            >
              <div aria-hidden="true" className="relative rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                <StatIcon className="size-[22px]" strokeWidth={1.75} />
              </div>
              <span aria-hidden="true" className="relative text-4xl font-bold tracking-tight tabular-nums md:text-5xl">
                {value}
              </span>
              <p className="relative text-sm font-medium tracking-tight text-muted-foreground">
                <span className="sr-only">{value} </span>
                {label}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

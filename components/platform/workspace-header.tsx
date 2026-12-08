import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Cabecera de cada sección de la plataforma. En el teléfono el título va en la serif editorial;
 * en escritorio pasa a sans semibold, como un panel de trabajo, y la sección ya está en la ruta superior.
 */
export function WorkspaceHeader({
  section,
  title,
  subtitle,
  actions,
  bottom,
  className,
}: {
  section?: string
  title: string
  subtitle?: string
  actions?: ReactNode
  bottom?: ReactNode
  className?: string
}) {
  return (
    <header className={cn("border-b border-black/[0.07] bg-background lg:border-transparent", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pr-16 pb-4 sm:px-6 sm:pr-16 lg:items-end lg:px-10 lg:pt-3 lg:pb-7">
        <div className="min-w-0 lg:flex lg:flex-col">
          {section && <p className="text-xs font-medium text-muted-foreground lg:hidden">{section}</p>}
          <h1 className="display mt-1 text-[1.875rem] leading-[1.05] text-foreground sm:text-[2.25rem] lg:mt-0 lg:font-sans lg:text-[2.75rem] lg:leading-[1.05] lg:font-normal lg:tracking-[-0.035em]">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 text-[0.8125rem] text-muted-foreground lg:order-first lg:mt-0 lg:mb-1.5 lg:text-base lg:text-foreground/60">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {bottom && <div className="px-4 sm:px-6 lg:px-10">{bottom}</div>}
    </header>
  )
}

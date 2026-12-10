import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Cabecera de cada sección de la plataforma. En el teléfono el título va en la serif editorial;
 * en escritorio pasa a sans de peso normal y grande, con la bajada encima.
 * `compact` es para vistas de trabajo (Empleos): en escritorio título y bajada van en una sola línea
 * para dejar la pantalla a las ofertas.
 * `hideTitle` deja el título solo para lectores de pantalla: la barra muestra únicamente las acciones
 * (las pestañas de Empleos), porque la sección ya está marcada en el menú.
 */
export function WorkspaceHeader({
  section,
  title,
  subtitle,
  actions,
  bottom,
  compact = false,
  hideTitle = false,
  className,
}: {
  section?: string
  title: string
  subtitle?: string
  actions?: ReactNode
  bottom?: ReactNode
  compact?: boolean
  hideTitle?: boolean
  className?: string
}) {
  if (hideTitle) {
    return (
      <header className={cn("bg-background", className)}>
        <h1 className="sr-only">{title}</h1>
        <div
          className={cn(
            "flex items-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pr-16 pb-3 sm:px-6 sm:pr-16",
            compact ? "lg:min-h-[4.25rem] lg:px-8 lg:pt-3 lg:pb-3" : "lg:px-10 lg:pt-6 lg:pb-4",
            "lg:pr-[calc(var(--app-topbar-w,0px)+2.75rem)]",
          )}
        >
          {actions}
        </div>
        {bottom && <div className={cn("px-4 sm:px-6", compact ? "lg:px-8" : "lg:px-10")}>{bottom}</div>}
      </header>
    )
  }

  return (
    <header className={cn("border-b border-black/[0.07] bg-background lg:border-transparent", className)}>
      <div
        className={cn(
          "flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pr-16 pb-4 sm:px-6 sm:pr-16",
          compact ? "lg:min-h-[4.25rem] lg:items-center lg:px-8 lg:pt-3 lg:pb-3" : "lg:items-end lg:px-10 lg:pt-6 lg:pb-7",
          // Escritorio: deja libre la esquina donde flotan el selector de búsqueda y la cuenta (va después de px para que cn no la descarte).
          "lg:pr-[calc(var(--app-topbar-w,0px)+2.75rem)]",
        )}
      >
        <div className={cn("min-w-0", compact ? "lg:flex lg:min-w-0 lg:items-baseline lg:gap-3" : "lg:flex lg:flex-col")}>
          {section && <p className="text-xs font-medium text-muted-foreground lg:hidden">{section}</p>}
          <h1
            className={cn(
              "display mt-1 text-[1.875rem] leading-[1.05] text-foreground sm:text-[2.25rem] lg:mt-0 lg:font-sans lg:font-normal lg:tracking-[-0.035em]",
              compact ? "lg:shrink-0 lg:text-[1.875rem] lg:leading-tight" : "lg:text-[2.75rem] lg:leading-[1.05]",
            )}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className={cn(
                "mt-1.5 text-[0.8125rem] text-muted-foreground",
                compact
                  ? "lg:mt-0 lg:truncate lg:text-sm"
                  : "lg:order-first lg:mt-0 lg:mb-1.5 lg:text-base lg:text-foreground/60",
              )}
            >
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {bottom && <div className={cn("px-4 sm:px-6", compact ? "lg:px-8" : "lg:px-10")}>{bottom}</div>}
    </header>
  )
}

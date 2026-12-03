import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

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
    <header className={cn("border-b border-black/[0.07] bg-background", className)}>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-7">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {section && (
              <>
                <span className="text-xs font-medium text-muted-foreground">{section}</span>
                <span className="text-xs text-muted-foreground/50" aria-hidden="true">/</span>
              </>
            )}
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {title}
            </h1>
          </div>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {bottom && <div className="px-4 sm:px-6 lg:px-7">{bottom}</div>}
    </header>
  )
}

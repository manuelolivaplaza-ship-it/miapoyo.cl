import Link from "next/link"
import { cn } from "@/lib/utils"

interface Crumb {
  href: string
  label: string
}

interface PageHeaderProps {
  title: React.ReactNode
  description?: React.ReactNode
  crumbs?: Crumb[]
  aside?: React.ReactNode
  className?: string
  children?: React.ReactNode
}

export function PageHeader({ title, description, crumbs, aside, className, children }: PageHeaderProps) {
  return (
    <div className={cn("border-b", className)}>
      <div className="container-page pt-14 pb-10 sm:pt-20 sm:pb-14 lg:pt-24">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Ruta de navegación" className="mb-4">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              {crumbs.map((crumb) => (
                <li key={crumb.href} className="flex items-center gap-1.5">
                  <Link href={crumb.href} className="hover:text-foreground hover:underline underline-offset-4">
                    {crumb.label}
                  </Link>
                  <span aria-hidden="true">/</span>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="display text-[2.5rem] sm:text-[3.25rem]">{title}</h1>
            {description && <p className="mt-3 text-base text-muted-foreground sm:text-lg">{description}</p>}
          </div>
          {aside && <div className="shrink-0">{aside}</div>}
        </div>
        {children}
      </div>
    </div>
  )
}

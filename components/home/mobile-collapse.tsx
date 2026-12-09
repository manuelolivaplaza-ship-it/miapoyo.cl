"use client"

import { ChevronDownIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { cn } from "@/lib/utils"

// Solo celular: muestra los primeros N elementos de la lista hija y un botón para ver el resto.
// Todos los elementos siguen en el HTML (SEO); en md y superior no cambia nada.
const LIMITS = {
  4: "max-md:[&_:is(ol,ul)>li:nth-child(n+5)]:hidden",
  5: "max-md:[&_:is(ol,ul)>li:nth-child(n+6)]:hidden",
  6: "max-md:[&_:is(ol,ul)>li:nth-child(n+7)]:hidden",
  12: "max-md:[&_:is(ol,ul)>li:nth-child(n+13)]:hidden",
} as const

export function MobileCollapse({
  limit,
  label,
  closeLabel = "Ver menos",
  className,
  children,
}: {
  limit: keyof typeof LIMITS
  label: string
  closeLabel?: string
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className={className}>
      <div className={cn(!open && LIMITS[limit])}>{children}</div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="mt-4 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground md:hidden"
      >
        {open ? closeLabel : label}
        <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
    </div>
  )
}

"use client"

import { ChevronDownIcon } from "lucide-react"
import { useId, useState } from "react"
import { cn } from "@/lib/utils"

interface Tab {
  id: string
  label: string
  panel: React.ReactNode
}

// Pestañas mínimas (patrón ARIA tabs) para alternar entre sueldo y desempleo.
// En celular muestra primero 6 regiones representativas con opción de desplegar las 16,
// manteniendo los 16 enlaces en el HTML del servidor para SEO.
export function ChileStripTabs({ tabs, title }: { tabs: Tab[]; title: React.ReactNode }) {
  const id = useId()
  const [current, setCurrent] = useState(0)
  const [mobileExpanded, setMobileExpanded] = useState(false)

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
    e.preventDefault()
    const next = (current + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length
    setCurrent(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }

  return (
    <div data-mobile-expanded={mobileExpanded ? "true" : "false"} className="group/strip">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {title}
        <div role="tablist" aria-label="Dato por región" className="inline-flex rounded-lg bg-muted p-1" onKeyDown={onKeyDown}>
          {tabs.map((t, i) => (
            <button
              key={t.id}
              id={`${id}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={i === current}
              aria-controls={`${id}-panel-${i}`}
              tabIndex={i === current ? 0 : -1}
              onClick={() => setCurrent(i)}
              className={cn(
                "h-9 cursor-pointer rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                i === current && "bg-background text-foreground shadow-sm",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tabs.map((t, i) => (
        <div
          key={t.id}
          id={`${id}-panel-${i}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${i}`}
          hidden={i !== current}
        >
          {t.panel}
        </div>
      ))}

      <div className="mt-3 sm:hidden">
        <button
          type="button"
          aria-expanded={mobileExpanded}
          onClick={() => setMobileExpanded((prev) => !prev)}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <span>{mobileExpanded ? "Mostrar resumen de 6 regiones" : "Ver las 16 regiones de Chile"}</span>
          <ChevronDownIcon
            className={cn("size-4 transition-transform", mobileExpanded && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  )
}

"use client"

import { useId, useState } from "react"
import { cn } from "@/lib/utils"

interface Tab {
  id: string
  label: string
  panel: React.ReactNode
}

// Pestañas mínimas (patrón ARIA tabs) para alternar entre sueldo y desempleo.
// Los paneles llegan renderizados desde el servidor: aquí solo se muestra uno u otro.
export function ChileStripTabs({ tabs, title }: { tabs: Tab[]; title: React.ReactNode }) {
  const id = useId()
  const [current, setCurrent] = useState(0)

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
    e.preventDefault()
    const next = (current + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length
    setCurrent(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }

  return (
    <>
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
                "h-9 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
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
    </>
  )
}

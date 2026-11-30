"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { SalarySearch } from "@/components/home/salary-search"
import type { SearchCareer, SearchCargo, SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

// Páginas con su propio campo abajo o donde la barra estorba.
const HIDDEN_ON = ["/asistente", "/curriculum", "/cv/crear", "/crear-curriculum", "/empleos/mis-ofertas", "/empleos/avisos", "/ingresar", "/registro", "/embed"]

interface SearchDockProps {
  cargos: SearchCargo[]
  careers: SearchCareer[]
  regions: SearchRegion[]
}

// Se oculta cuando está a la vista una búsqueda principal de la página.
export function SearchDock({ cargos, careers, regions }: SearchDockProps) {
  const pathname = usePathname()
  const [heroVisible, setHeroVisible] = useState(false)

  const excluded = pathname === "/sueldos" || HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  useEffect(() => {
    const anchors = document.querySelectorAll("[data-cta-anchor]")
    if (anchors.length === 0) return
    const visible = new Set<Element>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      setHeroVisible(visible.size > 0)
    })
    anchors.forEach((anchor) => observer.observe(anchor))
    return () => {
      observer.disconnect()
      // Al salir del inicio, la barra vuelve a mostrarse.
      setHeroVisible(false)
    }
  }, [pathname])

  if (excluded) return null
  const hidden = heroVisible

  return (
    <>
      {/* Reserva espacio al final de la página para que la barra no tape el pie. */}
      <div aria-hidden="true" className="h-24" />
      <div
        inert={hidden}
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 ease-out sm:pb-5",
          hidden ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100",
        )}
      >
        <div className={cn("mx-auto max-w-3xl", !hidden && "pointer-events-auto")}>
          <SalarySearch variant="dock" shortcut={false} cargos={cargos} careers={careers} regions={regions} />
        </div>
      </div>
    </>
  )
}

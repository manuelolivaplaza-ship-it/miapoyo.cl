"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { SalarySearch } from "@/components/home/salary-search"
import type { SearchCareer, SearchCargo, SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

// Páginas con su propio campo abajo o donde la barra estorba.
const HIDDEN_ON = ["/app", "/asistente", "/curriculum", "/cv/crear", "/crear-curriculum", "/empleos/mis-ofertas", "/empleos/avisos", "/ingresar", "/registro", "/recuperar-clave", "/nueva-clave", "/embed"]

interface SearchDockProps {
  cargos: SearchCargo[]
  careers: SearchCareer[]
  regions: SearchRegion[]
}

function isEditableOutside(target: EventTarget | null, dockEl: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (dockEl && dockEl.contains(target)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

// Se oculta mientras está a la vista un buscador o hero principal ([data-cta-anchor]),
// al hacer scroll hacia abajo (delta >= 12px), cuando se abre el teclado virtual o
// cuando el foco está en otro campo fuera de la barra.
export function SearchDock({ cargos, careers, regions }: SearchDockProps) {
  const pathname = usePathname()
  const dockRef = useRef<HTMLDivElement>(null)
  const [anchorVisible, setAnchorVisible] = useState(true)
  const [scrollHidden, setScrollHidden] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [externalInputFocused, setExternalInputFocused] = useState(false)
  const [dockHeight, setDockHeight] = useState(0)

  const excluded = pathname === "/sueldos" || HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  useEffect(() => {
    const anchors = document.querySelectorAll("[data-cta-anchor]")
    if (anchors.length === 0) {
      const frame = requestAnimationFrame(() => setAnchorVisible(false))
      return () => cancelAnimationFrame(frame)
    }

    // Comprobación inmediata en montaje para evitar destellos en /empleos y páginas con hero.
    const initiallyVisible = Array.from(anchors).some((el) => {
      const rect = el.getBoundingClientRect()
      return rect.bottom > 0 && rect.top < window.innerHeight
    })
    const frame = requestAnimationFrame(() => setAnchorVisible(initiallyVisible))

    const visible = new Set<Element>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      setAnchorVisible(visible.size > 0)
    })
    anchors.forEach((anchor) => observer.observe(anchor))
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      setAnchorVisible(false)
    }
  }, [pathname])

  useEffect(() => {
    const el = dockRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const update = () => setDockHeight(Math.ceil(el.getBoundingClientRect().height))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [excluded])

  useEffect(() => {
    let lastY = window.scrollY
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        const delta = y - lastY
        if (y < 40) {
          setScrollHidden(false)
          lastY = y
        } else if (delta >= 12) {
          setScrollHidden(true)
          lastY = y
        } else if (delta <= -12) {
          setScrollHidden(false)
          lastY = y
        }
        ticking = false
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    const vv = window.visualViewport
    const checkViewport = () => {
      if (!vv) return
      setKeyboardOpen(vv.height / window.innerHeight < 0.78)
    }
    checkViewport()
    vv?.addEventListener("resize", checkViewport)

    const onFocusIn = (e: FocusEvent) => {
      setExternalInputFocused(isEditableOutside(e.target, dockRef.current))
    }
    const onFocusOut = () => {
      requestAnimationFrame(() => {
        setExternalInputFocused(isEditableOutside(document.activeElement, dockRef.current))
      })
    }
    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("focusout", onFocusOut)
    return () => {
      vv?.removeEventListener("resize", checkViewport)
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", onFocusOut)
    }
  }, [])

  if (excluded) return null
  const hidden = anchorVisible || scrollHidden || keyboardOpen || externalInputFocused

  return (
    <>
      {/* Reserva espacio al final de la página para que la barra no tape el pie. */}
      <div
        aria-hidden="true"
        style={{ height: dockHeight > 0 ? `${dockHeight}px` : "calc(4.5rem + env(safe-area-inset-bottom))" }}
      />
      <div
        ref={dockRef}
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

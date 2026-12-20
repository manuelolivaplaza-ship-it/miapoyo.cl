"use client"

/**
 * Entrada progresiva ligada al scroll para el bloque inicial de la segunda sección
 * (#herramientas), suavizando la transición desde la cuña blanca del Acto 2.
 */
import { type ReactNode, useEffect, useRef } from "react"

export function Section2ScrollReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce), (width < 48rem)")
    let rafId = 0

    const update = () => {
      rafId = 0
      if (mqReduce.matches) {
        el.style.transform = "none"
        el.style.opacity = "1"
        return
      }
      const rect = el.getBoundingClientRect()
      const viewH = window.innerHeight || 900
      // Progreso 0..1 entre el ingreso al 95% inferior y el 58% del viewport
      const t = Math.max(0, Math.min(1, (viewH * 0.95 - rect.top) / (viewH * 0.42)))
      const eased = 1 - Math.pow(1 - t, 3)
      const y = (1 - eased) * 28
      el.style.transform = y > 0.2 ? `translate3d(0, ${y.toFixed(1)}px, 0)` : "none"
      el.style.opacity = (0.35 + eased * 0.65).toFixed(3)
    }

    const schedule = () => {
      if (!mqReduce.matches && !rafId) rafId = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule, { passive: true })
    mqReduce.addEventListener("change", update)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      mqReduce.removeEventListener("change", update)
    }
  }, [])

  return (
    <div ref={ref} className="will-change-transform">
      {children}
    </div>
  )
}

"use client"

import { MapPinIcon, SearchIcon } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { track } from "@/lib/analytics"
import { cn } from "@/lib/utils"

// Páginas con su propio campo abajo o donde la barra estorba.
const HIDDEN_ON = [
  "/app",
  "/asistente",
  "/curriculum",
  "/cv/crear",
  "/crear-curriculum",
  "/empleos/mis-ofertas",
  "/empleos/avisos",
  "/ingresar",
  "/registro",
  "/recuperar-clave",
  "/nueva-clave",
  "/embed",
]

function isEditableOutside(target: EventTarget | null, dockEl: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (dockEl && dockEl.contains(target)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

// Se oculta mientras está a la vista un buscador principal ([data-cta-anchor]),
// cuando hay un modal/sheet abierto (filtros o detalle de postulación),
// al hacer scroll hacia abajo (delta >= 12px), cuando se abre el teclado virtual o
// cuando el foco está en otro campo fuera de la barra.
export function SearchDock() {
  const pathname = usePathname()
  const router = useRouter()
  const queryId = useId()
  const placeId = useId()
  const dockRef = useRef<HTMLDivElement>(null)
  const [anchorVisible, setAnchorVisible] = useState(true)
  const [scrollHidden, setScrollHidden] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [externalInputFocused, setExternalInputFocused] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [dockHeight, setDockHeight] = useState(0)
  const [query, setQuery] = useState("")
  const [lugar, setLugar] = useState("")

  const excluded =
    pathname === "/sueldos" || HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  const hidden = anchorVisible || scrollHidden || keyboardOpen || externalInputFocused || modalOpen

  useEffect(() => {
    const anchors = document.querySelectorAll("[data-cta-anchor]")
    if (anchors.length === 0) {
      const frame = requestAnimationFrame(() => setAnchorVisible(false))
      return () => cancelAnimationFrame(frame)
    }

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

  // Evita superponerse a sheets de filtros o detalle de postulación ([role="dialog"][aria-modal="true"]).
  useEffect(() => {
    if (excluded) return
    let rafId = 0
    const checkModal = () => {
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        setModalOpen(Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')))
      })
    }
    checkModal()
    const observer = new MutationObserver(checkModal)
    observer.observe(document.body, { childList: true })
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [excluded])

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
    if (excluded) return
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

    const vv = window.visualViewport
    const checkViewport = () => {
      if (!vv) return
      setKeyboardOpen(vv.height / window.innerHeight < 0.78)
    }
    const onFocusIn = (e: FocusEvent) => {
      setExternalInputFocused(isEditableOutside(e.target, dockRef.current))
    }
    const onFocusOut = () => {
      requestAnimationFrame(() => {
        setExternalInputFocused(isEditableOutside(document.activeElement, dockRef.current))
      })
    }

    const attach = () => {
      window.addEventListener("scroll", onScroll, { passive: true })
      checkViewport()
      vv?.addEventListener("resize", checkViewport)
      document.addEventListener("focusin", onFocusIn)
      document.addEventListener("focusout", onFocusOut)
    }

    const idleId =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(attach, { timeout: 600 })
        : window.setTimeout(attach, 150)

    return () => {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId)
      else window.clearTimeout(idleId)
      window.removeEventListener("scroll", onScroll)
      vv?.removeEventListener("resize", checkViewport)
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", onFocusOut)
    }
  }, [excluded])

  if (excluded) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (query.trim()) params.set("q", query.trim())
    if (lugar.trim()) params.set("lugar", lugar.trim())
    const qs = params.toString()
    track("search_submit", { source: "search_dock", has_query: Boolean(query.trim()), has_place: Boolean(lugar.trim()) })
    router.push(qs ? `/empleos?${qs}` : "/empleos")
  }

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
          "pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 ease-out sm:pb-5",
          hidden ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100",
        )}
      >
        <div className={cn("mx-auto max-w-3xl", !hidden && "pointer-events-auto")}>
          <form
            role="search"
            aria-label="Buscar empleos rápido"
            onSubmit={handleSubmit}
            className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_auto] items-center gap-1.5 rounded-full border border-black/[0.16] bg-background/95 p-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.25)] backdrop-blur-md"
          >
            <label htmlFor={queryId} className="sr-only">
              Cargo, empresa o habilidad
            </label>
            <div className="flex min-h-10 items-center gap-2 rounded-full pl-3 pr-2">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id={queryId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cargo o habilidad..."
                className="h-9 w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
              />
            </div>

            <label htmlFor={placeId} className="sr-only">
              Comuna o región
            </label>
            <div className="flex min-h-10 items-center gap-1.5 border-l border-black/[0.1] pl-2.5 pr-1">
              <MapPinIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id={placeId}
                type="text"
                value={lugar}
                onChange={(e) => setLugar(e.target.value)}
                placeholder="Comuna o región"
                className="h-9 w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90 sm:px-5 sm:text-sm"
            >
              Buscar
            </button>
          </form>
        </div>
      </div>
    </>
  )
}

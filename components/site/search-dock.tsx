"use client"

import { SearchIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { SearchDockLocation } from "@/components/site/search-dock-location"
import type { Suggestion } from "@/components/site/search-dock-suggestions"
import { useSearchIndex } from "@/components/site/search-index-context"
import { OPEN_SEARCH_EVENT, type OpenSearchDetail } from "@/components/site/mobile-tab-bar"
import { track } from "@/lib/analytics"
import { cn } from "@/lib/utils"

const SuggestionPanel = dynamic(
  () => import("@/components/site/search-dock-suggestions").then((m) => m.SuggestionPanel),
  { ssr: false },
)

const RECENT_KEY = "miapoyo:busquedas-recientes:v1"
const RECENT_MAX = 5
const suggestionCache = new Map<string, Suggestion[]>()

function readRecentSearches(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]")
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string").slice(0, RECENT_MAX) : []
  } catch {
    return []
  }
}

function rememberSearch(term: string) {
  const clean = term.trim()
  if (clean.length < 2) return
  try {
    const next = [clean, ...readRecentSearches().filter((v) => v.toLowerCase() !== clean.toLowerCase())].slice(0, RECENT_MAX)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* Almacenamiento opcional. */
  }
}

function forgetSearch(term: string) {
  try {
    const next = readRecentSearches().filter((v) => v !== term)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* Almacenamiento opcional. */
  }
}

function foldForCompletion(text: string) {
  return Array.from(text, (ch) => ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()).join("")
}

function completionFor(typed: string, label: string): string {
  if (!typed.trim() || label.length <= typed.length) return ""
  return foldForCompletion(label.slice(0, typed.length)) === foldForCompletion(typed) ? label.slice(typed.length) : ""
}

function useSearchSuggestions(query: string, enabled: boolean) {
  const key = query.trim().toLowerCase()
  const [result, setResult] = useState<{ key: string; items: Suggestion[] } | null>(null)

  useEffect(() => {
    if (!enabled) return
    const hit = suggestionCache.get(key)
    if (hit) {
      const frame = requestAnimationFrame(() => setResult({ key, items: hit }))
      return () => cancelAnimationFrame(frame)
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/empleos/sugerencias?q=${encodeURIComponent(key)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((body: { suggestions?: Suggestion[] } | null) => {
          const items = Array.isArray(body?.suggestions) ? body.suggestions : []
          suggestionCache.set(key, items)
          setResult({ key, items })
        })
        .catch(() => undefined)
    }, key ? 110 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [key, enabled])

  return { items: result?.items ?? [], fresh: result?.key === key }
}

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
  "/empresas/panel",
  "/empresas/registro",
]

function isEditableOutside(target: EventTarget | null, dockEl: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (dockEl && dockEl.contains(target)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

// Se oculta mientras está a la vista un buscador principal ([data-cta-anchor]),
// cuando hay un modal/sheet abierto (filtros o detalle de postulación),
// al hacer scroll hacia abajo fuera de la portada, cuando se abre el teclado virtual o
// cuando el foco está en otro campo fuera de la barra.
export function SearchDock() {
  const pathname = usePathname()
  const isHome = pathname === "/"
  const router = useRouter()
  const queryId = useId()
  const { regions } = useSearchIndex()
  const dockRef = useRef<HTMLDivElement>(null)
  const [anchorVisible, setAnchorVisible] = useState(true)
  const [scrollHidden, setScrollHidden] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [externalInputFocused, setExternalInputFocused] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [dockHeight, setDockHeight] = useState(0)
  const [query, setQuery] = useState("")
  const [location, setLocation] = useState({ region: "", comuna: "" })
  const [inputFocused, setInputFocused] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [recent, setRecent] = useState<string[]>([])
  const [keyboardInset, setKeyboardInset] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const { items: fetched } = useSearchSuggestions(query, panelOpen)

  const excluded =
    pathname === "/sueldos" || HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  // En teléfonos la barra no flota sobre el contenido: la abre el botón Buscar de la barra inferior.
  const [isPhone, setIsPhone] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  // Con el teclado del teléfono abierto la barra se oculta, salvo cuando se está escribiendo en ella: ahí sube sobre el teclado.
  const hidden = isPhone
    ? !mobileOpen
    : !inputFocused && (anchorVisible || (!isHome && scrollHidden) || keyboardOpen || externalInputFocused || modalOpen)

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)")
    const sync = () => setIsPhone(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    if (excluded) return
    const onOpen = (e: Event) => {
      ;(e as CustomEvent<OpenSearchDetail>).detail.handled = true
      setMobileOpen(true)
      setRecent(readRecentSearches())
      requestAnimationFrame(() => inputRef.current?.focus())
    }
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, onOpen)
  }, [excluded])

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMobileOpen(false))
    return () => cancelAnimationFrame(frame)
  }, [pathname])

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
      const open = vv.height / window.innerHeight < 0.78
      setKeyboardOpen(open)
      setKeyboardInset(open ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0)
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
      if (!isHome) window.addEventListener("scroll", onScroll, { passive: true })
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
  }, [excluded, isHome])

  if (excluded) return null

  const typed = query.trim()
  const recentShown = recent.slice(0, 3)
  const items: Suggestion[] = typed
    ? fetched
    : [
        ...recentShown.map((label): Suggestion => ({ kind: "reciente", label })),
        ...fetched
          .filter((item) => !recentShown.some((r) => r.toLowerCase() === item.label.toLowerCase()))
          .slice(0, recentShown.length > 0 ? 4 : 6),
      ]
  const showPanel = panelOpen && items.length > 0
  const ghost = showPanel && activeIndex < 0 && typed ? completionFor(query, items[0]?.label ?? "") : ""
  const heading = typed
    ? "Completa tu búsqueda"
    : recentShown.length > 0
      ? "Tus búsquedas y lo más publicado hoy"
      : "Lo más publicado hoy"

  function search(term: string) {
    const clean = term.trim()
    const params = new URLSearchParams()
    if (clean) params.set("q", clean)
    if (location.region) params.set("region", location.region)
    if (location.comuna) params.set("comuna", location.comuna)
    const qs = params.toString()
    rememberSearch(clean)
    setMobileOpen(false)
    setPanelOpen(false)
    setActiveIndex(-1)
    inputRef.current?.blur()
    track("search_submit", { source: "search_dock", has_query: Boolean(clean), has_place: Boolean(location.region) })
    router.push(qs ? `/empleos?${qs}` : "/empleos")
  }

  function pick(item: Suggestion) {
    setQuery(item.label)
    track("search_suggestion_select", { kind: item.kind, typed_length: typed.length })
    search(item.label)
  }

  function fill(text: string) {
    setQuery(text)
    setActiveIndex(-1)
    setPanelOpen(true)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(text.length, text.length)
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (showPanel && activeIndex >= 0 && items[activeIndex]) pick(items[activeIndex])
    else search(query)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      if (!showPanel) {
        setPanelOpen(true)
        return
      }
      const step = e.key === "ArrowDown" ? 1 : -1
      setActiveIndex((i) => {
        const next = i + step
        if (next < -1) return items.length - 1
        if (next >= items.length) return -1
        return next
      })
    } else if ((e.key === "Tab" || e.key === "ArrowRight") && !e.shiftKey) {
      const el = e.currentTarget
      const atEnd = el.selectionStart === el.value.length && el.selectionEnd === el.value.length
      const active = activeIndex >= 0 ? items[activeIndex] : null
      if (active && e.key === "Tab") {
        e.preventDefault()
        fill(active.label)
      } else if (ghost && atEnd) {
        e.preventDefault()
        fill(query + ghost)
      }
    } else if (e.key === "Escape" && !showPanel && mobileOpen) {
      e.preventDefault()
      setMobileOpen(false)
    } else if (e.key === "Escape" && showPanel) {
      e.preventDefault()
      setPanelOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <>
      {/* Reserva espacio al final de la página para que la barra no tape el pie. */}
      <div
        aria-hidden="true"
        className="max-md:hidden"
        style={{ height: dockHeight > 0 ? `${dockHeight}px` : "calc(4.5rem + env(safe-area-inset-bottom))" }}
      />
      {isPhone && mobileOpen && (
        <button
          type="button"
          aria-label="Cerrar búsqueda"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-[59] bg-black/40 motion-safe:animate-in motion-safe:fade-in-0 md:hidden"
        />
      )}
      <div
        ref={dockRef}
        inert={hidden}
        style={inputFocused && keyboardInset > 0 ? { transform: `translateY(-${keyboardInset}px)` } : undefined}
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,opacity,translate] duration-300 ease-out sm:pb-5",
          mobileOpen && "max-md:z-[60]",
          hidden ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100",
        )}
      >
        <div className={cn("relative mx-auto max-w-3xl", !hidden && "pointer-events-auto")}>
          {showPanel && (
            <SuggestionPanel
              id={listId}
              items={items}
              typed={query}
              activeIndex={activeIndex}
              heading={heading}
              onPick={pick}
              onFill={(item) => fill(item.label)}
              onForget={(item) => {
                forgetSearch(item.label)
                setRecent(readRecentSearches())
                setActiveIndex(-1)
              }}
              onHover={setActiveIndex}
            />
          )}
          <form
            role="search"
            aria-label="Buscar empleos rápido"
            onSubmit={handleSubmit}
            className="glass glass-dense grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_auto] items-center gap-1.5 rounded-full p-1.5 focus-within:border-foreground/30 max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-2 max-md:rounded-[1.75rem] max-md:p-2 max-md:[--glass-bg:var(--background)]"
          >
            <label htmlFor={queryId} className="sr-only">
              Cargo, empresa o habilidad
            </label>
            <div className="flex min-h-10 items-center gap-2 rounded-full pl-3 pr-2 max-md:col-span-2 max-md:min-h-12 max-md:bg-muted/60">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="relative min-w-0 flex-1">
                {/* Texto fantasma: lo que falta para la primera sugerencia; Tab o → lo acepta */}
                {ghost && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center overflow-hidden text-base whitespace-pre sm:text-sm"
                  >
                    <span className="invisible">{query}</span>
                    <span className="text-muted-foreground/70">{ghost}</span>
                  </span>
                )}
                <input
                  ref={inputRef}
                  id={queryId}
                  type="search"
                  role="combobox"
                  autoComplete="off"
                  aria-autocomplete="both"
                  aria-expanded={showPanel}
                  aria-controls={showPanel ? listId : undefined}
                  aria-activedescendant={showPanel && activeIndex >= 0 ? `${listId}-op-${activeIndex}` : undefined}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setActiveIndex(-1)
                    setPanelOpen(true)
                  }}
                  onFocus={() => {
                    setInputFocused(true)
                    setRecent(readRecentSearches())
                    setPanelOpen(true)
                  }}
                  onBlur={() => {
                    setInputFocused(false)
                    setPanelOpen(false)
                    setActiveIndex(-1)
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Cargo o habilidad..."
                  className="relative h-9 w-full bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
                />
              </div>
            </div>

            <SearchDockLocation regions={regions} location={location} onChange={setLocation} />

            <button
              type="submit"
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90 max-md:min-h-12 max-md:px-6 max-md:text-sm sm:px-5 sm:text-sm"
            >
              Buscar
            </button>
          </form>
        </div>
      </div>
    </>
  )
}

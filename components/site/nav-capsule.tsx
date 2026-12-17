"use client"

import { ChevronRightIcon, PlusIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useRef, useState, type ComponentType } from "react"
import { cn } from "@/lib/utils"

// Cápsula de navegación inferior de vidrio, compartida por la plataforma (/app) y la web pública.
// El destino activo lleva una pastilla gris que se desliza; al bajar la página la cápsula se achica
// (solo íconos). Opcionalmente, un círculo «+» de vidrio separado a la derecha abre un menú hacia
// arriba; al achicarse, el «+» se une a la cápsula y al volver a crecer se separa otra vez.

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>

export interface NavCapsuleItem {
  href: string
  label: string
  icon: IconType
  active: boolean
}

export interface NavCapsuleMenuItem {
  href: string
  label: string
  description?: string
  icon: IconType
}

export interface NavCapsuleMenuGroup {
  title?: string
  items: NavCapsuleMenuItem[]
}

const EASE = "ease-[cubic-bezier(0.2,0.9,0.25,1)]"
const GLASS_SHADOW = "inset 0 1px 0 var(--glass-highlight), 0 18px 40px -14px rgb(0 0 0 / 0.3), 0 2px 6px -2px rgb(0 0 0 / 0.1)"
/**
 * Apaga el vidrio propio de una pieza (fondo, borde, sombra, brillo y desenfoque). Se usa cuando la cápsula
 * y el «+» se unen: los dos quedan sobre una sola placa de vidrio y se ven como una única pieza.
 */
const GLASS_OFF =
  "border-transparent bg-transparent shadow-none [-webkit-backdrop-filter:none] [backdrop-filter:none] before:opacity-0"

export function NavCapsule({
  items,
  label,
  pathname,
  className,
  menu,
}: {
  items: NavCapsuleItem[]
  label: string
  pathname: string
  className?: string
  /** Menú del botón «+». Sin él, la cápsula va sola y centrada. */
  menu?: { label: string; groups: NavCapsuleMenuGroup[] }
}) {
  const compact = useCompactOnScroll(pathname)
  const activeIndex = items.findIndex((item) => item.active)
  const columns = items.length
  const hasMenu = Boolean(menu)
  const [menuOpen, setMenuOpen] = useState(false)
  const [lastPath, setLastPath] = useState(pathname)
  const menuId = useId()
  const plusRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // Al cambiar de página el menú se cierra.
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return
    // Un cuadro después: el panel ya pasó a visible y el enlace puede recibir el foco.
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("a")?.focus())
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false)
        plusRef.current?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener("keydown", onKey)
    }
  }, [menuOpen])

  // Con el menú abierto la cápsula no se achica: el «+» queda separado y a la vista.
  const joined = hasMenu && compact && !menuOpen
  const shrunk = compact && !menuOpen

  // Ancho real (no max-width) para que la animación se vea desde el primer cuadro.
  // Siempre medido contra la pantalla (vw), nunca en %: el contenedor se ajusta al ancho de la cápsula y,
  // con %, durante la transición quedaba ancho y la cápsula se encogía pegada a la izquierda para luego
  // saltar al centro.
  const capsuleWidth = shrunk
    ? hasMenu
      ? "w-[12.5rem]"
      : "w-[15.5rem]"
    : hasMenu
      ? "w-[calc(min(28rem,100vw-1.5rem)-3.875rem)]"
      : "w-[min(28rem,100vw-1.5rem)]"

  return (
    <>
      {hasMenu && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className={cn(
            "fixed inset-0 z-30 bg-black/10 backdrop-blur-[2px] transition-opacity duration-200",
            menuOpen ? "opacity-100" : "pointer-events-none opacity-0",
            className,
          )}
        />
      )}

      <nav
        aria-label={label}
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
          className,
        )}
      >
        <div className={cn("relative flex items-center transition-[gap] duration-[220ms] motion-reduce:transition-none", EASE, joined ? "gap-0" : "gap-2")}>
          {/* Placa de vidrio única detrás de cápsula y «+» cuando se unen: mismo fondo, brillo y sombra para ambos. */}
          {hasMenu && (
            <span
              aria-hidden="true"
              className={cn(
                "glass glass-dense pointer-events-none absolute inset-0 rounded-full transition-opacity duration-[220ms] motion-reduce:transition-none",
                EASE,
                joined ? "opacity-100" : "opacity-0",
              )}
              style={{ boxShadow: GLASS_SHADOW }}
            />
          )}
          <ul
            className={cn(
              "glass glass-dense pointer-events-auto relative grid rounded-full transition-[width,padding,background-color,border-color,box-shadow] duration-[220ms] motion-reduce:transition-none",
              EASE,
              capsuleWidth,
              shrunk ? "p-0.5" : "p-1",
              joined && GLASS_OFF,
            )}
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              boxShadow: joined ? undefined : GLASS_SHADOW,
            }}
            data-compact={shrunk ? "" : undefined}
          >
            {activeIndex >= 0 && (
              <li
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute rounded-full bg-black/[0.07] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  shrunk ? "inset-y-0.5 left-0.5" : "inset-y-1 left-1",
                )}
                style={{
                  width: shrunk ? `calc((100% - 0.25rem) / ${columns})` : `calc((100% - 0.5rem) / ${columns})`,
                  transform: `translateX(${activeIndex * 100}%)`,
                }}
              />
            )}
            {items.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.href} className="relative">
                  <Link
                    href={item.href}
                    prefetch={false}
                    aria-current={item.active ? "page" : undefined}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-full px-1 text-[0.6875rem] transition-[color,min-height,gap] duration-[220ms] motion-reduce:transition-none",
                      EASE,
                      shrunk ? "min-h-10 gap-0" : "min-h-11 gap-0.5",
                      item.active ? "font-semibold text-foreground" : "text-foreground/60 hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("size-[1.125rem]", item.active && "stroke-[2.25]")} aria-hidden="true" />
                    <span
                      className={cn(
                        "max-w-full truncate leading-none transition-[max-height,opacity] motion-reduce:transition-none",
                        EASE,
                        shrunk ? "max-h-0 opacity-0 duration-[120ms]" : "max-h-4 opacity-100 duration-[220ms]",
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>

          {menu && (
            <>
              <button
                ref={plusRef}
                type="button"
                aria-label={menuOpen ? "Cerrar más opciones" : menu.label}
                aria-expanded={menuOpen}
                aria-controls={menuId}
                onClick={() => setMenuOpen((open) => !open)}
                className={cn(
                  "glass glass-dense pointer-events-auto grid shrink-0 place-items-center rounded-full text-foreground transition-[width,height,background-color,border-color,box-shadow,color] duration-[220ms] motion-reduce:transition-none",
                  EASE,
                  shrunk ? "h-[2.875rem] w-11" : "size-[3.375rem]",
                  joined && GLASS_OFF,
                  // Abierto: círculo oscuro macizo, sin el brillo ni el borde claro del vidrio que lo ensuciaban.
                  menuOpen &&
                    "border-transparent bg-[#181716] text-white [-webkit-backdrop-filter:none] [backdrop-filter:none] before:opacity-0 hover:bg-[#2b2927]",
                )}
                style={{
                  boxShadow: joined
                    ? undefined
                    : menuOpen
                      ? "0 18px 40px -14px rgb(0 0 0 / 0.45), 0 2px 6px -2px rgb(0 0 0 / 0.2)"
                      : GLASS_SHADOW,
                }}
              >
                <PlusIcon
                  className={cn("size-5 transition-transform duration-300 motion-reduce:transition-none", EASE, menuOpen && "rotate-45")}
                  aria-hidden="true"
                />
              </button>

              {/* Menú hacia arriba, anclado al «+»: se despliega desde la esquina inferior derecha. */}
              <div
                ref={panelRef}
                id={menuId}
                role="dialog"
                aria-label={menu.label}
                className={cn(
                  "glass glass-dense pointer-events-auto absolute right-0 bottom-[calc(100%+0.75rem)] w-[min(20rem,calc(100vw-1.5rem))] origin-bottom-right rounded-[1.75rem] p-2 duration-200 motion-reduce:transition-none",
                  EASE,
                  // Al abrir, la visibilidad cambia de inmediato (para poder enfocar); al cerrar espera a que termine el fundido.
                  menuOpen
                    ? "visible translate-y-0 scale-100 opacity-100 transition-[opacity,transform]"
                    : "invisible translate-y-2 scale-95 opacity-0 transition-[opacity,transform,visibility]",
                )}
                style={{ boxShadow: "inset 0 1px 0 var(--glass-highlight), 0 24px 60px -18px rgb(0 0 0 / 0.35), 0 2px 8px -2px rgb(0 0 0 / 0.1)" }}
              >
                {menu.groups.map((group, groupIndex) => (
                  <div key={group.title ?? groupIndex} className={cn(groupIndex > 0 && "mt-1 border-t border-black/[0.06] pt-1")}>
                    {group.title && <p className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{group.title}</p>}
                    <ul>
                      {group.items.map((entry) => {
                        const Icon = entry.icon
                        return (
                          <li key={entry.href}>
                            <Link
                              href={entry.href}
                              tabIndex={menuOpen ? undefined : -1}
                              onClick={() => setMenuOpen(false)}
                              className="flex min-h-14 items-center gap-3 rounded-[1.25rem] px-2.5 py-2 transition-colors hover:bg-black/[0.05] active:bg-black/[0.07]"
                            >
                              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-black/[0.05]" aria-hidden="true">
                                <Icon className="size-[1.125rem]" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium text-foreground">{entry.label}</span>
                                {entry.description && (
                                  <span className="block truncate text-xs text-muted-foreground">{entry.description}</span>
                                )}
                              </span>
                              <ChevronRightIcon className="size-4 shrink-0 text-foreground/40" aria-hidden="true" />
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </nav>
    </>
  )
}

/**
 * Se achica (solo íconos) al bajar y vuelve a su tamaño al subir, al llegar arriba o al cambiar de página.
 * Escucha el scroll de la página y de cualquier panel interno.
 */
function useCompactOnScroll(pathname: string) {
  const [compact, setCompact] = useState(false)
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setCompact(false)
  }

  useEffect(() => {
    // Por cada elemento que se desplaza: última posición y recorrido acumulado en la dirección actual.
    // Se achica tras bajar 12 px seguidos y vuelve tras subir 12 px, a cualquier velocidad de scroll.
    const state = new WeakMap<EventTarget, { y: number; run: number }>()
    function onScroll(event: Event) {
      const target = event.target === document ? window : event.target
      if (!target) return
      const el = target === window ? null : (target as HTMLElement)
      // Los carruseles horizontales no cuentan.
      if (el && el.scrollHeight <= el.clientHeight) return
      const y = el ? el.scrollTop : window.scrollY
      const prev = state.get(target) ?? { y, run: 0 }
      const delta = y - prev.y
      const run = delta === 0 ? prev.run : Math.sign(delta) === Math.sign(prev.run) ? prev.run + delta : delta
      state.set(target, { y, run })
      if (y < 48) setCompact(false)
      else if (run > 12) setCompact(true)
      else if (run < -12) setCompact(false)
    }
    window.addEventListener("scroll", onScroll, { capture: true, passive: true })
    return () => window.removeEventListener("scroll", onScroll, { capture: true })
  }, [])

  return compact
}

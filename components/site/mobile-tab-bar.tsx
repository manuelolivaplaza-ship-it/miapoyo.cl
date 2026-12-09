"use client"

import { BriefcaseIcon, FileTextIcon, SearchIcon, SparklesIcon, WalletIcon } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

// Barra de navegación inferior solo para teléfonos (< md). En tablet y escritorio
// sigue la barra de búsqueda flotante y la navegación del header.

export const OPEN_SEARCH_EVENT = "miapoyo:open-search"

export interface OpenSearchDetail {
  handled: boolean
}

// Páginas con su propia barra inferior o editor a pantalla completa.
const HIDDEN_ON = ["/cv/crear", "/crear-curriculum", "/embed", "/recuperar-clave", "/nueva-clave"]

const tabs = [
  { href: "/empleos", label: "Empleos", icon: BriefcaseIcon },
  { href: "/sueldos", label: "Sueldos", icon: WalletIcon },
  { href: null, label: "Buscar", icon: SearchIcon },
  { href: "/curriculum", label: "Currículum", icon: FileTextIcon },
  { href: "/asistente", label: "Asistente", icon: SparklesIcon },
] as const

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
}

export function MobileTabBar() {
  const pathname = usePathname()
  const router = useRouter()
  // Con el teclado abierto la barra estorba: se oculta mientras se escribe.
  const [typing, setTyping] = useState(false)

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => setTyping(isEditable(e.target))
    const onFocusOut = () => requestAnimationFrame(() => setTyping(isEditable(document.activeElement)))
    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("focusout", onFocusOut)
    return () => {
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", onFocusOut)
    }
  }, [])

  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null

  function openSearch() {
    const detail: OpenSearchDetail = { handled: false }
    window.dispatchEvent(new CustomEvent<OpenSearchDetail>(OPEN_SEARCH_EVENT, { detail }))
    // Donde la barra de búsqueda no existe (p. ej. /sueldos), se busca en Empleos.
    if (!detail.handled) router.push("/empleos#buscar")
  }

  return (
    <>
      {/* Reserva el alto de la barra para que no tape el final de la página. */}
      <div aria-hidden="true" className="h-[calc(3.75rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label="Navegación rápida"
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-200 md:hidden",
          typing && "translate-y-full",
        )}
      >
        <ul className="mx-auto grid h-[3.75rem] max-w-md grid-cols-5">
          {tabs.map(({ href, label, icon: Icon }) => {
            if (!href) {
              return (
                <li key={label} className="flex items-center justify-center">
                  <button
                    type="button"
                    onClick={openSearch}
                    aria-label="Buscar empleos"
                    className="flex size-12 items-center justify-center rounded-full bg-foreground text-background shadow-[0_6px_16px_-6px_rgb(0_0_0/0.45)] transition-transform active:scale-95"
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </button>
                </li>
              )
            }
            const active = pathname === href || pathname.startsWith(`${href}/`)
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground transition-colors active:bg-muted",
                    active && "font-medium text-foreground",
                  )}
                >
                  <Icon className={cn("size-5", active && "stroke-[2.25]")} aria-hidden="true" />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}

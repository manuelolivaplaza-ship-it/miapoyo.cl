"use client"

import { BriefcaseIcon, FileTextIcon, HouseIcon, SearchIcon, WalletIcon } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { NavCapsule } from "./nav-capsule"

// Navegación inferior de la web pública en teléfonos (< md): la misma cápsula de vidrio de la plataforma.
// En tablet y escritorio sigue la barra de búsqueda flotante y la navegación del header.
// La búsqueda se abre con el botón de lupa del header (MobileSearchButton).

export const OPEN_SEARCH_EVENT = "miapoyo:open-search"

export interface OpenSearchDetail {
  handled: boolean
}

// Páginas con su propia barra inferior o editor a pantalla completa.
const HIDDEN_ON = ["/cv/crear", "/crear-curriculum", "/embed", "/recuperar-clave", "/nueva-clave", "/empresas/panel", "/empresas/registro"]

/** Glifo vectorial limpio "AI" con el mismo trazo y proporción que los íconos Lucide de la barra. */
function AiTextIcon({ className, "aria-hidden": ariaHidden }: { className?: string; "aria-hidden"?: boolean | "true" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={ariaHidden}
    >
      <path d="M5 17.5 9.5 6.5 14 17.5" />
      <path d="M6.6 14h5.8" />
      <path d="M18.5 6.5v11" />
    </svg>
  )
}

const tabs = [
  { href: "/", label: "Inicio", icon: HouseIcon, exact: true },
  { href: "/empleos", label: "Empleos", icon: BriefcaseIcon },
  { href: "/sueldos", label: "Sueldos", icon: WalletIcon },
  { href: "/curriculum", label: "CV", icon: FileTextIcon },
  { href: "/asistente", label: "Asistente", icon: AiTextIcon },
]

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
}

export function MobileTabBar() {
  const pathname = usePathname()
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

  return (
    <>
      {/* Reserva el alto de la cápsula para que no tape el final de la página. */}
      <div aria-hidden="true" className="h-[calc(4.5rem+env(safe-area-inset-bottom))] md:hidden" />
      <NavCapsule
        label="Navegación rápida"
        pathname={pathname}
        className={cn("transition-transform duration-200 md:hidden", typing && "translate-y-[150%]")}
        items={tabs.map((tab) => ({
          href: tab.href,
          label: tab.label,
          icon: tab.icon,
          active: tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(`${tab.href}/`),
        }))}
      />
    </>
  )
}

/** Lupa del header en teléfonos: abre la barra de búsqueda; donde no existe, busca en Empleos. */
export function MobileSearchButton() {
  const router = useRouter()

  function openSearch() {
    const homeSearch = document.getElementById("abrir-busqueda-inicio")
    if (homeSearch?.getClientRects().length) {
      homeSearch.click()
      return
    }
    const detail: OpenSearchDetail = { handled: false }
    window.dispatchEvent(new CustomEvent<OpenSearchDetail>(OPEN_SEARCH_EVENT, { detail }))
    if (!detail.handled) router.push("/empleos#buscar")
  }

  return (
    <button
      type="button"
      onClick={openSearch}
      data-mobile-search
      aria-label="Buscar empleos"
      className="glass pointer-events-auto inline-flex size-11 items-center justify-center rounded-full md:hidden"
    >
      <SearchIcon className="size-[1.125rem]" aria-hidden="true" />
    </button>
  )
}

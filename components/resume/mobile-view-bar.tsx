"use client"

// Celular: barra inferior para cambiar entre editar el contenido, ver la hoja y el diseño. Reutiliza
// las barras laterales del editor (paneles de react-resizable-panels): «Contenido» abre la izquierda,
// «Diseño» la derecha en su modo de secciones y «Vista previa» cierra ambas. Solo una está abierta a la vez.
import { EyeIcon, PaletteIcon, PencilLineIcon } from "lucide-react"
import { useEffect, useRef } from "react"
import { useRightModeStore } from "@rr-web/builder/-store/right-mode"
import { useBuilderSidebar, useBuilderSidebarStore } from "@rr-web/builder/-store/sidebar"
import { useIsMobile } from "@rr-web/hooks/use-mobile"
import { cn } from "@/lib/utils"

type View = "content" | "preview" | "design"

const tabs: { view: View; label: string; icon: typeof EyeIcon }[] = [
  { view: "content", label: "Contenido", icon: PencilLineIcon },
  { view: "preview", label: "Vista previa", icon: EyeIcon },
  { view: "design", label: "Diseño", icon: PaletteIcon },
]

export function MobileViewBar() {
  const isMobile = useIsMobile()
  // Vuelve a dibujar cuando cambia la disposición de los paneles (abrir o cerrar una barra).
  const layout = useBuilderSidebarStore((state) => state.layout)
  const ready = useBuilderSidebarStore((state) => Boolean(state.leftSidebar && state.rightSidebar))
  const { toggleSidebar, isCollapsed } = useBuilderSidebar((state) => ({ toggleSidebar: state.toggleSidebar, isCollapsed: state.isCollapsed }))
  const mode = useRightModeStore((state) => state.mode)
  const setMode = useRightModeStore((state) => state.setMode)
  const started = useRef(false)
  const previous = useRef({ left: false, right: false })

  const leftOpen = ready && !isCollapsed("left")
  const rightOpen = ready && !isCollapsed("right")
  const active: View | null = leftOpen ? "content" : rightOpen ? (mode === "panel" ? "design" : null) : "preview"

  // Al entrar en celular se parte en «Contenido»: editar es lo principal. Se espera un instante a que
  // los paneles tomen sus tamaños de celular.
  useEffect(() => {
    if (!isMobile || !ready || started.current) return
    const timer = window.setTimeout(() => {
      started.current = true
      toggleSidebar("right", false)
      toggleSidebar("left", true)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [isMobile, ready, toggleSidebar])

  // Nunca dos paneles a la vez: se queda el que se abrió último (por ejemplo, el asistente o un cambio de diseño).
  useEffect(() => {
    if (!isMobile || !ready) return
    const left = !isCollapsed("left")
    const right = !isCollapsed("right")
    if (left && right) {
      if (!previous.current.right) toggleSidebar("left", false)
      else toggleSidebar("right", false)
    }
    previous.current = { left, right }
  }, [isMobile, ready, layout, isCollapsed, toggleSidebar])

  function select(view: View) {
    if (view === "content") {
      toggleSidebar("right", false)
      toggleSidebar("left", true)
    } else if (view === "design") {
      toggleSidebar("left", false)
      setMode("panel")
      toggleSidebar("right", true)
    } else {
      toggleSidebar("left", false)
      toggleSidebar("right", false)
    }
  }

  return (
    <nav
      aria-label="Vista del editor"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-3 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden"
    >
      <div className="grid grid-cols-3 gap-2">
        {tabs.map(({ view, label, icon: Icon }) => {
          const selected = active === view
          return (
            <button
              key={view}
              type="button"
              aria-pressed={selected}
              disabled={!ready}
              onClick={() => select(view)}
              className={cn(
                "inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-medium transition-colors disabled:opacity-50",
                selected ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

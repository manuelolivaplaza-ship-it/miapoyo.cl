"use client"

import { ArrowLeftIcon, CircleHelpIcon, HistoryIcon, SquarePenIcon } from "lucide-react"
import { useId, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react"
import { cn } from "@/lib/utils"
import { STARTER_META, type StarterId } from "./tool-style"

const COLLAPSED_WIDTH = 72
const MIN_WIDTH = 224
const MAX_WIDTH = 420
const DEFAULT_WIDTH = 272
/** Si al arrastrar el borde queda más angosta que esto, se pliega al riel de íconos. */
const COLLAPSE_BELOW = 160

/**
 * Barra lateral del asistente dentro de la plataforma (escritorio): volver, nueva conversación, las
 * herramientas con su color y el historial. Sin las secciones de la plataforma: el chat es un espacio propio.
 * Un clic en su fondo la pliega o la abre (cursor ↔) y su borde derecho se arrastra para cambiar el ancho.
 */
export function AppAssistantSidebar({
  tools,
  signedIn,
  busy,
  onBack,
  onNewConversation,
  onTool,
  onHistory,
  onHelp,
}: {
  tools: StarterId[]
  signedIn: boolean
  busy: boolean
  onBack: () => void
  onNewConversation: () => void
  onTool: (id: StarterId) => void
  onHistory: () => void
  onHelp: () => void
}) {
  const id = useId()
  const [collapsed, setCollapsed] = useState(false)
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const [resizing, setResizing] = useState(false)
  const shownWidth = collapsed ? COLLAPSED_WIDTH : width
  const label = cn("truncate", collapsed && "sr-only")
  const row = cn(
    "pointer-events-auto flex min-h-10 w-full items-center gap-3 rounded-full text-left text-[0.8125rem] text-foreground/80 transition-colors hover:bg-black/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
    collapsed ? "justify-center px-0" : "px-2.5",
  )
  const toggleLabel = collapsed ? "Expandir barra lateral" : "Plegar barra lateral"

  function resizeTo(next: number) {
    if (next < COLLAPSE_BELOW) {
      setCollapsed(true)
      return
    }
    setCollapsed(false)
    setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(next))))
  }

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    const startX = event.clientX
    const startWidth = shownWidth
    handle.setPointerCapture(event.pointerId)
    setResizing(true)
    const previousCursor = document.body.style.cursor
    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"

    const move = (moveEvent: PointerEvent) => resizeTo(startWidth + moveEvent.clientX - startX)
    const end = () => {
      setResizing(false)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = ""
      handle.removeEventListener("pointermove", move)
      handle.removeEventListener("pointerup", end)
      handle.removeEventListener("pointercancel", end)
    }
    handle.addEventListener("pointermove", move)
    handle.addEventListener("pointerup", end)
    handle.addEventListener("pointercancel", end)
  }

  function resizeWithKeys(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 48 : 16
    if (event.key === "ArrowLeft") resizeTo(shownWidth - step)
    else if (event.key === "ArrowRight") resizeTo(collapsed ? MIN_WIDTH : shownWidth + step)
    else if (event.key === "Home") resizeTo(MIN_WIDTH)
    else if (event.key === "End") resizeTo(MAX_WIDTH)
    else return
    event.preventDefault()
  }

  return (
    <aside
      id={id}
      aria-label="Herramientas del asistente"
      style={{ width: shownWidth }}
      className={cn(
        "group/sidebar relative col-start-1 row-start-1 hidden min-h-0 shrink-0 overflow-x-hidden overflow-y-auto bg-[#f4f5f7] [scrollbar-width:thin] lg:block",
        !resizing && "motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.2,0.75,0.25,1)]",
      )}
    >
      {/* Fondo: un clic en cualquier parte vacía pliega o abre la barra */}
      <button
        type="button"
        aria-controls={id}
        aria-expanded={!collapsed}
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={() => setCollapsed((value) => !value)}
        className="absolute inset-0 cursor-ew-resize focus-visible:-outline-offset-2"
      />

      {/* Los controles conservan sus propios clics sobre el fondo plegable */}
      <div className={cn("pointer-events-none relative flex min-h-full flex-col", collapsed ? "px-3" : "px-4")}>
        <div className="pt-4 pb-3">
          <button
            type="button"
            onClick={onBack}
            title="Volver"
            className={cn(
              "pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-white text-sm font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] transition-colors hover:bg-white/70",
              collapsed ? "w-12 justify-center" : "px-4",
            )}
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            <span className={label}>Volver</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onNewConversation}
          title="Nueva conversación"
          className={cn(
            "pointer-events-auto inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full bg-[#0e1d1b] text-sm font-semibold text-white transition-opacity hover:opacity-90",
            collapsed ? "w-12 justify-center" : "w-full px-4",
          )}
        >
          <SquarePenIcon className="size-4" aria-hidden="true" />
          <span className={label}>Nueva conversación</span>
        </button>

        <nav aria-label="Herramientas" className="mt-6">
          {!collapsed && (
            <h2 className="mb-1.5 px-2.5 text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">Herramientas</h2>
          )}
          <ul className="space-y-0.5">
            {tools.map((tool) => {
              const { title, icon: Icon, tint, ink } = STARTER_META[tool]
              return (
                <li key={tool}>
                  <button type="button" disabled={busy} onClick={() => onTool(tool)} title={title} className={row}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className={label}>{title}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {signedIn && (
          <div className="mt-6">
            {!collapsed && (
              <h2 className="mb-1.5 px-2.5 text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">
                Conversaciones
              </h2>
            )}
            <button type="button" onClick={onHistory} title="Conversaciones guardadas" className={row}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-foreground/70 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]">
                <HistoryIcon className="size-4" aria-hidden="true" />
              </span>
              <span className={label}>Conversaciones guardadas</span>
            </button>
          </div>
        )}

        <div className="mt-auto pt-6 pb-4">
          <button type="button" onClick={onHelp} title="Cómo funciona" className={row}>
            <span className="grid size-8 shrink-0 place-items-center text-foreground/60">
              <CircleHelpIcon className="size-4" aria-hidden="true" />
            </span>
            <span className={label}>Cómo funciona</span>
          </button>
        </div>
      </div>

      {/* Borde derecho: se arrastra para cambiar el ancho (o con las flechas del teclado) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Cambiar el ancho de la barra lateral"
        aria-controls={id}
        aria-valuemin={COLLAPSED_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={shownWidth}
        tabIndex={0}
        onPointerDown={startResize}
        onKeyDown={resizeWithKeys}
        onDoubleClick={() => resizeTo(DEFAULT_WIDTH)}
        className="group/handle absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize focus-visible:outline-none"
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 right-0 w-0.5 bg-transparent transition-colors group-hover/handle:bg-black/15 group-focus-visible/handle:bg-[#0b7fd1]",
            resizing && "bg-black/25",
          )}
        />
      </div>
    </aside>
  )
}

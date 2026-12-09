"use client"

// Chat del asistente del editor de CV. Ocupa la barra derecha del editor, que alterna entre el chat
// y las secciones de diseño (botón «Asistente» y riel de íconos). Puede:
// - cambiar el diseño (plantilla, colores, tipografía, márgenes, columnas, secciones, foto), con IA
//   o con órdenes que entiende sin IA, y deshacer cada cambio;
// - proponer ajustes de texto (acortar, mejorar, adaptar a una oferta, traducir) para aceptar;
// - revisar el CV con el puntaje de MiApoyo.
// Cada cambio se refleja en la hoja y en los paneles laterales, que destacan la sección tocada.
import {
  ArrowClockwiseIcon, ArrowUUpLeftIcon, ArrowUpIcon, BriefcaseIcon, ChatCircleTextIcon, CheckIcon, EyeIcon,
  PaletteIcon, PencilSimpleLineIcon, ListChecksIcon, SlidersHorizontalIcon, XIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { useRevisionStore } from "@rr-web/builder/-store/revision"
import { useRightModeStore } from "@rr-web/builder/-store/right-mode"
import { useBuilderSidebar, useBuilderSidebarStore } from "@rr-web/builder/-store/sidebar"
import { useResumeStore } from "@rr-web/components/resume/use-resume"
import { track } from "@/lib/analytics"
import { applyOps, describeOps, designSummary, type AppliedOp, type AssistantOp, type OpChange } from "@/lib/resume/assistant-ops"
import { interpretLocal } from "@/lib/resume/assistant-local"
import { applyProposal, fromReactiveResume, type Projection } from "@/lib/resume/rr-bridge"
import { scoreResume } from "@/lib/resume/score"
import { applyEdit, editableProse, inferEdit, type EditPlan, type Proposal } from "@/lib/resume/suggestions"
import { cn } from "@/lib/utils"

type Turn =
  | { id: number; role: "user"; text: string }
  | {
      id: number
      role: "assistant"
      text: string
      ai?: boolean
      changes?: OpChange[]
      inverse?: AppliedOp[]
      undone?: boolean
      proposal?: { base: Projection; result: Proposal; status: "pending" | "applied" | "discarded" | "stale" }
      list?: string[]
    }

type NewTurn = Omit<Extract<Turn, { role: "user" }>, "id"> | Omit<Extract<Turn, { role: "assistant" }>, "id">

const rightPanels = new Set(["template", "layout", "typography", "design", "page", "notes", "export", "information"])

const suggestions: { group: string; icon: typeof PaletteIcon; items: string[] }[] = [
  { group: "Diseño", icon: PaletteIcon, items: ["Usa colores azul marino", "Títulos más grandes", "Pasa a dos columnas", "Que quepa en una página", "Plantilla más moderna", "Letra Merriweather"] },
  { group: "Textos", icon: PencilSimpleLineIcon, items: ["Mejora la redacción", "Hazlo más corto", "Adáptalo a la oferta", "Tradúcelo al inglés"] },
  { group: "Revisión", icon: ListChecksIcon, items: ["¿Qué le falta a mi CV?"] },
]

const reviewPattern = /\b(que le falta|revis|como esta|como va|puntaje|mejorar mi cv|que mejoro|consejos?)\b/

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
}

function useAssistantSwitch() {
  const mode = useRightModeStore((state) => state.mode)
  const setMode = useRightModeStore((state) => state.setMode)
  // Se vuelve a dibujar cuando cambia la disposición de los paneles (abrir o cerrar la barra).
  useBuilderSidebarStore((state) => state.layout)
  const { toggleSidebar, isCollapsed } = useBuilderSidebar((state) => ({ toggleSidebar: state.toggleSidebar, isCollapsed: state.isCollapsed }))
  const collapsed = isCollapsed("right")
  return {
    active: mode === "chat" && !collapsed,
    collapsed,
    toggle: () => {
      if (isCollapsed("right")) { toggleSidebar("right", true); setMode("chat"); return }
      setMode(mode === "chat" ? "panel" : "chat")
    },
  }
}

/** Celular: botón flotante sobre la hoja para abrir el chat cuando la barra derecha está cerrada. */
export function AssistantFab() {
  const { collapsed, toggle } = useAssistantSwitch()
  const { isCollapsed } = useBuilderSidebar((state) => ({ isCollapsed: state.isCollapsed }))
  // Solo en la vista previa: con el contenido abierto la hoja queda tapada.
  if (!collapsed || !isCollapsed("left")) return null
  return (
    <button type="button" onClick={toggle}
      className="absolute right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 inline-flex h-12 items-center gap-2 rounded-full bg-foreground pr-5 pl-4 text-sm font-medium text-background shadow-[0_18px_40px_-16px_rgb(0_0_0/0.6)] md:hidden">
      <ChatCircleTextIcon className="size-5" weight="fill" /> Asistente
    </button>
  )
}

/** Botón del encabezado: abre la barra derecha en el chat o vuelve a las secciones de diseño. */
export function AssistantToggle() {
  const { active, toggle } = useAssistantSwitch()
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={toggle}
      aria-label={active ? "Ver diseño" : "Asistente"}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors max-md:size-11 max-md:justify-center max-md:rounded-full max-md:px-0",
        active ? "bg-secondary text-foreground" : "bg-primary text-primary-foreground hover:bg-primary/85")}
    >
      <ChatCircleTextIcon className="size-4" weight="fill" />
      <span className="hidden sm:inline">{active ? "Ver diseño" : "Asistente"}</span>
    </button>
  )
}

export function AssistantChat({ offer, onOffer }: {
  offer: string
  onOffer: (value: string) => void
}) {
  const id = useId()
  const data = useResumeStore((state) => state.resume?.data)
  const bump = useRevisionStore((state) => state.bump)
  const { toggleSidebar, isCollapsed } = useBuilderSidebar((state) => ({ toggleSidebar: state.toggleSidebar, isCollapsed: state.isCollapsed }))
  const setMode = useRightModeStore((state) => state.setMode)
  const setPulse = useRightModeStore((state) => state.setPulse)
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [consent, setConsent] = useState(false)
  const [available, setAvailable] = useState<boolean | null>(null)
  const [showOffer, setShowOffer] = useState(false)
  const nextId = useRef(1)
  const request = useRef<AbortController | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)

  const projection = data ? fromReactiveResume(data) : null
  const score = projection ? scoreResume(projection.resume) : null

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/cv/asistente", { signal: controller.signal })
      .then((response) => response.json() as Promise<{ available?: boolean }>)
      .then((value) => setAvailable(Boolean(value.available)))
      .catch(() => { if (!controller.signal.aborted) setAvailable(false) })
    return () => controller.abort()
  }, [])

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" })
  }, [turns, busy])

  const push = (turn: NewTurn) => setTurns((list) => [...list.slice(-40), { ...turn, id: nextId.current++ } as Turn])
  const patch = (turnId: number, change: Partial<Extract<Turn, { role: "assistant" }>>) =>
    setTurns((list) => list.map((turn) => (turn.id === turnId && turn.role === "assistant" ? { ...turn, ...change } : turn)))

  // Después de un cambio: el chat sigue a la vista. Si tocó secciones de la izquierda, se muestran ahí;
  // las de diseño (derecha) se marcan en el riel de íconos hasta que la persona pida verlas.
  function announce(panels: string[]) {
    setPulse(panels)
    const left = panels.find((panel) => !rightPanels.has(panel))
    if (!left) return
    if (isCollapsed("left")) toggleSidebar("left", true)
    window.setTimeout(() => document.getElementById("sidebar-" + left)?.scrollIntoView({ block: "start", behavior: "smooth" }), 120)
  }

  // «Ver en el panel»: cambia la barra derecha a diseño y lleva a la sección (solo abre lo que esté cerrado).
  function reveal(panels: string[]) {
    const target = panels.find((panel) => rightPanels.has(panel)) ?? panels[0]
    if (!target) return
    const side = rightPanels.has(target) ? "right" : "left"
    if (isCollapsed(side)) toggleSidebar(side, true)
    if (side === "right") {
      setMode("panel")
      bump([target])
    }
    window.setTimeout(() => {
      document.getElementById("sidebar-" + target)?.scrollIntoView({ block: "start", behavior: "smooth" })
    }, 160)
  }

  function apply(ops: AssistantOp[] | AppliedOp[]) {
    let inverse: AppliedOp[] = []
    useResumeStore.getState().updateResumeData((draft) => { inverse = applyOps(draft, ops as AppliedOp[]) })
    return inverse
  }

  async function send(raw: string) {
    const message = raw.trim()
    if (!message || busy || !data || !projection || !score) return
    setInput("")
    push({ role: "user", text: message })
    setBusy(true)
    const before = data
    const history = turns.slice(-8).map((turn) => ({ role: turn.role, text: turn.text.slice(0, 1200) }))
    let reply = ""
    let ops: AssistantOp[] = []
    let plan: EditPlan | null = null
    let ai = false
    let list: string[] | undefined

    if (consent && available) {
      const controller = new AbortController()
      request.current = controller
      try {
        const response = await fetch("/api/cv/asistente", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({
            message, history, design: designSummary(data), consent: true,
            fields: editableProse(projection.resume).slice(0, 40).map(({ key, label, text }) => ({ key, label: label.slice(0, 180), text: text.slice(0, 1800) })),
            score: score.value, improvements: score.improvements, hasOffer: Boolean(offer.trim()),
          }),
        })
        const value = await response.json()
        if (response.ok) {
          ai = true
          reply = value.reply
          ops = value.ops ?? []
          if (value.edit?.action && value.edit.action !== "none") plan = { action: value.edit.action, focus: value.edit.focus ?? [] }
          track("cv_ai_edit", { stage: "assistant", ops: ops.length })
        } else {
          reply = value.message ?? ""
        }
      } catch {
        // Sin respuesta de la IA: se sigue con las órdenes locales.
      } finally {
        request.current = null
      }
    }

    if (!ai) {
      const local = interpretLocal(message, data)
      if (local) {
        ops = local.ops
        reply = [reply, local.reply].filter(Boolean).join(" ")
      } else if (reviewPattern.test(normalize(message))) {
        reply = score.improvements.length
          ? `Tu CV tiene ${score.value} de 100 en la revisión de MiApoyo. Esto es lo que más suma:`
          : `Tu CV tiene ${score.value} de 100: cumple los criterios que revisamos. Antes de enviarlo, confirma fechas y datos de contacto.`
        list = score.improvements
      } else {
        const local = inferEdit(message, Boolean(offer.trim()))
        if (local.action !== "unsupported") plan = local
        else if (!reply) reply = "No entendí ese pedido sin IA. Prueba con algo como «usa colores verdes», «títulos más grandes» o «hazlo más corto», o activa la IA abajo."
      }
    }

    let changes: OpChange[] | undefined
    let inverse: AppliedOp[] | undefined
    if (ops.length) {
      changes = describeOps(before, ops)
      inverse = apply(ops)
      if (!inverse.length) {
        changes = undefined
        reply = useResumeStore.getState().resume?.isLocked ? "El CV está bloqueado. Desbloquéalo en el menú del nombre para hacer cambios." : reply || "No encontré cambios válidos para aplicar."
      } else {
        const panels = [...new Set(changes.map((change) => change.panel))]
        bump(panels)
        announce(panels)
      }
    }

    let proposal: Extract<Turn, { role: "assistant" }>["proposal"]
    if (plan) {
      const result = applyEdit(projection.resume, plan, offer)
      if (result.changes.length) {
        proposal = { base: projection, result, status: "pending" }
        if (!reply) reply = "Preparé una sugerencia con lo que ya escribiste. Revísala antes de aplicarla."
      } else {
        reply = [reply, result.notice ?? (plan.action === "tailor" && !offer.trim() ? "Pega la oferta con el botón de maletín para adaptarlo." : "Con lo que hay escrito, este ajuste no produce cambios.")].filter(Boolean).join(" ")
      }
    }

    push({ role: "assistant", text: reply || "Listo.", ai, changes, inverse, proposal, list })
    setBusy(false)
    window.requestAnimationFrame(() => field.current?.focus())
  }

  function undo(turn: Extract<Turn, { role: "assistant" }>) {
    if (!turn.inverse || turn.undone) return
    apply(turn.inverse)
    const panels = [...new Set((turn.changes ?? []).map((change) => change.panel))]
    bump(panels)
    patch(turn.id, { undone: true })
  }

  function acceptProposal(turn: Extract<Turn, { role: "assistant" }>) {
    const current = useResumeStore.getState().resume?.data
    if (!turn.proposal || !current) return
    if (JSON.stringify(fromReactiveResume(current).resume) !== JSON.stringify(turn.proposal.base.resume)) {
      patch(turn.id, { proposal: { ...turn.proposal, status: "stale" } })
      return
    }
    const { base, result } = turn.proposal
    useResumeStore.getState().updateResumeData((draft) => applyProposal(draft, base, result.resume))
    bump(["summary", "experience", "education", "certifications", "languages", "basics"])
    patch(turn.id, { proposal: { ...turn.proposal, status: "applied" } })
  }

  const aiOn = consent && Boolean(available)

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="flex h-full flex-col bg-background"
    >
      {/* Encabezado */}
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background">
          <ChatCircleTextIcon className="size-5" weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-titulo`} className="text-sm font-semibold">Asistente de tu CV</h2>
          <p className="truncate text-xs text-muted-foreground">{aiOn ? "Asistencia con IA activa" : "Órdenes rápidas sin IA"}{score ? ` · Revisión ${score.value}/100` : ""}</p>
        </div>
        {turns.length > 0 && (
          <button type="button" onClick={() => setTurns([])} title="Nueva conversación" aria-label="Nueva conversación"
            className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
            <ArrowClockwiseIcon className="size-4" />
          </button>
        )}
        <button type="button" onClick={() => setMode("panel")} title="Ver las secciones de diseño" aria-label="Ver las secciones de diseño"
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
          <SlidersHorizontalIcon className="size-4" />
        </button>
      </header>

      {/* Conversación */}
      <div ref={scroller} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {turns.length === 0 && (
          <div className="space-y-5">
            <div>
              <p className="text-[0.9375rem] font-semibold tracking-tight">¿Qué quieres cambiar?</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Pide cambios de diseño y los aplico en la hoja y en el panel. También puedo ajustar tus textos o revisar el CV.
              </p>
            </div>
            {suggestions.map(({ group, icon: Icon, items }) => (
              <div key={group}>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Icon className="size-3.5" /> {group}</p>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((item) => (
                    <button key={item} type="button" onClick={() => void send(item)} disabled={busy || !data}
                      className="rounded-full border px-3 py-1.5 text-xs transition-colors hover:border-foreground/40 hover:bg-muted disabled:opacity-50">
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {turns.map((turn) => turn.role === "user" ? (
          <p key={turn.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-sm leading-relaxed text-background">
            {turn.text}
          </p>
        ) : (
          <div key={turn.id} className="fade-rise max-w-[94%] space-y-2.5">
            <p className="text-sm leading-relaxed">{turn.text}</p>
            {turn.list && turn.list.length > 0 && (
              <ul className="space-y-1.5 rounded-xl border bg-muted/40 p-3 text-xs leading-relaxed">
                {turn.list.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true">·</span>{item}</li>)}
              </ul>
            )}
            {turn.changes && turn.changes.length > 0 && (
              <div className={cn("overflow-hidden rounded-xl border", turn.undone && "opacity-60")}>
                <ul className="divide-y">
                  {turn.changes.map((change, index) => (
                    <li key={index} className="flex items-center gap-2.5 px-3 py-2 text-xs">
                      {change.swatch
                        ? <span className="size-4 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: change.swatch }} aria-hidden="true" />
                        : <CheckIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                      <span className="font-medium">{change.label}</span>
                      <span className="ml-auto truncate text-right text-muted-foreground">{change.detail}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-1 border-t bg-muted/40 px-1.5 py-1">
                  <button type="button" onClick={() => reveal([...new Set(turn.changes!.map((c) => c.panel))])}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium hover:bg-background">
                    <EyeIcon className="size-3.5" /> Ver en el panel
                  </button>
                  {turn.undone ? (
                    <span className="ml-auto px-2 text-xs text-muted-foreground">Deshecho</span>
                  ) : (
                    <button type="button" onClick={() => undo(turn)}
                      className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium hover:bg-background">
                      <ArrowUUpLeftIcon className="size-3.5" /> Deshacer
                    </button>
                  )}
                </div>
              </div>
            )}
            {turn.proposal && (
              <div className="overflow-hidden rounded-xl border">
                <ul className="max-h-64 divide-y overflow-y-auto">
                  {turn.proposal.result.changes.map((change, index) => (
                    <li key={index} className="space-y-1 px-3 py-2.5 text-xs leading-relaxed">
                      <p className="font-medium">{change.label}</p>
                      <p className="whitespace-pre-line text-muted-foreground line-through decoration-foreground/30">{change.before}</p>
                      <p className="whitespace-pre-line">{change.after}</p>
                    </li>
                  ))}
                </ul>
                {turn.proposal.result.notice && <p className="border-t px-3 py-2 text-xs text-muted-foreground">{turn.proposal.result.notice}</p>}
                <div className="flex items-center gap-1.5 border-t bg-muted/40 p-1.5">
                  {turn.proposal.status === "pending" ? (
                    <>
                      <button type="button" onClick={() => acceptProposal(turn)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background hover:bg-foreground/85">
                        <CheckIcon className="size-3.5" /> Aplicar
                      </button>
                      <button type="button" onClick={() => patch(turn.id, { proposal: { ...turn.proposal!, status: "discarded" } })}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium hover:bg-background">
                        <XIcon className="size-3.5" /> Descartar
                      </button>
                    </>
                  ) : (
                    <span className="px-2 py-1.5 text-xs text-muted-foreground">
                      {{ applied: "Aplicado. Puedes revertirlo con Deshacer (Ctrl+Z).", discarded: "Descartado.", stale: "El CV cambió desde esta sugerencia. Pídela de nuevo." }[turn.proposal.status]}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {busy && (
          <p className="flex items-center gap-1 text-muted-foreground" aria-label="El asistente está respondiendo">
            {[0, 1, 2].map((dot) => (
              <span key={dot} className="size-1.5 rounded-full bg-current" style={{ animation: `typing-dot 1.2s ${dot * 0.15}s infinite` }} />
            ))}
          </p>
        )}
      </div>

      {/* Oferta */}
      {showOffer && (
        <div className="border-t px-4 py-3">
          <label htmlFor={`${id}-oferta`} className="text-xs font-medium">Oferta de trabajo</label>
          <textarea id={`${id}-oferta`} rows={3} maxLength={10_000} value={offer} onChange={(event) => onOffer(event.target.value)}
            placeholder="Pega las funciones y requisitos del aviso…"
            className="mt-1.5 w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:border-foreground/40" />
        </div>
      )}

      {/* Escribir */}
      <form className="border-t p-3" onSubmit={(event) => { event.preventDefault(); void send(input) }}>
        <div className="flex items-end gap-2 rounded-xl border bg-background p-1.5 focus-within:border-foreground/40">
          <button type="button" onClick={() => setShowOffer(!showOffer)} title="Pegar una oferta" aria-label="Pegar una oferta" aria-pressed={showOffer}
            className={cn("grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground", (showOffer || offer.trim()) && "text-foreground")}>
            <BriefcaseIcon className="size-4" weight={offer.trim() ? "fill" : "regular"} />
          </button>
          <label htmlFor={`${id}-mensaje`} className="sr-only">Mensaje para el asistente</label>
          <textarea
            ref={field}
            id={`${id}-mensaje`}
            rows={1}
            maxLength={800}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(input) } }}
            placeholder="Ej.: títulos en azul y más grandes"
            className="max-h-32 min-h-9 flex-1 resize-none bg-transparent py-2 text-sm outline-none field-sizing-content"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Enviar"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground text-background transition-opacity disabled:opacity-30">
            <ArrowUpIcon className="size-4" weight="bold" />
          </button>
        </div>
        <label className="mt-2 flex items-start gap-2 px-1 text-[0.6875rem] leading-relaxed text-muted-foreground">
          <input type="checkbox" checked={consent} disabled={available === false} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 accent-foreground" />
          <span>
            {available === false
              ? "La IA no está disponible ahora; sigo con órdenes rápidas."
              : <>Usar IA: envío tu pedido, el diseño y los textos del CV al proveedor externo de IA, sin RUT, correos ni teléfonos. <Link href="/privacidad" target="_blank" className="underline underline-offset-2">Privacidad</Link></>}
          </span>
        </label>
      </form>
    </section>
  )
}

import { ArrowUpRightIcon, CornerDownLeftIcon } from "lucide-react"
import type { CSSProperties } from "react"
import type { ToolId } from "@/lib/assistant/cards"
import { cn } from "@/lib/utils"
import { TOOL_META } from "./chat-tool-panel"
import { STARTER_META, welcomeStarters, type StarterId } from "./tool-style"

const STARTERS: ToolId[] = ["empleos", "entrevista", "aviso", "sueldo", "carta"]

const SHORT: Record<ToolId, string> = {
  empleos: "Buscar empleos",
  aviso: "Analizar un aviso",
  sueldo: "¿Es buena mi oferta?",
  entrevista: "Practicar entrevista",
  carta: "Carta de presentación",
}

/** Preguntas listas para enviar: muestran de un vistazo qué sabe hacer el asistente. */
export function promptSuggestions(cargoName?: string) {
  return [
    cargoName ? `Busca ofertas de ${cargoName.toLowerCase()} para mí` : "Busca empleos remotos de analista de datos",
    "¿Cuánto gana un técnico en enfermería en el Biobío?",
    "¿Cómo explico un año sin trabajar en una entrevista?",
    "¿Qué me corresponde si me despiden?",
  ]
}

function Suggestions({
  onPrompt,
  cargoName,
  className,
}: {
  onPrompt: (text: string) => void
  cargoName?: string
  className?: string
}) {
  return (
    <ul aria-label="Preguntas de ejemplo" className={cn("flex flex-wrap justify-center gap-2", className)}>
      {promptSuggestions(cargoName).map((text) => (
        <li key={text} className="max-w-full">
          <button
            type="button"
            onClick={() => onPrompt(text)}
            className="group inline-flex max-w-full items-center gap-2 rounded-full bg-white px-3.5 py-2 text-left text-[0.8125rem] text-foreground/80 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.09)] transition-[box-shadow,color] hover:text-foreground hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.2)]"
          >
            <span className="truncate">{text}</span>
            <CornerDownLeftIcon className="size-3.5 shrink-0 text-foreground/30 transition-colors group-hover:text-foreground/70" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Saludo al centro y, en el teléfono, tarjetas deslizables y preguntas de ejemplo sobre el campo de texto. */
export function ChatWelcome({
  onTool,
  onPrompt,
  embeddedInApp = false,
  withOffers = false,
  firstName,
  cargoName,
  signedIn,
}: {
  onTool: (tool: StarterId) => void
  onPrompt: (text: string) => void
  embeddedInApp?: boolean
  withOffers?: boolean
  firstName?: string
  cargoName?: string
  signedIn: boolean
}) {
  const Heading = embeddedInApp ? "h2" : "h1"
  const starters: StarterId[] = embeddedInApp ? welcomeStarters(withOffers) : STARTERS
  return (
    <div className="flex w-full flex-1 flex-col lg:justify-end">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-8 text-center lg:flex-none lg:pb-7">
        <span
          aria-hidden="true"
          className="mb-5 grid size-14 place-items-center rounded-[1.25rem] bg-[conic-gradient(from_140deg,#7a22d4,#3346d3,#0c8f68,#c46a00,#7a22d4)] p-[2px] shadow-[0_18px_40px_-18px_rgb(91_26_156/0.55)] lg:hidden"
        >
          <span className="grid size-full place-items-center rounded-[1.125rem] bg-white">
            <span className="size-5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#b98cf5,#7a22d4_55%,#3346d3)]" />
          </span>
        </span>
        <Heading className="display text-[1.875rem] leading-[1.08] text-balance text-foreground sm:text-[2.375rem]">
          {firstName ? `Hola, ${firstName}. ¿En qué te ayudo?` : "¿En qué te puedo ayudar?"}
        </Heading>
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
          {signedIn
            ? "Busca empleos, practica entrevistas con nota y compara ofertas con el INE, con tu perfil como contexto."
            : "Busca empleos, practica entrevistas con nota y compara ofertas con el INE. Gratis con tu cuenta."}
        </p>
      </div>

      <div className="lg:hidden">
        <ul
          aria-label="Herramientas para empezar"
          className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4 pb-3"
        >
          {starters.map((id) => {
            const { title, detail, icon: Icon, tint, ink } = STARTER_META[id]
            return (
              <li key={id} className="flex shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => onTool(id)}
                  className="flex w-[11.5rem] flex-col rounded-[1.25rem] bg-white px-3.5 py-3 text-left shadow-[inset_0_0_0_1px_rgb(0_0_0/0.09)] transition-shadow active:bg-[#f7f7f6]"
                >
                  <span className="grid size-9 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="mt-2 text-sm font-semibold text-foreground">{title}</span>
                  <span className="mt-0.5 line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground">{detail}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <ul aria-label="Preguntas de ejemplo" className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
          {promptSuggestions(cargoName).map((text) => (
            <li key={text} className="shrink-0">
              <button
                type="button"
                onClick={() => onPrompt(text)}
                className="rounded-full bg-white px-3.5 py-2 text-[0.8125rem] whitespace-nowrap text-foreground/80 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.09)] active:bg-[#f7f7f6]"
              >
                {text}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * Herramientas del asistente como tarjetas bajo el campo de texto (escritorio, dentro de la plataforma):
 * buscar empleos, practicar entrevistas, analizar avisos y evaluar sueldos, más preguntas de ejemplo.
 */
export function WelcomeToolCards({
  onTool,
  onPrompt,
  onHelp,
  withOffers = false,
  cargoName,
  className,
}: {
  onTool: (tool: StarterId) => void
  onPrompt: (text: string) => void
  onHelp: () => void
  withOffers?: boolean
  cargoName?: string
  className?: string
}) {
  return (
    <div className={className}>
      <ul aria-label="Herramientas del asistente" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {welcomeStarters(withOffers).map((id, index) => {
          const { title, detail, icon: Icon, tint, ink } = STARTER_META[id]
          return (
            <li key={id} className="flex">
              <button
                type="button"
                onClick={() => onTool(id)}
                style={{ "--d": `${index * 60}ms` } as CSSProperties}
                className="showcase-card group relative flex w-full flex-col overflow-hidden rounded-[1.5rem] bg-white p-4 text-left shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] transition-[box-shadow,translate] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12),0_16px_32px_-20px_rgb(16_24_40/0.35)] motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                  style={{ background: tint }}
                />
                <span className="relative flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                    <Icon className="size-[1.125rem]" aria-hidden="true" />
                  </span>
                  <ArrowUpRightIcon className="size-4 text-foreground/30 transition-colors group-hover:text-foreground" aria-hidden="true" />
                </span>
                <span className="relative mt-4 text-sm font-semibold text-foreground">{title}</span>
                <span className="relative mt-1 text-xs leading-snug text-muted-foreground">{detail}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-6 mb-2.5 text-center text-xs font-medium text-muted-foreground">O pregunta directamente</p>
      <Suggestions onPrompt={onPrompt} cargoName={cargoName} />
      <p className="mt-5 text-center text-xs text-muted-foreground">
        <button
          type="button"
          onClick={onHelp}
          className="underline decoration-foreground/25 underline-offset-4 hover:text-foreground hover:decoration-foreground"
        >
          ¿Cómo funciona el asistente?
        </button>
      </p>
    </div>
  )
}

/** En escritorio (asistente público), las herramientas van en píldoras bajo el campo de texto centrado. */
export function WelcomeStarters({
  onTool,
  onPrompt,
  className,
}: {
  onTool: (tool: ToolId) => void
  onPrompt: (text: string) => void
  className?: string
}) {
  return (
    <div className={className}>
      <ul aria-label="Herramientas para empezar" className="flex flex-wrap justify-center gap-2">
        {STARTERS.map((tool) => {
          const meta = TOOL_META[tool]
          const { tint, ink } = STARTER_META[tool]
          const Icon = meta.icon
          return (
            <li key={tool}>
              <button
                type="button"
                onClick={() => onTool(tool)}
                title={meta.detail}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white pr-4 pl-1.5 text-sm text-foreground/80 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] transition-[box-shadow,color] hover:text-foreground hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.22)]"
              >
                <span className="grid size-7 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                </span>
                {SHORT[tool]}
              </button>
            </li>
          )
        })}
      </ul>
      <Suggestions onPrompt={onPrompt} className="mt-4" />
    </div>
  )
}

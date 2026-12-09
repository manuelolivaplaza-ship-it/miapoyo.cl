import { ArrowUpRightIcon } from "lucide-react"
import type { ToolId } from "@/lib/assistant/cards"
import { cn } from "@/lib/utils"
import { TOOL_META } from "./chat-tool-panel"
import { STARTER_META, welcomeStarters, type StarterId } from "./tool-style"

const STARTERS: ToolId[] = ["aviso", "sueldo", "entrevista", "carta"]

const SHORT: Record<ToolId, string> = {
  aviso: "Analizar un aviso",
  sueldo: "¿Es buena mi oferta?",
  entrevista: "Simular entrevista",
  carta: "Carta de presentación",
}

/** Saludo al centro y, en el teléfono, tarjetas deslizables justo sobre el campo de texto. */
export function ChatWelcome({
  onTool,
  embeddedInApp = false,
  withOffers = false,
  firstName,
  signedIn,
}: {
  onTool: (tool: StarterId) => void
  embeddedInApp?: boolean
  withOffers?: boolean
  firstName?: string
  signedIn: boolean
}) {
  const Heading = embeddedInApp ? "h2" : "h1"
  return (
    <div className="flex w-full flex-1 flex-col lg:justify-end">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-8 text-center lg:flex-none lg:pb-7">
        <Heading className="display text-[1.875rem] leading-[1.08] text-balance text-foreground sm:text-[2.375rem]">
          {firstName ? `Hola, ${firstName}. ¿En qué te ayudo?` : "¿En qué te puedo ayudar?"}
        </Heading>
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
          {signedIn
            ? "Analiza avisos, compara ofertas con el INE y ensaya entrevistas, con tu perfil como contexto."
            : "Analiza avisos, compara ofertas con el INE y ensaya entrevistas. Gratis con tu cuenta."}
        </p>
      </div>

      <ul
        aria-label="Herramientas para empezar"
        className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4 pb-3 lg:hidden"
      >
        {embeddedInApp
          ? welcomeStarters(withOffers).map((id) => {
              const { title, detail, icon: Icon, tint, ink } = STARTER_META[id]
              return (
                <li key={id} className="flex shrink-0 snap-start">
                  <button
                    type="button"
                    onClick={() => onTool(id)}
                    className="flex w-[12.5rem] flex-col rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-left transition-colors hover:border-black/25 active:bg-[#f7f7f6]"
                  >
                    <span className="grid size-9 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="mt-2 text-sm font-semibold text-foreground">{title}</span>
                    <span className="mt-0.5 line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground">{detail}</span>
                  </button>
                </li>
              )
            })
          : STARTERS.map((tool) => {
              const meta = TOOL_META[tool]
              const Icon = meta.icon
              return (
                <li key={tool} className="flex shrink-0 snap-start">
                  <button
                    type="button"
                    onClick={() => onTool(tool)}
                    className="flex w-[12.5rem] flex-col rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-left transition-colors hover:border-black/25 active:bg-[#f7f7f6]"
                  >
                    <Icon className="size-[1.125rem] text-foreground" aria-hidden="true" />
                    <span className="mt-2 text-sm font-semibold text-foreground">{SHORT[tool]}</span>
                    <span className="mt-0.5 line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground">{meta.detail}</span>
                  </button>
                </li>
              )
            })}
      </ul>
    </div>
  )
}

/**
 * Herramientas del asistente como tarjetas bajo el campo de texto (escritorio, dentro de la plataforma):
 * practicar entrevistas, analizar avisos, evaluar sueldos y escribir cartas.
 */
export function WelcomeToolCards({
  onTool,
  onHelp,
  withOffers = false,
  className,
}: {
  onTool: (tool: StarterId) => void
  onHelp: () => void
  withOffers?: boolean
  className?: string
}) {
  return (
    <div className={className}>
      <h2 className="mb-3 text-center text-xs font-medium text-muted-foreground">O empieza con una herramienta</h2>
      <ul aria-label="Herramientas del asistente" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {welcomeStarters(withOffers).map((id) => {
          const { title, detail, icon: Icon, tint, ink } = STARTER_META[id]
          return (
            <li key={id} className="flex">
              <button
                type="button"
                onClick={() => onTool(id)}
                className="group flex w-full flex-col rounded-[1.5rem] bg-white p-4 text-left shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] transition-[box-shadow,translate] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12),0_16px_32px_-20px_rgb(16_24_40/0.35)] motion-reduce:hover:translate-y-0"
              >
                <span className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-full" style={{ background: tint, color: ink }}>
                    <Icon className="size-[1.125rem]" aria-hidden="true" />
                  </span>
                  <ArrowUpRightIcon
                    className="size-4 text-foreground/30 transition-colors group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-4 text-sm font-semibold text-foreground">{title}</span>
                <span className="mt-1 text-xs leading-snug text-muted-foreground">{detail}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 text-center text-xs text-muted-foreground">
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

/** En escritorio, las herramientas van en píldoras bajo el campo de texto centrado. */
export function WelcomeStarters({ onTool, className }: { onTool: (tool: ToolId) => void; className?: string }) {
  return (
    <ul aria-label="Herramientas para empezar" className={cn("flex flex-wrap justify-center gap-2", className)}>
      {STARTERS.map((tool) => {
        const meta = TOOL_META[tool]
        const Icon = meta.icon
        return (
          <li key={tool}>
            <button
              type="button"
              onClick={() => onTool(tool)}
              title={meta.detail}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm text-foreground/80 transition-colors hover:border-black/25 hover:text-foreground"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {SHORT[tool]}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

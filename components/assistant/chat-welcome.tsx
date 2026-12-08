import type { ToolId } from "@/lib/assistant/cards"
import { cn } from "@/lib/utils"
import { TOOL_META } from "./chat-tool-panel"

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
  firstName,
  signedIn,
}: {
  onTool: (tool: ToolId) => void
  embeddedInApp?: boolean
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
        {STARTERS.map((tool) => {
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

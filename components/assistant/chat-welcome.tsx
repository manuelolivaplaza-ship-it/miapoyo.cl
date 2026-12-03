import { BriefcaseBusinessIcon, GraduationCapIcon, MessagesSquareIcon } from "lucide-react"

const suggestions = [
  {
    icon: BriefcaseBusinessIcon,
    label: "Consultar sueldos INE",
    detail: "Mediana líquida y rango por región según la ESI.",
    question: "¿Cuánto gana un analista de datos en Chile?",
  },
  {
    icon: GraduationCapIcon,
    label: "Salidas laborales",
    detail: "Cargos afines y empleabilidad oficial en Chile.",
    question: "¿En qué cargos puede trabajar un ingeniero comercial en Chile?",
  },
  {
    icon: MessagesSquareIcon,
    label: "Practicar entrevista",
    detail: "Una pregunta a la vez con retroalimentación directa.",
  },
]

export function ChatWelcome({
  onDraft,
  onInterview,
  embeddedInApp = false,
}: {
  onDraft: (question: string) => void
  onInterview: () => void
  embeddedInApp?: boolean
}) {
  if (embeddedInApp) {
    return (
      <div className="mx-auto my-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="text-center">
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            ¿Qué quieres consultar o preparar hoy?
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Respuestas conectadas a los datos oficiales del INE y simulador de entrevistas por cargo.
          </p>
        </div>

        <ul className="mt-6 grid gap-2.5 sm:grid-cols-3">
          {suggestions.map(({ icon: Icon, label, detail, question }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => (question ? onDraft(question) : onInterview())}
                className="flex h-full w-full flex-col items-start rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5 text-left transition-colors hover:border-foreground/30 hover:bg-background"
              >
                <span className="grid size-8 place-items-center rounded-lg border border-black/[0.08] bg-background text-foreground">
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="mt-2.5 text-xs font-semibold text-foreground">{label}</span>
                <span className="mt-1 text-[0.6875rem] leading-relaxed text-muted-foreground">{detail}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="mx-auto my-auto w-full max-w-3xl px-4 py-8 text-center sm:px-6 sm:py-12">
      <h1 className="display mx-auto max-w-[16ch] text-[clamp(2.5rem,6.2vw,4.75rem)] sm:max-w-none">
        ¿En qué te puedo <em>ayudar?</em>
      </h1>
      <p className="mx-auto mt-3 max-w-[30rem] text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
        Consulta sueldos en Chile, explora carreras o prepárate para una entrevista.
      </p>

      <ul className="mt-6 flex flex-wrap justify-center gap-2 sm:mt-8">
        {suggestions.map(({ icon: Icon, label, question }) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => (question ? onDraft(question) : onInterview())}
              className="flex min-h-11 items-center gap-2 rounded-full border bg-background px-3 text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:bg-muted hover:text-foreground sm:px-3.5 sm:text-sm"
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.65} aria-hidden="true" />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

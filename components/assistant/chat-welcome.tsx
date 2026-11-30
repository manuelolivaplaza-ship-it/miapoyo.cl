import { BriefcaseBusinessIcon, GraduationCapIcon, MessagesSquareIcon } from "lucide-react"

const suggestions = [
  {
    icon: BriefcaseBusinessIcon,
    label: "Consultar sueldos",
    question: "¿Cuánto gana un analista de datos en Chile?",
  },
  {
    icon: GraduationCapIcon,
    label: "Explorar carreras",
    question: "¿En qué cargos puede trabajar un ingeniero comercial en Chile?",
  },
  {
    icon: MessagesSquareIcon,
    label: "Practicar entrevista",
  },
]

export function ChatWelcome({ onDraft, onInterview }: { onDraft: (question: string) => void; onInterview: () => void }) {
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
              onClick={() => question ? onDraft(question) : onInterview()}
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

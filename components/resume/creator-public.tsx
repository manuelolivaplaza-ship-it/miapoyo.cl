import { ArrowRightIcon, FileTextIcon } from "lucide-react"
import Link from "next/link"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { methodsCopy } from "@/content/cv-creador"
import { guideQuestions, sectionLabels } from "@/lib/resume/model"

// Miniatura de cómo funciona cada forma de partir. Son dibujos del flujo, no controles: van con aria-hidden.
function MethodSketch({ id }: { id: (typeof methodsCopy)[number]["id"] }) {
  if (id === "ia") {
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-5">
        <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-background px-3 py-2 text-xs shadow-xs">{guideQuestions.experience.question}</p>
        <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-foreground px-3 py-2 text-xs text-background">
          Asistente comercial | 2022 a hoy | reportes de ventas
        </p>
        <p className="text-[0.6875rem] text-muted-foreground">Pregunta 2 de 7</p>
      </div>
    )
  }
  if (id === "importar") {
    return (
      <div className="flex h-full items-center justify-center gap-3 px-5">
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg border bg-background px-2.5 py-2 text-xs shadow-xs">
          <FileTextIcon className="size-3.5" /> mi-cv.pdf
        </span>
        <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
        <ul className="min-w-0 space-y-1">
          {(["profile", "experience", "education"] as const).map((section) => (
            <li key={section} className="truncate rounded-md bg-background px-2 py-1 text-[0.6875rem] shadow-xs">{sectionLabels.es[section]}</li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className="flex h-full items-end justify-center px-5 pt-5">
      <div className="h-full w-36 rounded-t-md bg-background px-3.5 pt-3.5 shadow-xs">
        <div className="flex items-center gap-0.5">
          <span className="h-2 w-16 rounded-full bg-foreground/80" />
          <span className="h-3 w-px bg-foreground" />
        </div>
        <span className="mt-1.5 block h-1.5 w-12 rounded-full bg-foreground/25" />
        <span className="mt-3 block h-1 w-full rounded-full bg-foreground/10" />
        <span className="mt-1.5 block h-1 w-4/5 rounded-full bg-foreground/10" />
        <span className="mt-1.5 block h-1 w-11/12 rounded-full bg-foreground/10" />
      </div>
    </div>
  )
}

const ctas = { ia: "Empezar con preguntas", importar: "Importar mi CV", manual: "Abrir hoja en blanco" }

export function MethodCards() {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {methodsCopy.map(({ id, title, detail }) => (
        <li key={id}>
          <Link
            href={"/registro?seguir=" + encodeURIComponent("/app/cv/editor?modo=" + id)}
            prefetch={false}
            className="group flex h-full flex-col rounded-[1.5rem] border bg-background p-2 transition-colors hover:border-foreground/30"
          >
            <div aria-hidden="true" className="h-36 overflow-hidden rounded-[1.1rem] bg-muted transition-colors group-hover:bg-muted/70">
              <MethodSketch id={id} />
            </div>
            <div className="flex flex-1 flex-col px-3 pt-4 pb-3">
              <h3 className="text-lg leading-snug font-semibold tracking-tight">{title}</h3>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium">
                {ctas[id]}
                <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function ResumeFaq({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <section aria-labelledby="faq-cv" className="max-w-3xl">
      <h2 id="faq-cv" className="display text-4xl">Preguntas frecuentes</h2>
      <Accordion type="single" collapsible className="mt-4">
        {items.map(({ question, answer }) => (
          <AccordionItem key={question} value={question}>
            <AccordionTrigger className="min-h-12 text-left">{question}</AccordionTrigger>
            <AccordionContent className="leading-relaxed text-muted-foreground">{answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

export function ResumeExamples({ items }: { items: { title: string; text: string }[] }) {
  return (
    <section aria-labelledby="ejemplos-cv">
      <h2 id="ejemplos-cv" className="display text-4xl">Ejemplos por cargo</h2>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {items.map(({ title, text }) => (
          <article key={title} className="rounded-2xl border bg-background px-5 py-5">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">«{text}»</p>
          </article>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Adapta el ejemplo con lo que tú hiciste y las herramientas que manejas.</p>
    </section>
  )
}

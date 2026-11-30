import { ArrowUpRightIcon, FileUpIcon, MessageSquareTextIcon, PenLineIcon } from "lucide-react"
import Link from "next/link"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { methodsCopy } from "@/content/cv-creador"

const icons = { ia: MessageSquareTextIcon, importar: FileUpIcon, manual: PenLineIcon }

export function MethodCards() {
  return (
    <div className="grid gap-3 md:grid-cols-3 md:gap-4">
      {methodsCopy.map(({ id, title, detail }) => {
        const Icon = icons[id]
        return (
          <Link key={id} href={"/cv/crear/editor?modo=" + id} prefetch={false} className="group relative flex min-h-24 gap-3.5 rounded-2xl border bg-background p-4 pr-11 transition-colors hover:border-foreground/40 hover:bg-muted/30 focus-visible:outline-offset-2 md:min-h-44 md:flex-col md:p-5 md:pr-10">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-muted/65"><Icon className="size-[1.125rem]" aria-hidden="true" /></span>
            <div>
              <h3 className="text-base leading-snug font-semibold">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
            </div>
            <ArrowUpRightIcon className="absolute top-4 right-4 size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 md:top-5 md:right-5" aria-hidden="true" />
          </Link>
        )
      })}
    </div>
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

"use client"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { cn } from "@/lib/utils"

const sectionTitle = "display text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[0.98] tracking-[-0.025em]"

export function CvFaq({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <section
      id="preguntas"
      aria-labelledby="faq-curriculum"
      className="flex flex-col gap-x-16 gap-y-6 p-4 py-12 md:p-8 md:py-16 lg:flex-row xl:py-20"
    >
      <div className="flex-1">
        <h2 id="faq-curriculum" className={cn(sectionTitle, "lg:max-w-xs")}>
          Preguntas <em className="italic">frecuentes</em>
        </h2>
      </div>
      <div className="max-w-2xl flex-[2] lg:ml-auto 2xl:max-w-3xl">
        <Accordion type="multiple">
          {items.map((item) => (
            <div key={item.question} className="last:border-b">
              <AccordionItem value={item.question} className="border-t border-b-0">
                <AccordionTrigger className="py-5 text-left text-base">{item.question}</AccordionTrigger>
                <AccordionContent className="pb-5 leading-relaxed text-muted-foreground">{item.answer}</AccordionContent>
              </AccordionItem>
            </div>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

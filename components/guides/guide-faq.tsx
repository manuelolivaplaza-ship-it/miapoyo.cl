import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import type { GuideFaq } from "@/content/guias/types"

export function GuideFaqList({ items }: { items: GuideFaq[] }) {
  return (
    <Accordion type="multiple" className="mt-4 border-y">
      {items.map((item, i) => (
        <AccordionItem key={item.question} value={`faq-${i}`}>
          <AccordionTrigger className="min-h-10 text-left text-base">{item.question}</AccordionTrigger>
          <AccordionContent className="text-base leading-relaxed">{item.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

import type { FaqItem } from "@/types"

/** FAQ visible. Las mismas preguntas y respuestas van al JSON-LD FAQPage. */
export function FaqList({ items, id = "faq" }: { items: FaqItem[]; id?: string }) {
  if (items.length === 0) return null
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="text-xl font-semibold">
        Preguntas frecuentes
      </h2>
      <dl className="mt-4 divide-y border-y">
        {items.map((item) => (
          <div key={item.question} className="py-4">
            <dt className="font-medium">{item.question}</dt>
            <dd className="mt-1 max-w-2xl text-sm text-muted-foreground">{item.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

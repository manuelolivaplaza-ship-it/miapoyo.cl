import type { FaqItem } from "@/types"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"

export function carrerasHubLd() {
  return [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Carreras", path: "/carreras" },
    ]),
  ]
}

/** BreadcrumbList y, si la ficha muestra FAQ, FAQPage con el mismo texto visible. */
export function careerLd(career: { slug: string; name: string }, faq: FaqItem[]) {
  return [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Carreras", path: "/carreras" },
      { name: career.name, path: `/carreras/${career.slug}` },
    ]),
    ...(faq.length > 0 ? [faqSchema(faq)] : []),
  ]
}

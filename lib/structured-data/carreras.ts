import type { FaqItem } from "@/types"
import type { CareerSiesSummary } from "@/lib/data/carreras-sies"
import { DATA_LICENSE_URL, breadcrumbSchema, faqSchema } from "@/lib/schema"
import { siteConfig } from "@/lib/site"

export function carrerasHubLd(opts?: {
  careersCount: number
  dateModified: string
  siesEdition: string
  sourceUrl: string
}) {
  const schemas: Record<string, unknown>[] = [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Carreras", path: "/carreras" },
    ]),
  ]

  if (opts) {
    const org = { "@id": `${siteConfig.url}/#organization` }
    schemas.push({
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "Carreras en Chile: empleabilidad, ingresos SIES y salidas laborales",
      description: `Catálogo de ${opts.careersCount} carreras en Chile con cifras oficiales SIES ${opts.siesEdition} (empleabilidad, ingresos, duración y arancel) y correspondencia propia a cargos reales en el mercado laboral.`,
      url: `${siteConfig.url}/carreras`,
      inLanguage: "es-CL",
      creator: org,
      publisher: org,
      license: DATA_LICENSE_URL,
      isAccessibleForFree: true,
      temporalCoverage: opts.siesEdition,
      spatialCoverage: { "@type": "Place", name: "Chile" },
      variableMeasured: [
        "Empleabilidad al 1.er y 2.º año (%)",
        "Ingreso bruto mensual promedio al 1.er y 4.º año (CLP)",
        "Arancel anual 2026 (CLP)",
        "Duración formal y real (semestres)",
        "Personas ocupadas por grupo CIUO (INE ENE)",
      ],
      isBasedOn: opts.sourceUrl,
      dateModified: opts.dateModified,
    })
  }

  return schemas
}

/** BreadcrumbList, FAQPage (mismo texto visible) y EducationalOccupationalProgram cuando hay datos SIES. */
export function careerLd(
  career: { slug: string; name: string; siesArea?: string | null },
  faq: FaqItem[],
  opts?: {
    description?: string
    summary?: CareerSiesSummary | null
    sourceUrl?: string
  },
) {
  const programSchema = opts?.summary
    ? {
        "@context": "https://schema.org",
        "@type": "EducationalOccupationalProgram",
        name: career.name,
        description:
          opts.description ??
          `Información oficial SIES de empleabilidad, ingresos, duración y campo laboral para ${career.name} en Chile.`,
        url: `${siteConfig.url}/carreras/${career.slug}`,
        inLanguage: "es-CL",
        ...(career.siesArea ? { occupationalCategory: career.siesArea } : {}),
        ...(opts.summary.formalDurationSemesters != null
          ? { timeToComplete: `P${Math.max(1, Math.round(opts.summary.formalDurationSemesters * 6))}M` }
          : {}),
        ...(opts.summary.tuitionMedian2026Clp != null
          ? {
              offers: {
                "@type": "Offer",
                price: opts.summary.tuitionMedian2026Clp,
                priceCurrency: "CLP",
                category: "Arancel anual mediano 2026",
              },
            }
          : {}),
        ...(opts.sourceUrl ? { isBasedOn: opts.sourceUrl } : {}),
      }
    : null

  return [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Carreras", path: "/carreras" },
      { name: career.name, path: `/carreras/${career.slug}` },
    ]),
    ...(programSchema ? [programSchema] : []),
    ...(faq.length > 0 ? [faqSchema(faq)] : []),
  ]
}

import "server-only"
import { datasets, getSource, pricesMonthLabel } from "@/lib/data/official"
import type { Cargo, SalaryEstimate } from "@/lib/data/schema"
import { datasetLd } from "@/lib/data/dataset-ld"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { statValue } from "@/lib/seo/publicacion"
import { siteConfig } from "@/lib/site"
import type { FaqItem } from "@/types"

type Ld = Record<string, unknown>

interface OccupationInput {
  cargo: Cargo
  /** Sueldo mostrado en la página (nacional o de la región). */
  estimate: SalaryEstimate | null
  /** Región como AdministrativeArea; sin región, el país. */
  regionName?: string
  path: string
  /** AAAA-MM-DD, la misma fecha que se muestra en la página. */
  dateModified: string | null
}

/** Occupation con sueldo líquido mensual del gran grupo. Omite lo que no cumple el estándar del INE. */
export function occupationLd({ cargo, estimate, regionName, path, dateModified }: OccupationInput): Ld {
  const median = estimate ? statValue(estimate, "p50") : null
  let salary: Ld | undefined
  if (estimate && median !== null) {
    const pct: [string, number | null][] = [
      ["percentile10", statValue(estimate, "p10")],
      ["percentile25", statValue(estimate, "p25")],
      ["median", median],
      ["percentile75", statValue(estimate, "p75")],
      ["percentile90", statValue(estimate, "p90")],
    ]
    salary = {
      "@type": "MonetaryAmountDistribution",
      name: "Sueldo líquido mensual",
      currency: "CLP",
      duration: "P1M",
      ...Object.fromEntries(pct.filter(([, v]) => v !== null)),
    }
  }
  const unit = regionName ? `en ${regionName}` : "en Chile"
  const source = estimate ? getSource(estimate.provenance.sourceId).name : null
  return {
    "@context": "https://schema.org",
    "@type": "Occupation",
    name: cargo.name,
    ...(cargo.synonyms.length > 0 && { alternateName: cargo.synonyms }),
    description: estimate
      ? `Ingreso líquido mensual del gran grupo ocupacional ${cargo.dataGroup.name} ${unit}, en pesos de ${pricesMonthLabel(estimate.pricesMonth)}. ${source}. No es una cifra exacta del cargo.`
      : `Cargo ${cargo.name} (${cargo.ciuo.name}).`,
    occupationalCategory: `CIUO-08.CL ${cargo.ciuo.code} ${cargo.ciuo.name}`,
    occupationLocation: regionName
      ? { "@type": "AdministrativeArea", name: regionName }
      : { "@type": "Country", name: "Chile" },
    ...(salary && { estimatedSalary: [salary] }),
    mainEntityOfPage: `${siteConfig.url}${path}`,
    ...(dateModified && { dateModified }),
  }
}

export function sueldoBreadcrumbLd(items: { name: string; path: string }[]): Ld {
  return breadcrumbSchema([{ name: "Inicio", path: "/" }, ...items])
}

/** FAQPage con exactamente las preguntas visibles. */
export const sueldoFaqLd = (items: FaqItem[]): Ld => faqSchema(items)

/** Dataset del CSV de sueldos, para el hub /sueldos. */
export function sueldosDatasetLd(): Ld | null {
  const file = datasets.find((d) => d.methodAnchor === "sueldos")
  if (!file) return null
  return { ...datasetLd(file), url: `${siteConfig.url}/sueldos` }
}

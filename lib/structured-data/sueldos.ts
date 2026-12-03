import "server-only"
import { datasets, getSource, groupName, pricesMonthLabel } from "@/lib/data/official"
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

function buildMonetaryDistribution(estimate: SalaryEstimate | null): Ld | undefined {
  const median = estimate ? statValue(estimate, "p50") : null
  if (!estimate || median === null) return undefined
  const pct: [string, number | null][] = [
    ["percentile10", statValue(estimate, "p10")],
    ["percentile25", statValue(estimate, "p25")],
    ["median", median],
    ["percentile75", statValue(estimate, "p75")],
    ["percentile90", statValue(estimate, "p90")],
  ]
  return {
    "@type": "MonetaryAmountDistribution",
    name: "Sueldo líquido mensual",
    currency: "CLP",
    duration: "P1M",
    ...Object.fromEntries(pct.filter(([, v]) => v !== null)),
  }
}

/**
 * Occupation para ficha de cargo.
 * Emite estimatedSalary SOLO cuando el dato corresponde a la ocupación/cargo (no grupo-ciuo1).
 * Si solo existe dato de grupo, omite estimatedSalary y enlaza la cifra canónica del grupo.
 */
export function occupationLd({ cargo, estimate, regionName, path, dateModified }: OccupationInput): Ld {
  const isGroupOnly = !estimate || estimate.provenance.nivel === "grupo-ciuo1"
  const salary = isGroupOnly ? undefined : buildMonetaryDistribution(estimate)
  const unit = regionName ? `en ${regionName}` : "en Chile"
  const source = estimate ? getSource(estimate.provenance.sourceId).name : null
  const groupUrl = `${siteConfig.url}/sueldos/grupo/${cargo.dataGroup.code}`

  const description = isGroupOnly
    ? `Cargo ${cargo.name} (CIUO-08.CL ${cargo.ciuo.code}) ${unit}. Sin medición salarial aislada del cargo; la cifra canónica del gran grupo ${cargo.dataGroup.name} se publica en ${groupUrl}.`
    : `Ingreso líquido mensual de ${cargo.name} ${unit}, en pesos de ${pricesMonthLabel(estimate.pricesMonth)}. ${source}.`

  return {
    "@context": "https://schema.org",
    "@type": "Occupation",
    name: cargo.name,
    ...(cargo.synonyms.length > 0 && { alternateName: cargo.synonyms }),
    description,
    occupationalCategory: `CIUO-08.CL ${cargo.ciuo.code} ${cargo.ciuo.name}`,
    occupationLocation: regionName
      ? { "@type": "AdministrativeArea", name: regionName }
      : { "@type": "Country", name: "Chile" },
    ...(salary && { estimatedSalary: [salary] }),
    mainEntityOfPage: `${siteConfig.url}${path}`,
    ...(dateModified && { dateModified }),
  }
}

/** Occupation canónica del gran grupo CIUO-08.CL (1 dígito), donde sí corresponde emitir estimatedSalary. */
export function groupOccupationLd(
  code: string,
  estimate: SalaryEstimate | null,
  dateModified: string | null = null,
): Ld {
  const name = groupName(code)
  const salary = buildMonetaryDistribution(estimate)
  const source = estimate ? getSource(estimate.provenance.sourceId).name : null

  return {
    "@context": "https://schema.org",
    "@type": "Occupation",
    name,
    description: estimate
      ? `Ingreso líquido mensual del gran grupo ocupacional CIUO-08.CL ${code} (${name}) en Chile, en pesos de ${pricesMonthLabel(estimate.pricesMonth)}. ${source}.`
      : `Gran grupo ocupacional CIUO-08.CL ${code} (${name}) en Chile.`,
    occupationalCategory: `CIUO-08.CL ${code} ${name}`,
    occupationLocation: { "@type": "Country", name: "Chile" },
    ...(salary && { estimatedSalary: [salary] }),
    mainEntityOfPage: `${siteConfig.url}/sueldos/grupo/${code}`,
    ...(dateModified && { dateModified }),
  }
}

/** Dataset de schema.org para una página canónica de grupo /sueldos/grupo/[ciuo1]. */
export function groupDatasetLd(code: string): Ld | null {
  const file = datasets.find((d) => d.methodAnchor === "sueldos")
  if (!file) return null
  const name = groupName(code)
  return {
    ...datasetLd(file),
    name: `Sueldos del grupo ocupacional ${name} (CIUO ${code}) en Chile`,
    description: `Distribución de ingreso líquido mensual (percentiles 10, 25, 50, 75 y 90) del gran grupo ocupacional CIUO-08.CL ${code} (${name}) por región en Chile.`,
    url: `${siteConfig.url}/sueldos/grupo/${code}`,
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

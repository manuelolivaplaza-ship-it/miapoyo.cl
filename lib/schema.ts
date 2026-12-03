import type { FaqItem, RegionalUnemployment, Role, UnemploymentPoint } from "@/types"
import { siteConfig } from "./site"

// Builders de schema.org. Organization, WebSite y FAQPage se publican desde ya.
// Occupation y Dataset quedan listos, pero las páginas solo los emiten cuando
// IS_SAMPLE_DATA es false: no se marca como dato estructurado algo inventado.
// JobPosting no se usa hasta tener ofertas reales.

type Schema = Record<string, unknown>

export function organizationSchema(): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteConfig.url}/#organization`,
    name: siteConfig.name,
    url: siteConfig.url,
    description: siteConfig.description,
    logo: {
      "@type": "ImageObject",
      url: `${siteConfig.url}/og?title=MiApoyo`,
      width: 1200,
      height: 630,
    },
    areaServed: {
      "@type": "Country",
      name: "Chile",
    },
    knowsAbout: [
      "Sueldos por cargo y región en Chile",
      "Mercado laboral y desempleo INE",
      "Creación y análisis de currículum",
      "Orientación laboral en Chile",
    ],
    parentOrganization: {
      "@type": "Organization",
      name: siteConfig.programbi.name,
      url: siteConfig.programbi.url,
    },
  }
}

export function websiteSchema(): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteConfig.url}/#website`,
    name: siteConfig.name,
    url: siteConfig.url,
    inLanguage: "es-CL",
    publisher: { "@id": `${siteConfig.url}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteConfig.url}/empleos?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  }
}

export function faqSchema(items: FaqItem[]): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  }
}

export function occupationSchema(role: Role): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "Occupation",
    name: role.name,
    description: role.description,
    occupationalCategory: role.area,
    skills: role.skills.map((s) => s.name).join(", "),
    occupationLocation: [{ "@type": "Country", name: "Chile" }],
    estimatedSalary: [
      {
        "@type": "MonetaryAmountDistribution",
        name: "Sueldo bruto mensual",
        currency: "CLP",
        duration: "P1M",
        percentile25: role.p25,
        median: role.median,
        percentile75: role.p75,
      },
    ],
    mainEntityOfPage: `${siteConfig.url}/sueldos/${role.slug}`,
  }
}

export function unemploymentDatasetSchema(
  national: UnemploymentPoint[],
  regional: RegionalUnemployment[],
  source: { name: string; url: string },
): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Tasa de desempleo en Chile, nacional y por región",
    description:
      "Serie de la tasa de desocupación nacional por trimestre móvil y tasa por región para el último trimestre disponible.",
    url: `${siteConfig.url}/datos/desempleo`,
    inLanguage: "es-CL",
    spatialCoverage: { "@type": "Place", name: "Chile" },
    temporalCoverage: `${national[0]?.period}/${national[national.length - 1]?.period}`,
    variableMeasured: ["Tasa de desocupación (%)"],
    isBasedOn: source.url,
    creator: { "@type": "Organization", name: source.name, url: source.url },
    publisher: { "@id": `${siteConfig.url}/#organization` },
    size: `${national.length} trimestres, ${regional.length} regiones`,
  }
}

export function breadcrumbSchema(items: { name: string; path: string }[]): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${siteConfig.url}${item.path === "/" ? "" : item.path}`,
    })),
  }
}

export const DATA_LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/deed.es"

interface DatasetSchemaOptions {
  name: string
  description: string
  /** Página donde se describe el conjunto, por ejemplo "/datos/descargas". */
  path: string
  /** Archivo CSV bajo /datos/. */
  file: string
  /** Intervalo ISO, por ejemplo "2026-08/2026-10". */
  temporalCoverage: string
  variableMeasured: string[]
  /** URLs de las fuentes oficiales. */
  basedOn: string[]
  /** AAAA-MM-DD */
  dateModified: string
  citation: string
}

export function datasetSchema(opts: DatasetSchemaOptions): Schema {
  const org = { "@id": `${siteConfig.url}/#organization` }
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: opts.name,
    description: opts.description,
    url: `${siteConfig.url}${opts.path}`,
    inLanguage: "es-CL",
    creator: org,
    publisher: org,
    license: DATA_LICENSE_URL,
    isAccessibleForFree: true,
    temporalCoverage: opts.temporalCoverage,
    spatialCoverage: { "@type": "Place", name: "Chile" },
    variableMeasured: opts.variableMeasured,
    isBasedOn: opts.basedOn,
    dateModified: opts.dateModified,
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: `${siteConfig.url}/datos/${opts.file}`,
      },
    ],
    citation: opts.citation,
  }
}

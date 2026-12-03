import "server-only"

import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { siteConfig } from "@/lib/site"

type Ld = Record<string, unknown>

const EMPLOYMENT_TYPE_MAP: Record<string, string> = {
  completa: "FULL_TIME",
  parcial: "PART_TIME",
  turnos: "OTHER",
  "4x3": "FULL_TIME",
  "7x7": "FULL_TIME",
  practica: "INTERN",
  indefinido: "FULL_TIME",
  "plazo-fijo": "TEMPORARY",
  obra: "CONTRACTOR",
  honorarios: "CONTRACTOR",
  contrato: "CONTRACTOR",
  freelance: "CONTRACTOR",
  temporal: "TEMPORARY",
}

const UNIT_TEXT_MAP: Record<string, string> = {
  mes: "MONTH",
  ano: "YEAR",
  hora: "HOUR",
  dia: "DAY",
  semana: "WEEK",
}

/**
 * Emite JobPosting JSON-LD SOLO cuando fullDescriptionAllowed es true y availability === "active".
 * Incluye baseSalary UNICAMENTE si fue declarado por el empleador (nunca referencia INE).
 */
export function jobPostingLd(offer: CatalogOffer, regionLabel?: string): Ld | null {
  if (!offer.fullDescriptionAllowed || offer.availability !== "active") {
    return null
  }

  const employmentType =
    (offer.schedule && EMPLOYMENT_TYPE_MAP[offer.schedule]) ||
    (offer.contract && EMPLOYMENT_TYPE_MAP[offer.contract]) ||
    undefined

  const ld: Ld = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: offer.title,
    description: offer.description,
    datePosted: offer.datePosted,
    ...(offer.validThrough ? { validThrough: offer.validThrough } : {}),
    ...(employmentType ? { employmentType } : {}),
    inLanguage: offer.language ?? "es",
    hiringOrganization: {
      "@type": "Organization",
      name: offer.company || "Empresa publicada en el aviso",
      ...(offer.employerSlug ? { sameAs: `${siteConfig.url}/empresas/${offer.employerSlug}` } : {}),
    },
    directApply: offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo",
    identifier: {
      "@type": "PropertyValue",
      name: offer.source.name,
      value: offer.id,
    },
    url: `${siteConfig.url}/empleos/aviso/${encodeURIComponent(offer.id)}`,
  }

  if (offer.modality === "remoto") {
    ld.jobLocationType = "TELECOMMUTE"
    ld.applicantLocationRequirements = {
      "@type": "Country",
      name: offer.coverage === "Todo el mundo" ? "Worldwide" : "Chile",
    }
  } else if (regionLabel || offer.comuna) {
    ld.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        ...(offer.comuna ? { addressLocality: offer.comuna } : {}),
        ...(regionLabel ? { addressRegion: regionLabel } : {}),
        addressCountry: "CL",
      },
    }
  }

  // Solo sueldo declarado por el empleador, nunca referencia INE.
  if (offer.salary) {
    const { min, max, currency, period } = offer.salary
    const unitText = UNIT_TEXT_MAP[period] ?? "MONTH"
    ld.baseSalary = {
      "@type": "MonetaryAmount",
      currency,
      value: {
        "@type": "QuantitativeValue",
        ...(min !== undefined && max !== undefined && min !== max
          ? { minValue: min, maxValue: max }
          : { value: min ?? max }),
        unitText,
      },
    }
  }

  return ld
}

import "server-only"

import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { httpsUrl } from "@/lib/jobs/catalog-model"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { toAbsoluteLogoUrl } from "@/lib/jobs/company-logo"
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

function defaultValidThrough(datePosted: string): string {
  const parsed = Date.parse(datePosted)
  const base = Number.isFinite(parsed) ? parsed : Date.now()
  return new Date(base + 30 * 86_400_000).toISOString().slice(0, 10)
}

export const REMOTE_ONLY_AGGREGATOR_IDS = new Set(["jobicy", "himalayas", "remoteok"])

export function isPublicoOrGetonboard(offer: CatalogOffer): boolean {
  const nivel = (offer as CatalogOffer & { nivel?: string }).nivel
  return nivel === "publico" || offer.source.id === "getonboard" || REMOTE_ONLY_AGGREGATOR_IDS.has(offer.source.id)
}

function officialSameAsUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  const parsed = httpsUrl(trimmed)
  if (!parsed) return null
  const host = parsed.hostname.toLowerCase()
  if (host === "miapoyo.cl" || host.endsWith(".miapoyo.cl")) return null
  return parsed.toString()
}

/**
 * Emite JobPosting JSON-LD SOLO para ofertas directas publicadas en el panel de empresas
 * por empleadores verificados (0 JobPosting en ofertas ingestadas de ATS/portales/crawlers).
 * Incluye validThrough siempre, y baseSalary UNICAMENTE si fue declarado y showSalary !== false.
 */
export function jobPostingLd(
  offer: CatalogOffer,
  regionLabel?: string,
  opts?: { logoUrl?: string | null; officialWebsite?: string | null },
): Ld | null {
  const isDirectOffer = offer.source.id === "publicacion-directa" || offer.source.id === "miapoyo"
  if (!isDirectOffer || offer.verifiedEmployer !== true) {
    return null
  }
  if (!offer.fullDescriptionAllowed || offer.availability !== "active") {
    return null
  }
  if (REMOTE_ONLY_AGGREGATOR_IDS.has(offer.source.id) || offer.isInternationalRemote || isPublicoOrGetonboard(offer)) {
    return null
  }
  if (!offer.description || offer.description.trim().length < 40 || !offer.company || !offer.company.trim()) {
    return null
  }
  if (offer.modality !== "remoto" && !regionLabel && !offer.comuna) {
    return null
  }

  const today = new Date().toISOString().slice(0, 10)
  const validThrough = offer.validThrough ?? defaultValidThrough(offer.datePosted)
  if (validThrough < today) {
    return null
  }

  const employmentType =
    (offer.schedule && EMPLOYMENT_TYPE_MAP[offer.schedule]) ||
    (offer.contract && EMPLOYMENT_TYPE_MAP[offer.contract]) ||
    undefined

  const sameAs = officialSameAsUrl(opts?.officialWebsite ?? offer.employerWebsite)
  const logo = toAbsoluteLogoUrl(opts?.logoUrl ?? offer.companyLogoUrl192 ?? offer.companyLogoUrl, siteConfig.url)

  const ld: Ld = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: offer.title,
    description: offer.description,
    datePosted: offer.datePosted,
    validThrough,
    ...(employmentType ? { employmentType } : {}),
    inLanguage: offer.language ?? "es",
    hiringOrganization: {
      "@type": "Organization",
      name: offer.company.trim(),
      ...(sameAs ? { sameAs } : {}),
      ...(logo ? { logo } : {}),
    },
    directApply: offer.applyMode === "internal",
    identifier: {
      "@type": "PropertyValue",
      name: offer.source.name,
      value: offer.id,
    },
    url: canonicalOfferUrl(offer.id, siteConfig.url),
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

  // Solo sueldo declarado por el empleador cuando showSalary !== false, nunca referencia INE.
  if (offer.showSalary !== false && offer.salary && (offer.salary.min !== undefined || offer.salary.max !== undefined)) {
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

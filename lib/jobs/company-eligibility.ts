import type { CatalogOffer } from "./catalog-model"
import { slugifyCompany } from "./catalog-normalize"

export const EXCLUDED_COMPANY_SLUGS = new Set([
  "get-on-board",
  "getonboard",
  "jobicy",
  "himalayas",
  "remoteok",
  "remote-ok",
  "miapoyo",
])

const RESERVED_COMPANY_SLUGS = new Set(["publicar", "conectar", "panel"])
const REMOTE_AGGREGATOR_IDS = new Set(["jobicy", "himalayas", "remoteok"])

export function resolveCompanyProfileSlug(offer: CatalogOffer): string | undefined {
  const name = offer.company?.trim()
  if (!name) return undefined
  const slug = offer.employerSlug ?? slugifyCompany(name)
  return slug || undefined
}

export function isEligibleCompanyProfileOffer(offer: CatalogOffer): boolean {
  if (offer.availability === "closed") return false
  if (offer.isInternationalRemote) return false
  if (REMOTE_AGGREGATOR_IDS.has(offer.source.id)) return false

  const companyName = offer.company?.trim()
  if (!companyName || companyName.toLowerCase() === "get on board") return false

  const slug = resolveCompanyProfileSlug(offer)
  if (!slug) return false
  if (EXCLUDED_COMPANY_SLUGS.has(slug) || RESERVED_COMPANY_SLUGS.has(slug)) return false

  return true
}

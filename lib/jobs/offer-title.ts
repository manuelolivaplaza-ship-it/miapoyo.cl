const BRAND_SUFFIX = " · MiApoyo"
const MAX_FULL_TITLE_LENGTH = 60
const MAX_PAGE_TITLE_LENGTH = MAX_FULL_TITLE_LENGTH - BRAND_SUFFIX.length // 49

function truncateAtWordBoundary(text: string, maxLen: number): string {
  const cleaned = text.trim().replace(/\s+/g, " ")
  if (cleaned.length <= maxLen) return cleaned

  const slice = cleaned.slice(0, maxLen)
  const lastSpace = slice.lastIndexOf(" ")
  const cut = lastSpace >= Math.floor(maxLen * 0.45) ? slice.slice(0, lastSpace) : slice
  return cut.replace(/[ ,.;:|-]+$/g, "").trim()
}

function cleanTrailingConnector(text: string): string {
  return text.replace(/\s+en\s*$/i, "").replace(/[ ,.;:|-]+$/g, "").trim()
}

export function formatOfferSeoTitle(
  title: string,
  company?: string,
): { pageTitle: string; fullTitle: string } {
  const rawTitle = title.trim().replace(/\s+/g, " ")
  const rawCompany = company?.trim().replace(/\s+/g, " ") ?? ""
  const hasValidCompany = Boolean(rawCompany) && rawCompany.toLowerCase() !== "get on board"

  if (!hasValidCompany) {
    const pageTitle = truncateAtWordBoundary(rawTitle, MAX_PAGE_TITLE_LENGTH)
    return {
      pageTitle,
      fullTitle: `${pageTitle}${BRAND_SUFFIX}`,
    }
  }

  const fullCandidate = `${rawTitle} en ${rawCompany}`
  if (fullCandidate.length <= MAX_PAGE_TITLE_LENGTH) {
    return {
      pageTitle: fullCandidate,
      fullTitle: `${fullCandidate}${BRAND_SUFFIX}`,
    }
  }

  const connector = " en "
  // Shorten title at word boundary first before shortening company
  const maxTitleBudget = MAX_PAGE_TITLE_LENGTH - connector.length - rawCompany.length
  if (maxTitleBudget >= 14) {
    const shortenedTitle = cleanTrailingConnector(truncateAtWordBoundary(rawTitle, maxTitleBudget))
    if (shortenedTitle) {
      const pageTitle = `${shortenedTitle}${connector}${rawCompany}`
      if (pageTitle.length <= MAX_PAGE_TITLE_LENGTH) {
        return {
          pageTitle,
          fullTitle: `${pageTitle}${BRAND_SUFFIX}`,
        }
      }
    }
  }

  // If company itself is too long, allocate budget between title and company
  const minTitlePart = Math.min(rawTitle.length, 20)
  const maxCompanyBudget = Math.max(10, MAX_PAGE_TITLE_LENGTH - connector.length - minTitlePart)
  const shortenedCompany = truncateAtWordBoundary(rawCompany, maxCompanyBudget)
  const remainingTitleBudget = MAX_PAGE_TITLE_LENGTH - connector.length - shortenedCompany.length
  const shortenedTitle = cleanTrailingConnector(truncateAtWordBoundary(rawTitle, Math.max(8, remainingTitleBudget)))

  if (!shortenedTitle) {
    const fallbackTitle = truncateAtWordBoundary(rawTitle, MAX_PAGE_TITLE_LENGTH)
    return {
      pageTitle: fallbackTitle,
      fullTitle: `${fallbackTitle}${BRAND_SUFFIX}`,
    }
  }

  const pageTitle = `${shortenedTitle}${connector}${shortenedCompany}`.slice(0, MAX_PAGE_TITLE_LENGTH).trim()
  const safePageTitle = cleanTrailingConnector(pageTitle)
  return {
    pageTitle: safePageTitle,
    fullTitle: `${safePageTitle}${BRAND_SUFFIX}`,
  }
}

import { getSearchCatalog } from "@/lib/jobs/catalog"
import { slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { isFacetIndexableSync } from "@/lib/seo/indexing"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import type { SitemapUrl } from "@/lib/sitemaps/types"

export async function GET() {
  const { offers } = await getSearchCatalog()
  const byCompany = new Map<string, { count: number; verified: boolean; lastmod: string }>()

  for (const offer of offers) {
    if (offer.availability === "closed") continue
    const slug = offer.employerSlug ?? (offer.company ? slugifyCompany(offer.company) : undefined)
    if (!slug) continue
    const current = byCompany.get(slug)
    const verified = Boolean(offer.verifiedEmployer) || Boolean(current?.verified)
    const lastmod = current && current.lastmod > offer.datePosted ? current.lastmod : offer.datePosted
    byCompany.set(slug, {
      count: (current?.count ?? 0) + 1,
      verified,
      lastmod,
    })
  }

  const urls: SitemapUrl[] = []
  for (const [slug, info] of byCompany) {
    if (isFacetIndexableSync("company", info.count, { forceIndex: info.verified })) {
      urls.push({ path: `/empresas/${slug}`, lastmod: info.lastmod })
    }
  }

  return xmlResponse(urlsetXml(urls))
}

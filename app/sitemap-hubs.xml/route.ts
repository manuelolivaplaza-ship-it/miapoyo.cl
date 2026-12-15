import { getSearchCatalog } from "@/lib/jobs/catalog"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { hubsFromOffers } from "@/lib/sitemaps/segments/hubs"

export async function GET() {
  const { offers } = await getSearchCatalog({ includeInternational: false })
  const urls = await hubsFromOffers(offers)
  return xmlResponse(urlsetXml(urls))
}

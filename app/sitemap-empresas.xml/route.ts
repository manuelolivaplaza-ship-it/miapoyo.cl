import { getSearchCatalog } from "@/lib/jobs/catalog"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { empresasFromOffersWithHysteresis } from "@/lib/sitemaps/segments/empresas"

export async function GET() {
  const { offers } = await getSearchCatalog({ includeInternational: false })
  const urls = await empresasFromOffersWithHysteresis(offers)
  return xmlResponse(urlsetXml(urls))
}

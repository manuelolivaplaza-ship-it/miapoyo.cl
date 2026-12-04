import { getSearchCatalog } from "@/lib/jobs/catalog"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { empresasFromOffers } from "@/lib/sitemaps/segments/empresas"

export async function GET() {
  const { offers } = await getSearchCatalog()
  const urls = await empresasFromOffers(offers)
  return xmlResponse(urlsetXml(urls))
}

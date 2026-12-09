import { getSearchCatalog } from "@/lib/jobs/catalog"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { empleosFacetasWithHysteresis } from "@/lib/sitemaps/segments/empleos-facetas"

export async function GET() {
  const { offers } = await getSearchCatalog({ includeInternational: false })
  return xmlResponse(urlsetXml(await empleosFacetasWithHysteresis(offers)))
}

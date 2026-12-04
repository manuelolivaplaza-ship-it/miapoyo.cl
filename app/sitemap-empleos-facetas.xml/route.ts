import { getSearchCatalog } from "@/lib/jobs/catalog"
import { urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { empleosFacetas } from "@/lib/sitemaps/segments/empleos-facetas"

export async function GET() {
  const { offers } = await getSearchCatalog({ includeInternational: false })
  return xmlResponse(urlsetXml(empleosFacetas(offers)))
}

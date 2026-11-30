import { segments, urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"

export async function GET() {
  const stats = await publishedJobAggregates()
  return xmlResponse(urlsetXml([
    ...segments["empleos"](),
    ...stats.map(({ cargoSlug, regionSlug, through }) => ({
      path: "/empleos/" + cargoSlug + "/" + regionSlug, lastmod: through,
    })),
  ]))
}

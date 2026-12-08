import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { segments, urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { REMOTE_ONLY_AGGREGATOR_IDS } from "@/lib/structured-data/empleos"

export async function GET() {
  const [{ offers }, stats] = await Promise.all([
    getSearchCatalog(),
    publishedJobAggregates(),
  ])
  const activeAvisos = offers
    .filter(
      (o) =>
        !REMOTE_ONLY_AGGREGATOR_IDS.has(o.source.id) &&
        !("isInternationalRemote" in o && o.isInternationalRemote === true) &&
        "fullDescriptionAllowed" in o &&
        o.fullDescriptionAllowed === true,
    )
    .map((o) => ({
      path: `/empleos/aviso/${encodeURIComponent(o.id)}`,
      lastmod: o.datePosted,
    }))
  return xmlResponse(
    urlsetXml([
      ...segments["empleos"](),
      ...activeAvisos,
      ...stats.map(({ cargoSlug, regionSlug, through }) => ({
        path: `/empleos/${cargoSlug}/${regionSlug}`,
        lastmod: through,
      })),
    ]),
  )
}

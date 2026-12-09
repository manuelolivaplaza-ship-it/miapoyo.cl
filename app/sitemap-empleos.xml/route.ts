import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { segments, urlsetXml, xmlResponse } from "@/lib/sitemaps"
import { jobPostingLd } from "@/lib/structured-data/empleos"

export async function GET() {
  const [{ offers }, stats] = await Promise.all([
    getSearchCatalog(),
    publishedJobAggregates(),
  ])
  const activeAvisos = offers
    .filter(
      (o) =>
        (o.source.id === "publicacion-directa" || o.source.id === "miapoyo") &&
        o.verifiedEmployer === true &&
        jobPostingLd(o) !== null,
    )
    .map((o) => ({
      path: `/empleos/aviso/${encodeURIComponent(o.id)}`,
      lastmod: o.lastVerifiedAt ? o.lastVerifiedAt.slice(0, 10) : o.datePosted,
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

import {
  CAREER_RANKING_SLUGS,
  type CareerRanking,
  type CareerRankingSlug,
} from "@/lib/data/carreras-sies"
import { breadcrumbSchema } from "@/lib/schema"
import { siteConfig } from "@/lib/site"

type Schema = Record<string, unknown>

export interface RankingSchemaOptions {
  ranking: CareerRanking
  description: string
  temporalCoverage: string
  dateModified: string
  basedOn: string[]
  creator: Record<string, unknown>
  isCareerUrlIndexable: (slug: string) => boolean
}

/**
 * JSON-LD para cada página de ranking (/carreras/rankings/[slug]):
 * - BreadcrumbList
 * - ItemList con ListItem (position, name, url) solo para carreras indexables
 * - Dataset alineado con los metadatos visibles (sin JobPosting, sin Review/AggregateRating)
 */
export function careerRankingLd(opts: RankingSchemaOptions): Schema[] {
  const { ranking } = opts
  const pageUrl = `${siteConfig.url}/carreras/rankings/${ranking.slug}`

  const indexableItems = ranking.items.filter(
    (item) => item.careerIndexable && opts.isCareerUrlIndexable(item.slug),
  )

  const itemList: Schema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: ranking.title,
    description: opts.description,
    url: pageUrl,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    numberOfItems: indexableItems.length,
    itemListElement: indexableItems.map((item) => ({
      "@type": "ListItem",
      position: item.rank,
      name: item.name,
      url: `${siteConfig.url}/carreras/${item.slug}`,
    })),
  }

  const dataset: Schema = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: ranking.title,
    description: opts.description,
    url: pageUrl,
    inLanguage: "es-CL",
    spatialCoverage: { "@type": "Place", name: "Chile" },
    temporalCoverage: opts.temporalCoverage,
    variableMeasured: [ranking.metricLabel],
    isBasedOn: opts.basedOn,
    creator: opts.creator,
    publisher: { "@id": `${siteConfig.url}/#organization` },
    isAccessibleForFree: true,
    dateModified: opts.dateModified,
    size: `${ranking.careersCount} carreras`,
  }

  return [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Carreras", path: "/carreras" },
      { name: "Rankings", path: "/carreras/rankings" },
      { name: ranking.title, path: `/carreras/rankings/${ranking.slug}` },
    ]),
    itemList,
    dataset,
  ]
}

/** JSON-LD para el índice editorial /carreras/rankings. */
export function rankingsIndexLd(
  rankings: Pick<CareerRanking, "slug" | "title" | "indexable">[],
  isSlugIndexable: (slug: CareerRankingSlug) => boolean,
): Schema[] {
  const indexableRankings = rankings.filter(
    (r) => r.indexable && (CAREER_RANKING_SLUGS as readonly string[]).includes(r.slug) && isSlugIndexable(r.slug),
  )

  return [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Carreras", path: "/carreras" },
      { name: "Rankings", path: "/carreras/rankings" },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Rankings de carreras en Chile",
      description: "Clasificaciones de carreras por ingreso, empleabilidad, formación IP/CFT y avisos laborales activos.",
      url: `${siteConfig.url}/carreras/rankings`,
      numberOfItems: indexableRankings.length,
      itemListElement: indexableRankings.map((r, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: r.title,
        url: `${siteConfig.url}/carreras/rankings/${r.slug}`,
      })),
    },
  ]
}

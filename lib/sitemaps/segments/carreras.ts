import {
  CAREER_RANKING_SLUGS,
  isCareerIndexable,
  isCarrerasHubIndexable,
  isRankingIndexable,
} from "@/lib/data/carreras-sies"
import { careers, getPublication, lastUpdated, siesDataset } from "@/lib/data/official"
import { getSnapshotGeneratedDate } from "../dates"
import type { SitemapUrl } from "../types"

function resolveLastmod(path: string, fallback: string): string {
  return getPublication(path)?.updatedAt ?? fallback
}

// Segmento «sitemap-carreras.xml»: hub /carreras, fichas /carreras/[slug] y rankings A5 indexables.
export function carreras(): SitemapUrl[] {
  const urls: SitemapUrl[] = []
  const hubFallback = lastUpdated(["/carreras"]) ?? siesDataset.downloadedAt

  if (isCarrerasHubIndexable()) {
    urls.push({
      path: "/carreras",
      lastmod: resolveLastmod("/carreras", hubFallback),
    })
  }

  for (const career of careers) {
    if (!isCareerIndexable(career.slug)) continue
    const path = `/carreras/${career.slug}`
    urls.push({
      path,
      lastmod: resolveLastmod(path, hubFallback),
    })
  }

  const rankingsFallback = lastUpdated(["/carreras/rankings", "/carreras"]) ?? siesDataset.downloadedAt
  const snapshotDate = getSnapshotGeneratedDate()

  for (const slug of CAREER_RANKING_SLUGS) {
    if (!isRankingIndexable(slug)) continue
    const path = `/carreras/rankings/${slug}`
    const pubDate = resolveLastmod(path, rankingsFallback)
    const lastmod = slug === "mas-avisos-activos" && snapshotDate > pubDate ? snapshotDate : pubDate
    urls.push({ path, lastmod })
  }

  return urls
}

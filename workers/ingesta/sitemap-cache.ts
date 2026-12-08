import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import type { RawAdapterJob } from "./types"

export interface SitemapCachedEntry {
  lastmod?: string
  job: RawAdapterJob
  cachedAt: string
}

export interface SitemapCacheFile {
  version: 1
  bySource: Record<string, Record<string, SitemapCachedEntry>>
  firstSeenByJobId: Record<string, string>
  himalayasCache?: {
    fetchedAt: string
    jobs: RawAdapterJob[]
  }
}

const CACHE_PATH = resolve(process.cwd(), "data/generated/sitemap-cache.json")

let memoryCache: SitemapCacheFile | null = null

export function loadSitemapCache(): SitemapCacheFile {
  if (memoryCache) return memoryCache
  if (existsSync(CACHE_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(CACHE_PATH, "utf8")) as Partial<SitemapCacheFile>
      memoryCache = {
        version: 1,
        bySource: parsed.bySource ?? {},
        firstSeenByJobId: parsed.firstSeenByJobId ?? {},
        himalayasCache: parsed.himalayasCache,
      }
      return memoryCache
    } catch {
      // Cache corrupta: iniciar limpia
    }
  }
  memoryCache = {
    version: 1,
    bySource: {},
    firstSeenByJobId: {},
  }
  return memoryCache
}

export function saveSitemapCache(cache: SitemapCacheFile = loadSitemapCache()): void {
  const dir = dirname(CACHE_PATH)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(CACHE_PATH, JSON.stringify(cache), "utf8")
}

export function getOrSetFirstSeenDate(jobId: string, todayIso: string): string {
  const cache = loadSitemapCache()
  const existing = cache.firstSeenByJobId[jobId]
  if (existing && /^\d{4}-\d{2}-\d{2}$/.test(existing)) {
    return existing
  }
  cache.firstSeenByJobId[jobId] = todayIso
  return todayIso
}

export function pruneFirstSeenDates(activeIds: Set<string>, cutoffIso: string): void {
  const cache = loadSitemapCache()
  for (const [id, dateIso] of Object.entries(cache.firstSeenByJobId)) {
    if (!activeIds.has(id) && dateIso < cutoffIso) {
      delete cache.firstSeenByJobId[id]
    }
  }
}

import "server-only"

import { connection } from "next/server"
import { salaryCells } from "@/lib/data/views"
import { deduplicate, publishDay, slugifyCompany } from "./catalog-normalize"
import { catalogConnectors, type CatalogConnector } from "./connectors"
import type { CatalogOffer, SearchCatalog } from "./catalog-model"
import { applyScamFilterToOffer } from "./scam-filter"

const freshness = 60 * 60_000
const unavailableDelay = 5 * 60_000
const cache = new Map<string, { offers: CatalogOffer[]; freshUntil: number; staleUntil: number; ok: boolean }>()
const loading = new Map<string, Promise<{ offers: CatalogOffer[]; ok: boolean }>>()

function fromConnector(connector: CatalogConnector) {
  const { id } = connector.source
  const now = Date.now()
  const cached = cache.get(id)
  if (cached && cached.freshUntil > now) return Promise.resolve({ offers: cached.staleUntil > now ? cached.offers : [], ok: cached.ok })
  const pending = loading.get(id)
  if (pending) return pending
  const request = connector.load().then((offers) => {
    const checked = Date.now()
    cache.set(id, { offers, freshUntil: checked + freshness, staleUntil: checked + 2 * freshness, ok: true })
    return { offers, ok: true }
  }).catch(() => {
    const checked = Date.now()
    const offers = cached && cached.staleUntil > checked ? cached.offers : []
    cache.set(id, { offers, freshUntil: checked + unavailableDelay, staleUntil: cached?.staleUntil ?? checked, ok: false })
    return { offers, ok: false }
  }).finally(() => {
    loading.delete(id)
  })
  loading.set(id, request)
  return request
}

export async function getSearchCatalog(): Promise<SearchCatalog> {
  await connection()
  const now = new Date()
  const today = publishDay(now.toISOString()) ?? now.toISOString().slice(0, 10)
  const thirtyDaysAgoDate = new Date(now.getTime() - 30 * 86_400_000)
  const thirtyDaysAgo = publishDay(thirtyDaysAgoDate.toISOString()) ?? thirtyDaysAgoDate.toISOString().slice(0, 10)

  const connectors = catalogConnectors()
  const results = await Promise.all(connectors.map(fromConnector))

  const current: CatalogOffer[] = []
  for (const { offers } of results) {
    for (const offer of offers) {
      if (offer.availability === "closed") continue
      if (offer.datePosted > today || offer.datePosted < thirtyDaysAgo) continue
      if (offer.validThrough && offer.validThrough < today) continue

      const p90 = offer.ciuoCode
        ? salaryCells(offer.ciuoCode, offer.regionSlug || "nacional")?.p90 ??
          salaryCells(offer.ciuoCode, "nacional")?.p90 ??
          null
        : null

      const safeOffer = applyScamFilterToOffer(offer, { referenceP90: p90, now })
      if (safeOffer) current.push(safeOffer)
    }
  }

  const offers = deduplicate(current)
    .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id))

  return {
    offers,
    sources: connectors.map(({ source }, index) => ({ id: source.id, name: source.name, terms: source.terms, state: results[index].ok ? "ok" : "error" })),
    checkedAt: now.toISOString(),
  }
}

export async function getOfferById(id: string): Promise<CatalogOffer | null> {
  const catalog = await getSearchCatalog()
  return catalog.offers.find((offer) => offer.id === id) ?? null
}

export async function getOffersByCompanySlug(slug: string): Promise<CatalogOffer[]> {
  const catalog = await getSearchCatalog()
  return catalog.offers.filter(
    (offer) => (offer.employerSlug ?? (offer.company ? slugifyCompany(offer.company) : undefined)) === slug,
  )
}

import "server-only"

import { connection } from "next/server"
import { deduplicate, publishDay } from "./catalog-normalize"
import { catalogConnectors, type CatalogConnector } from "./connectors"
import type { CatalogOffer, SearchCatalog } from "./catalog-model"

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
  const connectors = catalogConnectors()
  const results = await Promise.all(connectors.map(fromConnector))
  const current = results.flatMap(({ offers }) => offers)
    .filter((offer) => offer.availability !== "closed" && offer.datePosted <= today && (!offer.validThrough || offer.validThrough >= today))
  const offers = deduplicate(current)
    .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id))
  return {
    offers,
    sources: connectors.map(({ source }, index) => ({ id: source.id, name: source.name, terms: source.terms, state: results[index].ok ? "ok" : "error" })),
    checkedAt: now.toISOString(),
  }
}

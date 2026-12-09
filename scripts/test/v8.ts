import assert from "node:assert/strict"
import {
  DEFAULT_CATALOG_MAX_AGE_DAYS,
  DEFAULT_CATALOG_MAX_RUN_AGE_HOURS,
  formatPostedDaysAgoEs,
  isOfferVisibleByPresence,
  isRecentWithinDays,
} from "../../lib/jobs/freshness"
import { evaluateHysteresisIndexing, isFacetIndexableSync } from "../../lib/seo/indexing"
import { isChileSapCsbUrl } from "../../workers/ingesta/adapters"

// 1. Freshness 90d / 72h por presencia
assert.equal(DEFAULT_CATALOG_MAX_AGE_DAYS, 90)
assert.equal(DEFAULT_CATALOG_MAX_RUN_AGE_HOURS, 72)

const nowMs = Date.parse("2026-12-09T12:00:00Z")
const nowDate = new Date(nowMs)
assert.equal(
  isOfferVisibleByPresence(
    {
      datePosted: "2026-10-15", // 55 días
      lastVerifiedAt: "2026-12-08T12:00:00Z", // 24h atrás
      availability: "active",
    },
    { now: nowDate },
  ),
  true,
  "Oferta de 55 días verificada hace 24h debe seguir visible (<=90d, <=72h)",
)

assert.equal(
  isOfferVisibleByPresence(
    {
      datePosted: "2026-08-01", // > 90 días
      lastVerifiedAt: "2026-12-09T10:00:00Z",
      availability: "active",
    },
    { now: nowDate },
  ),
  false,
  "Oferta > 90 días debe ocultarse",
)

assert.equal(
  isOfferVisibleByPresence(
    {
      datePosted: "2026-12-01",
      lastVerifiedAt: "2026-12-05T00:00:00Z", // > 72h
      availability: "active",
    },
    { now: nowDate },
  ),
  false,
  "Oferta ausente > 72h debe ocultarse",
)

assert.equal(isRecentWithinDays("2026-12-05", nowDate, 7), true)
assert.equal(isRecentWithinDays("2026-11-20", nowDate, 7), false)
assert.match(formatPostedDaysAgoEs("2026-12-04", nowMs), /publicado hace 5 días/i)

// 2. Histéresis dual v9 en facetas (>=10 indexa cargo/comuna, 6-9 mantiene, <6 por 14d desindexa; >=20 región)
assert.equal(isFacetIndexableSync("cargo", 10), true)
assert.equal(isFacetIndexableSync("cargo", 9), false)
assert.equal(isFacetIndexableSync("region", 20), true)
assert.equal(isFacetIndexableSync("region", 19), false)

const stayIndexed = evaluateHysteresisIndexing({
  activeCount: 7,
  threshold: 10,
  deindexThreshold: 6,
  hysteresisDays: 14,
  previouslyIndexed: true,
  lastMetThresholdAt: null,
  now: nowDate,
})
assert.equal(stayIndexed.indexable, true, "Con 7 ofertas y previamente indexada debe mantenerse indexada")

const dropBefore14d = evaluateHysteresisIndexing({
  activeCount: 4,
  threshold: 10,
  deindexThreshold: 6,
  hysteresisDays: 14,
  previouslyIndexed: true,
  lastMetThresholdAt: "2026-12-01T12:00:00Z", // 8 días < 14
  now: nowDate,
})
assert.equal(dropBefore14d.indexable, true, "Con <6 ofertas pero menos de 14 días aún mantiene index")

const dropAfter14d = evaluateHysteresisIndexing({
  activeCount: 4,
  threshold: 10,
  deindexThreshold: 6,
  hysteresisDays: 14,
  previouslyIndexed: true,
  lastMetThresholdAt: "2026-11-20T12:00:00Z", // 19 días >= 14
  now: nowDate,
})
assert.equal(dropAfter14d.indexable, false, "Con <6 ofertas por >= 14 días debe desindexarse")

// 3. Pre-filtro SAP CSB Chile
assert.equal(isChileSapCsbUrl("https://jobs.empresa.com/job/Santiago-Analista-RM/12345/"), true)
assert.equal(isChileSapCsbUrl("https://jobs.empresa.com/job/Lima-Analista-PE/12345/"), false)

console.log("v8.ts: todas las aserciones pasaron.")

import indexacionConfig from "@/data/config/indexacion.json"

// Interruptor global de indexación (Prompt 7).
// Sin MIAPOYO_INDEXING=on el sitio completo va en noindex y robots.txt bloquea el rastreo:
// así quedan protegidos staging, vistas previas y el sitio antes del lanzamiento.
// Encima de este interruptor sigue mandando la regla por página (`publicable` / umbral).

export const SITE_INDEXING = process.env.MIAPOYO_INDEXING === "on"

export type RobotsValue = { index: boolean; follow: boolean }

/** Robots final de una página: indexa solo si el sitio está abierto y la página es indexable. */
export function robotsFor(pageIndexable: boolean, opts: { follow?: boolean } = {}): RobotsValue {
  return { index: SITE_INDEXING && pageIndexable, follow: opts.follow ?? true }
}

export interface IndexingThresholds {
  minOffersRegionFacet: number
  minOffersCargoFacet: number
  minOffersCargoRegionFacet: number
  minOffersComunaFacet: number
  minCompanyActiveOffers: number
  deindexBelowOffers: number
  deindexBelowRegion: number
  deindexBelowCompany: number
  hysteresisDays: number
  maxEmployerShare: number
}

export const INDEXING_THRESHOLDS: IndexingThresholds = {
  minOffersRegionFacet: indexacionConfig.minOffersRegionFacet ?? 20,
  minOffersCargoFacet: indexacionConfig.minOffersCargoFacet ?? 10,
  minOffersCargoRegionFacet: indexacionConfig.minOffersCargoRegionFacet ?? 10,
  minOffersComunaFacet: indexacionConfig.minOffersComunaFacet ?? 10,
  minCompanyActiveOffers: indexacionConfig.minCompanyActiveOffers ?? 3,
  deindexBelowOffers: (indexacionConfig as { deindexBelowOffers?: number }).deindexBelowOffers ?? 6,
  deindexBelowRegion: (indexacionConfig as { deindexBelowRegion?: number }).deindexBelowRegion ?? 12,
  deindexBelowCompany: (indexacionConfig as { deindexBelowCompany?: number }).deindexBelowCompany ?? 2,
  hysteresisDays: indexacionConfig.hysteresisDays ?? 14,
  maxEmployerShare: (indexacionConfig as { maxEmployerShare?: number }).maxEmployerShare ?? 0.8,
}

export type FacetKind = "region" | "cargo" | "cargo_region" | "comuna" | "company"

export function thresholdForFacet(kind: FacetKind): number {
  switch (kind) {
    case "region":
      return INDEXING_THRESHOLDS.minOffersRegionFacet
    case "cargo":
      return INDEXING_THRESHOLDS.minOffersCargoFacet
    case "cargo_region":
      return INDEXING_THRESHOLDS.minOffersCargoRegionFacet
    case "comuna":
      return INDEXING_THRESHOLDS.minOffersComunaFacet
    case "company":
      return INDEXING_THRESHOLDS.minCompanyActiveOffers
  }
}

export function deindexThresholdForFacet(kind: FacetKind): number {
  switch (kind) {
    case "region":
      return INDEXING_THRESHOLDS.deindexBelowRegion
    case "company":
      return INDEXING_THRESHOLDS.deindexBelowCompany
    case "cargo":
    case "cargo_region":
    case "comuna":
      return INDEXING_THRESHOLDS.deindexBelowOffers
  }
}

export interface EmployerConcentration {
  total: number
  topEmployer: string | null
  topCount: number
  topShare: number
  exceedsMaxShare: boolean
}

function normalizeEmployerKey(offer: { company?: string; employerSlug?: string }): string {
  const slug = offer.employerSlug?.trim().toLowerCase()
  if (slug) return slug
  const company = offer.company?.trim().toLowerCase()
  if (!company) return ""
  return company
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** Calcula la concentración del empleador principal en un conjunto de avisos. */
export function computeEmployerConcentration(
  offers: { company?: string; employerSlug?: string }[],
  maxEmployerShare = INDEXING_THRESHOLDS.maxEmployerShare,
): EmployerConcentration {
  const counts = new Map<string, number>()
  for (const offer of offers) {
    const key = normalizeEmployerKey(offer)
    if (!key) continue
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const total = offers.length
  let topEmployer: string | null = null
  let topCount = 0
  for (const [key, count] of counts) {
    if (count > topCount) {
      topCount = count
      topEmployer = key
    }
  }
  const topShare = total > 0 ? topCount / total : 0
  return {
    total,
    topEmployer,
    topCount,
    topShare,
    exceedsMaxShare: total > 0 && topShare > maxEmployerShare,
  }
}

export interface HysteresisInput {
  activeCount: number
  threshold: number
  /** Umbral por debajo del cual comienza la ventana de gracia para desindexar (por defecto 3). */
  deindexThreshold?: number
  /** Si la faceta ya estaba indexada previamente en `miapoyo_indexing_hysteresis`. */
  previouslyIndexed?: boolean
  /** Fecha ISO o Date de la última vez que la página estuvo en o sobre el umbral de permanencia. */
  lastMetThresholdAt?: string | Date | null
  /** Fecha de referencia actual (por defecto `new Date()`). */
  now?: Date
  /** Ventana de histéresis en días (por defecto `INDEXING_THRESHOLDS.hysteresisDays` = 7). */
  hysteresisDays?: number
  /** Permite forzar indexación (por ejemplo, empresa verificada). */
  forceIndex?: boolean
  /** Proporción (0..1) del empleador con más avisos en la faceta. */
  topEmployerShare?: number
  /** Máximo permitido antes de pasar a noindex (por defecto `INDEXING_THRESHOLDS.maxEmployerShare`). */
  maxEmployerShare?: number
}

export interface HysteresisResult {
  indexable: boolean
  inHysteresis: boolean
  meetsThreshold: boolean
  daysSinceThreshold: number | null
  reason: "forced" | "meets_threshold" | "hysteresis_grace" | "below_threshold" | "employer_concentration"
}

/**
 * Evalúa si una faceta o perfil de empresa es indexable aplicando histéresis (v8 §6.2):
 * - Se indexa al alcanzar `threshold` (5 avisos publicados).
 * - Si ya estaba indexada y tiene >= `deindexThreshold` (3 avisos), se mantiene indexada.
 * - Si cae por debajo de `deindexThreshold` (< 3), se mantiene solo durante `hysteresisDays` (7 días)
 *   desde `lastMetThresholdAt`; luego se desindexa.
 * - Nunca indexa si nunca alcanzó el umbral y está por debajo.
 */
export function evaluateHysteresisIndexing(input: HysteresisInput): HysteresisResult {
  if (input.forceIndex) {
    return {
      indexable: true,
      inHysteresis: false,
      meetsThreshold: input.activeCount >= input.threshold,
      daysSinceThreshold: 0,
      reason: "forced",
    }
  }

  const maxShare = input.maxEmployerShare ?? INDEXING_THRESHOLDS.maxEmployerShare
  if (input.topEmployerShare !== undefined && input.topEmployerShare > maxShare) {
    return {
      indexable: false,
      inHysteresis: false,
      meetsThreshold: false,
      daysSinceThreshold: null,
      reason: "employer_concentration",
    }
  }

  if (input.activeCount >= input.threshold) {
    return {
      indexable: true,
      inHysteresis: false,
      meetsThreshold: true,
      daysSinceThreshold: 0,
      reason: "meets_threshold",
    }
  }

  const deindexThreshold = input.deindexThreshold ?? INDEXING_THRESHOLDS.deindexBelowOffers
  const wasIndexed = Boolean(input.previouslyIndexed || input.lastMetThresholdAt)

  if (wasIndexed && input.activeCount >= deindexThreshold) {
    return {
      indexable: true,
      inHysteresis: false,
      meetsThreshold: false,
      daysSinceThreshold: 0,
      reason: "meets_threshold",
    }
  }

  const hysteresisDays = input.hysteresisDays ?? INDEXING_THRESHOLDS.hysteresisDays
  if (wasIndexed && input.lastMetThresholdAt) {
    const lastDate =
      input.lastMetThresholdAt instanceof Date
        ? input.lastMetThresholdAt
        : new Date(input.lastMetThresholdAt)
    if (!Number.isNaN(lastDate.getTime())) {
      const nowMs = (input.now ?? new Date()).getTime()
      const daysSince = Math.max(0, (nowMs - lastDate.getTime()) / 86_400_000)
      if (daysSince < hysteresisDays) {
        return {
          indexable: true,
          inHysteresis: true,
          meetsThreshold: false,
          daysSinceThreshold: Math.floor(daysSince),
          reason: "hysteresis_grace",
        }
      }
      return {
        indexable: false,
        inHysteresis: false,
        meetsThreshold: false,
        daysSinceThreshold: Math.floor(daysSince),
        reason: "below_threshold",
      }
    }
  }

  return {
    indexable: false,
    inHysteresis: false,
    meetsThreshold: false,
    daysSinceThreshold: null,
    reason: "below_threshold",
  }
}

/** Evaluación determinista y síncrona para builds estáticos y generación de sitemaps. */
export function isFacetIndexableSync(
  kind: FacetKind,
  activeCount: number,
  opts?: {
    forceIndex?: boolean
    previouslyIndexed?: boolean
    lastMetThresholdAt?: string | null
    deindexThreshold?: number
    hysteresisDays?: number
    now?: Date
    topEmployerShare?: number
    maxEmployerShare?: number
  },
): boolean {
  return evaluateHysteresisIndexing({
    activeCount,
    threshold: thresholdForFacet(kind),
    deindexThreshold: opts?.deindexThreshold ?? deindexThresholdForFacet(kind),
    previouslyIndexed: opts?.previouslyIndexed,
    lastMetThresholdAt: opts?.lastMetThresholdAt,
    hysteresisDays: opts?.hysteresisDays,
    forceIndex: opts?.forceIndex,
    now: opts?.now,
    topEmployerShare: opts?.topEmployerShare,
    maxEmployerShare: opts?.maxEmployerShare,
  }).indexable
}

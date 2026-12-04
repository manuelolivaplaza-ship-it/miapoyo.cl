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
  hysteresisDays: number
}

export const INDEXING_THRESHOLDS: IndexingThresholds = {
  minOffersRegionFacet: indexacionConfig.minOffersRegionFacet ?? 20,
  minOffersCargoFacet: indexacionConfig.minOffersCargoFacet ?? 10,
  minOffersCargoRegionFacet: indexacionConfig.minOffersCargoRegionFacet ?? 10,
  minOffersComunaFacet: indexacionConfig.minOffersComunaFacet ?? 10,
  minCompanyActiveOffers: indexacionConfig.minCompanyActiveOffers ?? 3,
  hysteresisDays: indexacionConfig.hysteresisDays ?? 14,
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

export interface HysteresisInput {
  activeCount: number
  threshold: number
  /** Fecha ISO o Date de la última vez que la página cumplió el umbral. */
  lastMetThresholdAt?: string | Date | null
  /** Fecha de referencia actual (por defecto `new Date()`). */
  now?: Date
  /** Ventana de histéresis en días (por defecto `INDEXING_THRESHOLDS.hysteresisDays` = 14). */
  hysteresisDays?: number
  /** Permite forzar indexación (por ejemplo, empresa verificada). */
  forceIndex?: boolean
}

export interface HysteresisResult {
  indexable: boolean
  inHysteresis: boolean
  meetsThreshold: boolean
  daysSinceThreshold: number | null
  reason: "forced" | "meets_threshold" | "hysteresis_grace" | "below_threshold"
}

/**
 * Evalúa si una faceta o perfil de empresa es indexable aplicando histéresis de 14 días:
 * si alcanzó el umbral recientemente y cayó levemente, mantiene indexación durante la ventana de gracia.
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

  if (input.activeCount >= input.threshold) {
    return {
      indexable: true,
      inHysteresis: false,
      meetsThreshold: true,
      daysSinceThreshold: 0,
      reason: "meets_threshold",
    }
  }

  const hysteresisDays = input.hysteresisDays ?? INDEXING_THRESHOLDS.hysteresisDays
  if (input.lastMetThresholdAt) {
    const lastDate =
      input.lastMetThresholdAt instanceof Date
        ? input.lastMetThresholdAt
        : new Date(input.lastMetThresholdAt)
    if (!Number.isNaN(lastDate.getTime())) {
      const nowMs = (input.now ?? new Date()).getTime()
      const daysSince = Math.max(0, (nowMs - lastDate.getTime()) / 86_400_000)
      if (daysSince <= hysteresisDays) {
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
  opts?: { forceIndex?: boolean; lastMetThresholdAt?: string | null; now?: Date },
): boolean {
  return evaluateHysteresisIndexing({
    activeCount,
    threshold: thresholdForFacet(kind),
    forceIndex: opts?.forceIndex,
    lastMetThresholdAt: opts?.lastMetThresholdAt,
    now: opts?.now,
  }).indexable
}

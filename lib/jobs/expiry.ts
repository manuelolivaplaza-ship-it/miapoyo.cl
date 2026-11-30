import type { NormalizedOffer } from "./types"

/** Una oferta vence cuando `now` es posterior al fin del día `validThrough` (se compara por fecha, en UTC). */
export function isExpired(offer: Pick<NormalizedOffer, "validThrough">, now: Date): boolean {
  if (!offer.validThrough) return false
  const end = Date.parse(`${offer.validThrough}T23:59:59.999Z`)
  if (Number.isNaN(end)) return false
  return now.getTime() > end
}

/** Oculta las ofertas vencidas. */
export function onlyActiveOffers<T extends Pick<NormalizedOffer, "validThrough">>(offers: T[], now: Date): T[] {
  return offers.filter((o) => !isExpired(o, now))
}

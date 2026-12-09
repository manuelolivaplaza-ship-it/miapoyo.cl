import type { BestOfferItem, BestOffers } from "@/lib/assistant/cards"
import type { RadarMatch } from "@/lib/jobs/radar"
import { modalityLabels } from "@/lib/jobs/types"
import { matchReason, offerPay } from "@/components/platform/offer-meta"

const MAX_ITEMS = 5

/**
 * Qué tan buena es una oferta para esta persona, de 0 a 100.
 * Hoy usa el calce del radar (cargo, habilidades, ubicación, experiencia); es el único lugar que hay que
 * cambiar para usar otra fórmula.
 */
export function offerFitScore(match: RadarMatch): number {
  return Math.max(0, Math.min(100, Math.round(match.score)))
}

function toItem(match: RadarMatch): BestOfferItem {
  const { offer } = match
  const place = [
    offer.modality && offer.modality !== "no_informada" ? modalityLabels[offer.modality] : null,
    offer.comuna || offer.coverage || null,
  ]
    .filter(Boolean)
    .join(" · ")
  const skills = [...(offer.requiredSkills ?? []), ...offer.skills]
  return {
    id: offer.id,
    titulo: offer.title.slice(0, 180),
    empresa: (offer.company || "Empresa no informada").slice(0, 160),
    lugar: (place || "Ubicación no informada").slice(0, 160),
    sueldo: offerPay(match).primary.slice(0, 160),
    calce: offerFitScore(match),
    motivo: matchReason(match).slice(0, 240),
    tienes: match.presentSkills.slice(0, 8).map((s) => s.slice(0, 70)),
    faltan: [...new Set([...match.missingRequired, ...match.missing])].slice(0, 8).map((s) => s.slice(0, 70)),
    habilidades: [...new Set(skills)].slice(0, 16).map((s) => s.slice(0, 70)),
    cargoSlug: offer.cargoSlug ?? null,
    fresca: match.isFresh,
  }
}

/** Las ofertas abiertas que mejor calzan, de mayor a menor puntaje; a igual puntaje, la más reciente. */
export function pickBestOffers(matches: RadarMatch[], reviewed: number): BestOffers {
  const items = [...matches]
    .sort((a, b) => offerFitScore(b) - offerFitScore(a) || a.daysOld - b.daysOld)
    .slice(0, MAX_ITEMS)
    .map(toItem)
  return { revisadas: reviewed, items }
}

/** Resumen en texto que acompaña a la tarjeta: así el asistente entiende de qué ofertas se habla después. */
export function bestOffersSummary(data: BestOffers): string {
  if (data.items.length === 0) {
    return "No encontré ofertas abiertas que calcen con tu búsqueda en este momento. Revisa tus preferencias de búsqueda (cargos, región y habilidades) para ampliar los resultados."
  }
  const lines = data.items.map(
    (item, index) =>
      `${index + 1}. **${item.titulo}** en ${item.empresa} (${item.lugar}) · calce ${item.calce}% · ${item.sueldo}. ${item.motivo}.` +
      (item.faltan.length ? ` Le falta: ${item.faltan.slice(0, 4).join(", ")}.` : ""),
  )
  return `Revisé ${data.revisadas} ofertas abiertas. Estas son las ${data.items.length} que mejor calzan con tu perfil:\n\n${lines.join("\n")}`
}

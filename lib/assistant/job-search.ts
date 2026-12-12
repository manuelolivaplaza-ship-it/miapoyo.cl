import "server-only"
import { findCargos, findRegion, normalize } from "@/lib/ai/match"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel } from "@/lib/jobs/catalog-normalize"
import { isRecentWithinDays } from "@/lib/jobs/freshness"
import { searchPublicOffers } from "@/lib/jobs/search-ranking"
import { modalityLabels } from "@/lib/jobs/types"
import { REMOTE_ONLY_AGGREGATOR_IDS } from "@/lib/structured-data/empleos"
import type { JobResult, JobSearch } from "./cards"

export { jobSearchMarkdown } from "./cards"

// Búsqueda de empleos dentro del chat. Corre sobre el mismo catálogo que /empleos, sin llamar al
// modelo: así funciona rápido, no gasta presupuesto de IA y nunca muestra una oferta inventada.

export const CHAT_MODALITIES = ["presencial", "hibrido", "remoto"] as const
export type ChatModality = (typeof CHAT_MODALITIES)[number]

const MAX_ITEMS = 6

export interface JobSearchInput {
  consulta: string
  region?: string | null
  modalidad?: ChatModality | null
  sinExperiencia?: boolean
}

function relevance(offer: CatalogOffer, words: string[], cargoSlug: string | null) {
  const title = normalize(offer.title)
  let score = 0
  if (cargoSlug && offer.cargoSlug === cargoSlug) score += 4
  for (const w of words) {
    if (title.includes(w)) score += 3
    else if (offer.skills.some((s) => normalize(s).includes(w))) score += 1
  }
  if (offer.verifiedEmployer || offer.nivel === "directo") score += 1
  if (offer.salary) score += 0.5
  return score
}

function toResult(offer: CatalogOffer, now: Date): JobResult {
  const modality = offer.modality && offer.modality !== "no_informada" ? modalityLabels[offer.modality] : null
  const place = [offer.comuna || offer.coverage || null].filter(Boolean).join(" · ")
  return {
    id: offer.id,
    titulo: offer.title.slice(0, 180),
    empresa: (offer.company || "Empresa no informada").slice(0, 160),
    lugar: (place || (offer.modality === "remoto" ? "Remoto" : "Ubicación no informada")).slice(0, 160),
    sueldo: (offer.salary ? salaryLabel(offer.salary) : "Sueldo no informado").slice(0, 160),
    modalidad: modality,
    publicado: offer.datePosted.slice(0, 10),
    nueva: isRecentWithinDays(offer.datePosted, now, 3),
    verificada: Boolean(offer.verifiedEmployer || offer.nivel === "directo"),
    sinExperiencia: Boolean(offer.noExperience || offer.firstJob),
    cargoSlug: offer.cargoSlug ?? null,
    habilidades: [...new Set([...(offer.requiredSkills ?? []), ...offer.skills])].slice(0, 8).map((s) => s.slice(0, 70)),
  }
}

export async function searchJobsForChat(input: JobSearchInput): Promise<JobSearch> {
  const consulta = input.consulta.replace(/\s+/g, " ").trim().slice(0, 120)
  const region = findRegion(input.region ?? undefined)
  const regionSlug = region && region !== "nacional" ? region.slug : ""
  const regionName = region && region !== "nacional" ? region.name : null
  const modalidad = input.modalidad ?? null
  const cargo = consulta ? findCargos(consulta).best : null

  const catalog = await getSearchCatalog()
  const now = new Date()
  const pool = catalog.offers.filter(
    (offer) =>
      !offer.isInternationalRemote &&
      !REMOTE_ONLY_AGGREGATOR_IDS.has(offer.source.id) &&
      !(offer.scamFlags && offer.scamFlags.length > 0),
  )
  const words = normalize(consulta)
    .split(" ")
    .filter((w) => w.length > 2)
  const matched = searchPublicOffers(pool, consulta, regionSlug, modalidad ?? undefined, undefined, cargo ? new Set([cargo.slug]) : undefined)
    .filter((offer) => !input.sinExperiencia || offer.noExperience || offer.firstJob)
    .map((offer) => ({ offer, score: relevance(offer, words, cargo?.slug ?? null) }))
    .sort((a, b) => b.score - a.score || b.offer.datePosted.localeCompare(a.offer.datePosted))

  const params = new URLSearchParams()
  if (consulta) params.set("q", consulta)
  if (regionSlug) params.set("region", regionSlug)
  if (modalidad) params.set("modalidad", modalidad)
  if (input.sinExperiencia) params.set("sinExperiencia", "1")
  const qs = params.toString()

  return {
    consulta,
    region: regionName,
    modalidad: modalidad ? modalityLabels[modalidad] : null,
    sinExperiencia: Boolean(input.sinExperiencia),
    total: matched.length,
    items: matched.slice(0, MAX_ITEMS).map(({ offer }) => toResult(offer, now)),
    verMas: `/empleos${qs ? `?${qs}` : ""}`.slice(0, 400),
  }
}

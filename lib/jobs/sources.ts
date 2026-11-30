import fuentes from "@/data/config/fuentes-ofertas.json"
import type { OfferSource } from "./types"

export const offerSources = fuentes as OfferSource[]

export const activeSources = () => offerSources.filter((s) => s.status === "activa")
export const hasActiveSources = () => activeSources().length > 0

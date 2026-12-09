"use client"

import { createContext, useContext } from "react"
import type { RadarMatch } from "@/lib/jobs/radar"

/**
 * Ofertas del radar que la plataforma ya calculó con el perfil de la persona. El asistente las usa para
 * «Mis mejores ofertas» sin volver a cargar el catálogo. Fuera de la plataforma no hay radar (null).
 */
export interface PlatformRadar {
  /** `false` mientras el catálogo todavía se descarga. */
  ready: boolean
  /** Ofertas abiertas que la persona aún no guardó ni descartó, ya ordenadas por el radar. */
  matches: RadarMatch[]
  /** Ofertas abiertas revisadas en total. */
  reviewed: number
}

export const PlatformRadarContext = createContext<PlatformRadar | null>(null)

export function usePlatformRadar() {
  return useContext(PlatformRadarContext)
}

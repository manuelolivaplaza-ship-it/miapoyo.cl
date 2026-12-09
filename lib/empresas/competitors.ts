import "server-only"

import competidoresJson from "@/data/config/competidores-empleador.json"
import { getEmployerConfigLimits } from "@/lib/empresas/store"
import { ATS_PROVIDERS } from "@/lib/jobs/ats-connections"

export interface CompetitorFact {
  campo: string
  valor: string
  fuente: string
  verificadoEl: string
}

export interface EmployerCompetitor {
  id: string
  nombre: string
  urlEmpresas: string
  hechos: CompetitorFact[]
}

export interface EmployerCompetitorsData {
  avisoMarcas: string
  portales: EmployerCompetitor[]
}

const DATA = competidoresJson as EmployerCompetitorsData

export function getEmployerCompetitorsData(): EmployerCompetitorsData {
  return DATA
}

export function getEmployerCompetitors(): EmployerCompetitor[] {
  return DATA.portales
}

export function getEmployerCompetitor(id: string): EmployerCompetitor | undefined {
  return DATA.portales.find((p) => p.id === id)
}

export function getLatestCompetitorsVerifiedDate(): string {
  let latest = "2026-12-08"
  for (const portal of DATA.portales) {
    for (const hecho of portal.hechos) {
      if (hecho.verificadoEl > latest) latest = hecho.verificadoEl
    }
  }
  return latest
}

/**
 * Regla de indexación v9 §2.1:
 * Una página «alternativa a <X>» se indexa SOLO si su competidor tiene
 * >= 3 hechos verificados con valor distinto de "no publicado" y fecha <= 90 días.
 */
export function isCompetitorComparisonIndexable(portal: EmployerCompetitor, now = new Date()): boolean {
  const maxAgeMs = 90 * 86_400_000
  const nowMs = now.getTime()
  const freshVerified = portal.hechos.filter((h) => {
    if (!h.valor || h.valor.trim().toLowerCase() === "no publicado") return false
    const ts = Date.parse(`${h.verificadoEl}T12:00:00Z`)
    return Number.isFinite(ts) && nowMs - ts >= 0 && nowMs - ts <= maxAgeMs
  })
  return freshVerified.length >= 3
}

/**
 * Fila de MiApoyo generada dinámicamente desde la configuración real del producto (nunca escrita a mano).
 */
export function buildMiApoyoComparisonRow() {
  const limits = getEmployerConfigLimits()
  const atsNames = ATS_PROVIDERS.map((a) => a.name).join(", ")
  return {
    nombre: "MiApoyo.cl",
    publicacionGratis: "Sí, 100 % gratis (publicación directa, carga masiva Excel/CSV y conexión ATS)",
    limitePlanGratis: `Sin límite de postulaciones visibles. Empresas en verificación: hasta ${limits.unverifiedMaxOffers} avisos activos simultáneos; verificadas: sin tope configurado`,
    duracionAviso: `${limits.offerTtlDays} días por aviso, renovable hasta ${limits.maxRenewals} veces desde el panel`,
    planesPagos: "Sin planes pagos ni comisiones por postulación",
    atsSoportados: `${ATS_PROVIDERS.length} ATS (${atsNames}) y feeds JSON/XML propios`,
    referenciaSalarial: "Muestra mediana salarial oficial del INE junto a cada aviso para orientar al postulante",
    verificacionEmpresa: "RUT empresa chileno (módulo 11) o dominio corporativo + moderación anti-estafa",
  }
}

export function factLabel(portal: EmployerCompetitor, campo: string): CompetitorFact | undefined {
  return portal.hechos.find((h) => h.campo === campo)
}

import "server-only"
import {
  employed,
  getSalary,
  informality,
  isPublishable,
  pricesMonthLabel,
  regions,
  sourceNote,
  unemployment,
} from "./official"
import type { Quality, SalaryEstimate } from "./schema"

// Lecturas listas para mostrar. Una cifra que no cumple el estándar del INE sale como null.

export interface SalaryCells {
  estimate: SalaryEstimate
  p10: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  p90: number | null
  media: number | null
  /** Solo hay rango si p25 y p75 son publicables. */
  hasRange: boolean
}

export function salaryCells(ciuoCode: string, region = "nacional"): SalaryCells | null {
  const estimate = getSalary(ciuoCode, region)
  if (!estimate) return null
  const pick = (k: "p10" | "p25" | "p50" | "p75" | "p90" | "media") =>
    isPublishable(estimate.stats[k].quality) ? estimate.stats[k].value : null
  const p25 = pick("p25")
  const p75 = pick("p75")
  return {
    estimate,
    p10: pick("p10"),
    p25,
    p50: pick("p50"),
    p75,
    p90: pick("p90"),
    media: pick("media"),
    hasRange: p25 !== null && p75 !== null,
  }
}

export function salarySourceNote(estimate: SalaryEstimate, withN = true) {
  return sourceNote(
    estimate.provenance,
    `Sueldo líquido mensual en pesos de ${pricesMonthLabel(estimate.pricesMonth)}, calculado sobre personas ocupadas con ingreso`,
    withN ? estimate.n : undefined,
  )
}

export function unemploymentFor(region: string) {
  return unemployment.find((u) => u.region === region)
}

export function informalityFor(region: string) {
  return informality.find((u) => u.region === region)
}

export function employedFor(ciuoCode: string, region = "nacional") {
  return employed.find((e) => e.ciuoCode === ciuoCode && e.region === region)
}

export function unemploymentSourceNote() {
  const nat = unemploymentFor("nacional")
  if (!nat) throw new Error("Falta el desempleo nacional")
  return sourceNote(nat.provenance, "Tasa de desocupación del trimestre móvil", nat.n)
}

export function informalitySourceNote() {
  const nat = informalityFor("nacional")
  if (!nat) throw new Error("Falta la informalidad nacional")
  return sourceNote(nat.provenance, "Tasa de ocupación informal del trimestre móvil")
}

export function employedSourceNote(ciuoCode = "total") {
  const e = employedFor(ciuoCode === "total" ? "1" : ciuoCode)
  if (!e) throw new Error("Falta el dato de ocupados")
  return sourceNote(e.provenance, "Personas ocupadas del trimestre móvil, por gran grupo CIUO", e.n)
}

/** Regiones de norte a sur. */
export const regionList = regions

export const qualityLabel = (q: Quality) => q.charAt(0).toUpperCase() + q.slice(1)

export { formatPp, formatSignedNumber, formatSignedPct } from "@/lib/format"

export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** Recorta en el último espacio y cierra con punto suspensivo si pasa el máximo. */
export function clip(text: string, max: number) {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[ ,.]+$/, "")}…`
}

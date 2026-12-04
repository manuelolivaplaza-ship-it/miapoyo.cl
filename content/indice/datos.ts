import "server-only"
import type { EmbedChartId } from "@/components/embed/charts"
import { getEdicion } from "@/content/indice/ediciones"
import umbralesConfig from "@/data/config/umbrales.json"
import { groupName, isPublishable, longDate, majorGroups, regionName, rollingQuarterLabel, type SourceNote } from "@/lib/data/official"
import {
  employedFor,
  employedSourceNote,
  formatPp,
  formatSignedNumber,
  regionList,
  salaryCells,
  salarySourceNote,
  unemploymentFor,
  unemploymentSourceNote,
} from "@/lib/data/views"
import { formatCLP, formatNumber, formatRate } from "@/lib/format"
import { getSearchCatalog } from "@/lib/jobs/catalog"

// Todo sale de data/official (validado con zod). Una cifra que no cumple el estándar del INE se omite.

export const GROUP_CODES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]

export interface ChartRow {
  label: string
  value: number
  display: string
}

export interface ChartData {
  id: EmbedChartId
  title: string
  description: string
  rows: ChartRow[]
  note: SourceNote
  /** Fecha en texto de la última descarga del dato. */
  updatedLabel: string
}

function totalSalary() {
  const cells = salaryCells("total")
  if (!cells || cells.p50 === null) throw new Error("Falta el sueldo mediano nacional")
  return cells
}

export function chartData(id: EmbedChartId): ChartData {
  switch (id) {
    case "desempleo-region": {
      const nat = unemploymentFor("nacional")
      if (!nat) throw new Error("Falta el desempleo nacional")
      const note = unemploymentSourceNote()
      const rows = regionList.flatMap((r) => {
        const u = unemploymentFor(r.slug)
        return u && isPublishable(u.quality) ? [{ label: r.name, value: u.rate, display: formatRate(u.rate) }] : []
      })
      return {
        id,
        title: "Desempleo por región",
        description: `Tasa de desocupación, trimestre ${rollingQuarterLabel(nat.period)}`,
        rows,
        note,
        updatedLabel: longDate(note.downloadedAt),
      }
    }
    case "sueldos-grupos": {
      const note = salarySourceNote(totalSalary().estimate, false)
      const rows = GROUP_CODES.flatMap((code) => {
        const p50 = salaryCells(code)?.p50
        return p50 != null ? [{ label: majorGroups[code] ?? code, value: p50, display: formatCLP(p50) }] : []
      })
      return {
        id,
        title: "Sueldo mediano por gran grupo ocupacional",
        description: "Sueldo líquido mensual mediano en Chile, según el grupo ocupacional de la ocupación principal",
        rows,
        note,
        updatedLabel: longDate(note.downloadedAt),
      }
    }
    case "sueldos-region": {
      const note = salarySourceNote(totalSalary().estimate, false)
      const rows = regionList
        .flatMap((r) => {
          const p50 = salaryCells("total", r.slug)?.p50
          return p50 != null ? [{ label: r.name, value: p50, display: formatCLP(p50) }] : []
        })
        .sort((a, b) => b.value - a.value)
      return {
        id,
        title: "Sueldo mediano por región",
        description: "Sueldo líquido mensual mediano de todas las personas ocupadas, de mayor a menor",
        rows,
        note,
        updatedLabel: longDate(note.downloadedAt),
      }
    }
    case "indice-ocupados-grupos": {
      const nat = unemploymentFor("nacional")
      const note = employedSourceNote()
      const rows = GROUP_CODES.flatMap((code) => {
        const e = employedFor(code)
        return e && isPublishable(e.employed.quality)
          ? [{ label: majorGroups[code] ?? code, value: e.employed.value, display: formatNumber(e.employed.value) }]
          : []
      })
      return {
        id,
        title: "Personas ocupadas por gran grupo ocupacional",
        description: `Personas ocupadas en Chile por gran grupo CIUO-08.CL${nat ? `, trimestre ${rollingQuarterLabel(nat.period)}` : ""}`,
        rows,
        note,
        updatedLabel: longDate(note.downloadedAt),
      }
    }
  }
}

// ---------- Edición del índice ----------

export interface EdicionDatos {
  quarter: string
  national: { rate: number; yearChangePp: number | null } | null
  nationalMedian: number
  salaryNote: SourceNote
  unemploymentNote: SourceNote
  employedNote: SourceNote
  salaryByRegion: { region: string; slug: string; p50: number; position: number }[]
  unemploymentByRegion: { region: string; rate: number; yearChangePp: number | null }[]
  employedByGroup: { code: string; name: string; employed: number; yearChange: number | null; yearChangePct: number | null }[]
}

export function edicionDatos(slug: string): EdicionDatos | null {
  if (!getEdicion(slug)) return null
  const nat = unemploymentFor("nacional")
  if (!nat) throw new Error("Falta el desempleo nacional")
  const total = totalSalary()

  const salaryByRegion = regionList
    .flatMap((r) => {
      const p50 = salaryCells("total", r.slug)?.p50
      return p50 != null ? [{ region: r.name, slug: r.slug, p50 }] : []
    })
    .sort((a, b) => b.p50 - a.p50)
    .map((r, i) => ({ ...r, position: i + 1 }))

  const unemploymentByRegion = regionList.flatMap((r) => {
    const u = unemploymentFor(r.slug)
    return u && isPublishable(u.quality) ? [{ region: r.name, rate: u.rate, yearChangePp: u.yearChangePp }] : []
  })

  const employedByGroup = GROUP_CODES.flatMap((code) => {
    const e = employedFor(code)
    return e && isPublishable(e.employed.quality)
      ? [{ code, name: groupName(code), employed: e.employed.value, yearChange: e.yearChange, yearChangePct: e.yearChangePct }]
      : []
  })

  return {
    quarter: rollingQuarterLabel(nat.period),
    national: isPublishable(nat.quality) ? { rate: nat.rate, yearChangePp: nat.yearChangePp } : null,
    nationalMedian: total.p50!,
    salaryNote: salarySourceNote(total.estimate, false),
    unemploymentNote: unemploymentSourceNote(),
    employedNote: employedSourceNote(),
    salaryByRegion,
    unemploymentByRegion,
    employedByGroup,
  }
}

const direction = (n: number) => (n > 0 ? "al alza" : n < 0 ? "a la baja" : "sin cambio")

/** Párrafos de la nota de la edición. Solo describen lo que muestran los datos, sin causas. */
export function notaParrafos(d: EdicionDatos): string[] {
  const out: string[] = []

  if (d.national) {
    const ch = d.national.yearChangePp
    const change =
      ch === null
        ? ""
        : ch === 0
          ? ", sin cambio frente al mismo trimestre de 2025"
          : `, ${formatPp(ch)} frente al mismo trimestre de 2025`
    out.push(`En el trimestre ${d.quarter}, la tasa de desocupación nacional fue de ${formatRate(d.national.rate)}${change}.`)
  }

  const byRate = [...d.unemploymentByRegion].sort((a, b) => b.rate - a.rate)
  if (byRate.length >= 2) {
    const hi = byRate[0]
    const lo = byRate[byRate.length - 1]
    out.push(
      `Entre las regiones con dato fiable, la tasa más alta fue la de ${hi.region} (${formatRate(hi.rate)}) y la más baja la de ${lo.region} (${formatRate(lo.rate)}).`,
    )
  }

  if (d.salaryByRegion.length >= 2) {
    const hi = d.salaryByRegion[0]
    const lo = d.salaryByRegion[d.salaryByRegion.length - 1]
    out.push(
      `La mitad de las personas ocupadas en Chile gana menos de ${formatCLP(d.nationalMedian)} líquidos al mes (pesos de octubre de 2026, ESI 2025). La mediana regional más alta es la de ${hi.region} (${formatCLP(hi.p50)}) y la más baja la de ${lo.region} (${formatCLP(lo.p50)}).`,
    )
  }

  const withChange = d.employedByGroup.filter((g) => g.yearChange !== null)
  if (withChange.length >= 2) {
    const sorted = [...withChange].sort((a, b) => b.yearChange! - a.yearChange!)
    const up = sorted[0]
    const down = sorted[sorted.length - 1]
    out.push(
      `En doce meses, el grupo con mayor variación de personas ocupadas fue «${up.name}» (${formatSignedNumber(up.yearChange!)}, ${direction(up.yearChange!)}) y el de menor variación «${down.name}» (${formatSignedNumber(down.yearChange!)}, ${direction(down.yearChange!)}).`,
    )
  }

  out.push("Esta nota describe las cifras de la edición. No explica sus causas ni predice su evolución.")
  return out
}

// ---------- Sección de ofertas propias (umbral de umbrales.json) ----------

export const INDICE_OFFERS_MIN = umbralesConfig.minOffersForIndiceSection ?? 1000
export const INDICE_SOURCES_MIN = umbralesConfig.minSourcesForIndiceSection ?? 3

export interface IndiceOffersSummary {
  totalOffers: number
  sourceCount: number
  meetsThreshold: boolean
  checkedAt: string
  topRegions: { region: string; count: number }[]
  sources: { id: string; name: string; terms: string }[]
}

export async function indiceOffersSummary(): Promise<IndiceOffersSummary> {
  try {
    const catalog = await getSearchCatalog()
    const chileOffers = catalog.offers.filter(
      (o) => o.availability !== "closed" && o.source.id !== "jobicy" && !o.isInternationalRemote,
    )
    const sourceMap = new Map<string, { id: string; name: string; terms: string }>()
    const regionCounts = new Map<string, number>()

    for (const offer of chileOffers) {
      if (!sourceMap.has(offer.source.id)) {
        sourceMap.set(offer.source.id, {
          id: offer.source.id,
          name: offer.source.name,
          terms: offer.source.terms,
        })
      }
      if (offer.regionSlug) {
        regionCounts.set(offer.regionSlug, (regionCounts.get(offer.regionSlug) ?? 0) + 1)
      }
    }

    const totalOffers = chileOffers.length
    const sourceCount = sourceMap.size
    const meetsThreshold = totalOffers >= INDICE_OFFERS_MIN && sourceCount >= INDICE_SOURCES_MIN

    const topRegions = [...regionCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([slug, count]) => ({ region: regionName(slug), count }))

    return {
      totalOffers,
      sourceCount,
      meetsThreshold,
      checkedAt: catalog.checkedAt.slice(0, 10),
      topRegions,
      sources: [...sourceMap.values()],
    }
  } catch {
    return {
      totalOffers: 0,
      sourceCount: 0,
      meetsThreshold: false,
      checkedAt: new Date().toISOString().slice(0, 10),
      topRegions: [],
      sources: [],
    }
  }
}

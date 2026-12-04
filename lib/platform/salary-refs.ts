import "server-only"
import { cargos, datasets, regions } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import type { CargoRefOption, RegionRefOption } from "@/lib/jobs/radar"

let cachedCargos: CargoRefOption[] | null = null
let cachedRegions: RegionRefOption[] | null = null

function resolveEsiYear(): number {
  const esiDataset = datasets.find((d) => d.sourceIds.includes("ine-esi"))
  const match = esiDataset?.temporalCoverage?.match(/\b(20\d{2})\b/)
  return match ? Number(match[1]) : 2025
}

export function shortenGroupName(name: string): string {
  const commaIdx = name.indexOf(",")
  const base = commaIdx > 0 ? name.slice(0, commaIdx) : name
  return base.trim()
}

export function getCargoRefOptions(): CargoRefOption[] {
  if (cachedCargos) return cachedCargos
  const esiYear = resolveEsiYear()
  cachedCargos = cargos.map((c) => {
    const national = salaryCells(c.dataGroup.code, "nacional")
    const byRegion: Record<string, { p25: number | null; p50: number | null; p75: number | null }> = {}
    for (const r of regions) {
      const reg = salaryCells(c.dataGroup.code, r.slug)
      if (reg?.p50) {
        byRegion[r.slug] = { p25: reg.p25, p50: reg.p50, p75: reg.p75 }
      }
    }
    return {
      slug: c.slug,
      name: c.name,
      ciuoCode: c.ciuo.code,
      synonyms: c.synonyms,
      groupName: c.dataGroup.name,
      groupShortName: shortenGroupName(c.dataGroup.name),
      esiYear,
      sourceKind: "ine_esi" as const,
      nationalP25: national?.p25 ?? null,
      nationalP50: national?.p50 ?? null,
      nationalP75: national?.p75 ?? null,
      byRegion,
    }
  })
  return cachedCargos
}

export function getRegionRefOptions(): RegionRefOption[] {
  if (cachedRegions) return cachedRegions
  cachedRegions = regions.map(({ slug, name }) => ({ slug, name }))
  return cachedRegions
}

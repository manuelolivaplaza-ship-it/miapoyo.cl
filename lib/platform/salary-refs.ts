import "server-only"
import { cargos, regions } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import type { CargoRefOption, RegionRefOption } from "@/lib/jobs/radar"

let cachedCargos: CargoRefOption[] | null = null
let cachedRegions: RegionRefOption[] | null = null

export function getCargoRefOptions(): CargoRefOption[] {
  if (cachedCargos) return cachedCargos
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
      synonyms: c.synonyms,
      groupName: c.dataGroup.name,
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

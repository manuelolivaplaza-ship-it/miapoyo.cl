import type { CatalogOffer } from "./catalog-model"
import { skillKey } from "./catalog-normalize"

export const MIN_REGIONAL_OFFERS = 10
const MIN_SALARY_SAMPLE = 5

const key = (cargo: string, region: string) => cargo + "/" + region

export function jobAggregates(offers: CatalogOffer[]) {
  const groups = new Map<string, CatalogOffer[]>()
  for (const offer of offers) {
    if (!offer.cargoSlug || !offer.regionSlug || !offer.source.aggregates || offer.modality === "remoto") continue
    const index = key(offer.cargoSlug, offer.regionSlug)
    const group = groups.get(index) ?? []
    group.push(offer)
    groups.set(index, group)
  }
  return [...groups.entries()].flatMap(([id, group]) => {
    if (group.length < MIN_REGIONAL_OFFERS) return []
    const bySkill = new Map<string, { name: string; count: number }>()
    const basisGroups = new Map<string, number[]>()
    for (const offer of group) {
      for (const [normalized, name] of new Map(offer.skills.map((skill) => [skillKey(skill), skill]))) {
        const already = bySkill.get(normalized)
        bySkill.set(normalized, { name: already?.name ?? name, count: (already?.count ?? 0) + 1 })
      }
      const salary = offer.salary
      if (salary?.currency === "CLP" && salary.period === "mes") {
        const basis = salary.basis ?? ""
        const values = basisGroups.get(basis) ?? []
        values.push(((salary.min ?? salary.max ?? 0) + (salary.max ?? salary.min ?? 0)) / 2)
        basisGroups.set(basis, values)
      }
    }
    const [basis, sample] = [...basisGroups.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? ["", []]
    const ordered = sample.sort((a, b) => a - b)
    const middle = Math.floor(ordered.length / 2)
    const [cargoSlug, regionSlug] = id.split("/")
    const sortedDates = group.map(({ datePosted }) => datePosted).sort()
    return [{
      cargoSlug, regionSlug, count: group.length, from: sortedDates[0], through: sortedDates.at(-1)!,
      salary: ordered.length >= MIN_SALARY_SAMPLE ? {
        median: Math.round(ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2),
        sample: ordered.length, basis,
      } : null,
      skills: [...bySkill.values()].filter(({ count }) => count >= 2).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es")).slice(0, 8),
      sources: [...new Map(group.map(({ source }) => [source.id, source])).values()],
    }]
  })
}

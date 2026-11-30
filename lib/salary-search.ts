import { normalizeText } from "@/lib/jobs/match"

export interface SearchCargo {
  slug: string
  name: string
  synonyms: string[]
  group: string
  /** Mediana nacional del grupo ya formateada, o null si no es publicable. */
  median: string | null
  /** Regiones con ficha de sueldo para el cargo. */
  regions: string[]
}

export interface SearchCareer {
  slug: string
  name: string
  synonyms: string[]
  cargoSlugs: string[]
}

export interface SearchRegion {
  slug: string
  name: string
}

export type SearchResult = {
  kind: "cargo"
  item: SearchCargo
} | {
  kind: "career"
  item: SearchCareer
}

export function salaryMatchRank(query: string, item: Pick<SearchCargo, "name" | "synonyms">) {
  const name = normalizeText(item.name)
  const synonyms = item.synonyms.map(normalizeText)
  if (name === query) return 0
  if (synonyms.includes(query)) return 1
  if (name.startsWith(query)) return 2
  if (synonyms.some((synonym) => synonym.startsWith(query))) return 3
  if (name.includes(query) || synonyms.some((synonym) => synonym.includes(query))) return 4
  return Infinity
}

export function salarySearchResults({
  query,
  region,
  cargos,
  careers,
  featured,
  minLength,
}: {
  query: string
  region: string
  cargos: SearchCargo[]
  careers: SearchCareer[]
  featured?: string[]
  minLength: number
}): { options: SearchResult[]; relatedCareer: string | null } {
  if (!query) {
    const options = featured?.flatMap((slug): SearchResult[] => {
      const item = cargos.find((cargo) => cargo.slug === slug)
      return item ? [{ kind: "cargo", item }] : []
    }) ?? []
    return { options, relatedCareer: null }
  }
  const normalized = normalizeText(query)
  if (normalized.length < minLength) return { options: [], relatedCareer: null }

  const hasRegionalData = (item: SearchCargo) => Number(item.regions.includes(region))
  const cargoResults = cargos
    .map((item) => ({ kind: "cargo" as const, item, rank: salaryMatchRank(normalized, item) }))
    .filter(({ rank }) => Number.isFinite(rank))
    .sort((a, b) =>
      a.rank - b.rank || hasRegionalData(b.item) - hasRegionalData(a.item) || a.item.name.localeCompare(b.item.name, "es"),
    )
  const careerResults = careers
    .map((item) => ({ kind: "career" as const, item, rank: salaryMatchRank(normalized, item) }))
    .filter(({ rank }) => Number.isFinite(rank))
    .sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, "es"))
  const matches = [...cargoResults, ...careerResults].sort((a, b) => a.rank - b.rank)
  const best = matches[0]

  if (best?.kind === "career" && (best.rank <= 1 || (careerResults.length === 1 && normalized.length >= 3))) {
    const related = best.item.cargoSlugs
      .map((slug) => cargos.find((cargo) => cargo.slug === slug))
      .filter((cargo): cargo is SearchCargo => cargo !== undefined)
      .sort((a, b) => hasRegionalData(b) - hasRegionalData(a))
    return {
      options: [best, ...related.slice(0, 7).map((item) => ({ kind: "cargo" as const, item }))],
      relatedCareer: best.item.name,
    }
  }

  return { options: matches.slice(0, 7), relatedCareer: null }
}

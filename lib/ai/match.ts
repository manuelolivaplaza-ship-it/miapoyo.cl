import "server-only"
import { cargos, regions } from "@/lib/data/official"
import type { Cargo } from "@/lib/data/schema"

/** Minúsculas, sin tildes ni signos: para comparar nombres. */
export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

/** «Médico/a» pasa a «Médico». */
export const stripGender = (s: string) => s.replace(/\/\s?[ao]s?\b/gi, "")

export function cargoTerms(c: Cargo): string[] {
  return [...new Set([c.name, stripGender(c.name), ...c.synonyms, ...c.synonyms.map(stripGender)])]
}

/** Busca un cargo por slug, nombre o sinónimo. Devuelve el mejor (si es claro) y alternativas cercanas. */
export function findCargos(query: string, limit = 5): { best: Cargo | null; candidates: Cargo[] } {
  const q = normalize(query)
  if (!q) return { best: null, candidates: [] }
  const exact = cargos.find((c) => c.slug === q.replace(/ /g, "-") || cargoTerms(c).some((t) => normalize(t) === q))
  if (exact) return { best: exact, candidates: [exact] }
  const qTokens = q.split(" ").filter((t) => t.length > 2)
  const scored = cargos
    .map((c) => {
      let score = 0
      for (const t of cargoTerms(c).map(normalize)) {
        if (t.includes(q) || q.includes(t)) score = Math.max(score, 10)
        const words = t.split(" ")
        const overlap = qTokens.filter((tok) => words.some((w) => w.startsWith(tok.slice(0, 5)))).length
        score = Math.max(score, overlap)
      }
      return { c, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
  const candidates = scored.slice(0, limit).map((x) => x.c)
  const best = scored[0] && scored[0].score >= 10 && (scored[1]?.score ?? 0) < 10 ? scored[0].c : null
  return { best, candidates }
}

/** Devuelve "nacional", una región o null si no se reconoce. */
export function findRegion(query: string | undefined | null) {
  if (!query) return "nacional" as const
  const q = normalize(query)
  if (!q || q === "chile" || q === "nacional" || q === "pais") return "nacional" as const
  const r = regions.find((x) => {
    const names = [x.slug.replace(/-/g, " "), normalize(x.name), normalize(x.officialName)]
    return names.some((n) => n === q || n.includes(q) || q.includes(n))
  })
  return r ?? null
}

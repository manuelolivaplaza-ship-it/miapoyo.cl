import "server-only"
import { cargos } from "@/lib/data/official"
import { getSearchCatalog } from "./catalog"
import type { CatalogOffer } from "./catalog-model"
import { normalizeSearchText, normalizeSpanishGenderToken } from "./search-engine"

export type SuggestionKind = "cargo" | "habilidad" | "empresa"

export interface SearchSuggestion {
  kind: SuggestionKind
  label: string
  /** Avisos vigentes que coinciden con la sugerencia. */
  count: number
}

interface Entry extends SearchSuggestion {
  key: string
  words: string[]
  /** Título o cargo completo (no solo el comienzo de uno). */
  complete: boolean
}

const INDEX_TTL_MS = 10 * 60_000
let cached: { builtAt: number; entries: Entry[] } | null = null
let building: Promise<Entry[]> | null = null

/** Clave para agrupar variantes: sin tildes, sin «/a» ni «(a)» y con el género unificado («ingeniera» = «ingeniero»). */
function keyOf(label: string) {
  return normalizeSearchText(label).split(" ").map(normalizeSpanishGenderToken).join(" ")
}

/**
 * Deja el título de un aviso como algo que una persona escribiría al buscar:
 * sin paréntesis, sin lo que va tras « - » o « | » (empresa, ciudad, código) y sin MAYÚSCULAS sostenidas.
 */
export function cleanOfferTitle(raw: string): string | null {
  let title = raw.replace(/\s*[([][^)\]]*[)\]]\s*/g, " ")
  title = title.split(/\s+[-–—|·]\s+|\s*[|·•]\s*|,\s+|:\s+/)[0] ?? ""
  title = title.replace(/\s+/g, " ").trim().replace(/[.\-–—/]+$/, "").trim()
  if (title.length < 3 || title.length > 56) return null
  if (!/[a-záéíóúñ]/i.test(title)) return null
  // Tipo oración, como se escribe al buscar; las siglas cortas (QA, TI, IA, SAP) se conservan.
  title = title
    .split(" ")
    .map((word, i) => (i > 0 && !(word.length <= 4 && word === word.toUpperCase() && /[A-Z]/.test(word)) ? word.toLowerCase() : word))
    .join(" ")
  if (title === title.toUpperCase()) title = title.charAt(0) + title.slice(1).toLowerCase()
  return title.charAt(0).toUpperCase() + title.slice(1)
}

// Un comienzo de título que termina en una de estas palabras no es una búsqueda completa («Ingeniero de»).
const DANGLING = new Set(["de", "del", "en", "y", "e", "o", "u", "para", "la", "el", "los", "las", "a", "al", "con", "por", "of", "and", "the", "for"])

function tally(
  map: Map<string, { kind: SuggestionKind; count: number; variants: Map<string, number> }>,
  kind: SuggestionKind,
  label: string,
) {
  const key = `${kind}:${keyOf(label)}`
  if (key.endsWith(":")) return
  const item = map.get(key) ?? { kind, count: 0, variants: new Map<string, number>() }
  item.count += 1
  item.variants.set(label, (item.variants.get(label) ?? 0) + 1)
  map.set(key, item)
}

function buildEntries(offers: CatalogOffer[]): Entry[] {
  const map = new Map<string, { kind: SuggestionKind; count: number; variants: Map<string, number> }>()
  const byCargo = new Map<string, number>()
  // Claves que vienen de un título o cargo completo; las demás son comienzos («Ingeniero») y piden 2+ avisos.
  const complete = new Set<string>()

  for (const offer of offers) {
    const title = cleanOfferTitle(offer.title)
    if (title) {
      tally(map, "cargo", title)
      complete.add(`cargo:${keyOf(title)}`)
      const words = title.split(" ")
      for (let n = 1; n <= Math.min(3, words.length - 1); n++) {
        if (DANGLING.has(normalizeSearchText(words[n - 1]))) continue
        tally(map, "cargo", words.slice(0, n).join(" "))
      }
    }
    for (const skill of new Set(offer.skills)) tally(map, "habilidad", skill)
    if (offer.company.trim()) tally(map, "empresa", offer.company.trim())
    if (offer.cargoSlug) byCargo.set(offer.cargoSlug, (byCargo.get(offer.cargoSlug) ?? 0) + 1)
  }

  // Los cargos oficiales siempre se pueden sugerir, aunque hoy no haya un título idéntico en los avisos.
  for (const cargo of cargos) {
    const label = cargo.name.replace(/\s*\([^)]*\)/g, "")
    const key = `cargo:${keyOf(label)}`
    complete.add(key)
    const count = byCargo.get(cargo.slug) ?? 0
    const existing = map.get(key)
    if (existing) existing.count = Math.max(existing.count, count)
    else map.set(key, { kind: "cargo", count, variants: new Map([[label, 1]]) })
  }

  // Un comienzo con los mismos avisos que un título más largo no agrega nada («AI» y «AI trainers» = «AI trainers network»).
  const sortedKeys = [...map.keys()].sort()
  const redundant = new Set<string>()
  sortedKeys.forEach((key, i) => {
    const item = map.get(key)!
    if (item.kind !== "cargo" || complete.has(key)) return
    for (let j = i + 1; j < sortedKeys.length && sortedKeys[j].startsWith(key); j++) {
      if (sortedKeys[j].startsWith(`${key} `) && map.get(sortedKeys[j])!.count === item.count) {
        redundant.add(key)
        break
      }
    }
  })

  return [...map.entries()].filter(([fullKey, item]) => !redundant.has(fullKey) && (item.kind !== "cargo" || complete.has(fullKey) || item.count >= 2)).map(([fullKey, item]) => {
    const label = [...item.variants.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0]
    const key = fullKey.slice(fullKey.indexOf(":") + 1)
    return { kind: item.kind, label, count: item.count, key, words: normalizeSearchText(label).split(" "), complete: complete.has(fullKey) }
  })
}

async function entries(): Promise<Entry[]> {
  if (cached && Date.now() - cached.builtAt < INDEX_TTL_MS) return cached.entries
  if (!building) {
    building = getSearchCatalog()
      .then(({ offers }) => {
        const built = buildEntries(offers)
        cached = { builtAt: Date.now(), entries: built }
        return built
      })
      .finally(() => {
        building = null
      })
  }
  return building
}

/**
 * Sugerencias para completar la búsqueda de empleos: cada palabra escrita debe ser el comienzo de una palabra
 * de la sugerencia («ing pro» → «Ingeniero de proyectos»). Primero lo que empieza igual, luego lo que más se publica.
 */
export async function searchSuggestions(query: string): Promise<SearchSuggestion[]> {
  const all = await entries()
  const normalized = normalizeSearchText(query)

  if (normalized.length < 2) {
    return all
      .filter((e) => e.kind === "cargo" && e.complete && e.count > 0)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"))
      .slice(0, 6)
      .map(({ kind, label, count }) => ({ kind, label, count }))
  }

  const tokens = normalized.split(" ")
  const genderKey = keyOf(query)
  const scored: Array<Entry & { score: number }> = []
  for (const entry of all) {
    if (!tokens.every((t) => entry.words.some((w) => w.startsWith(t)))) continue
    const starts = entry.key.startsWith(genderKey) || entry.words.join(" ").startsWith(normalized)
    const firstWord = entry.words[0]?.startsWith(tokens[0]) ?? false
    scored.push({ ...entry, score: (starts ? 4 : 0) + (firstWord ? 1 : 0) + Math.log10(entry.count + 1) })
  }
  scored.sort((a, b) => b.score - a.score || a.label.length - b.label.length || a.label.localeCompare(b.label, "es"))

  const limits: Record<SuggestionKind, number> = { cargo: 6, habilidad: 2, empresa: 2 }
  const out: SearchSuggestion[] = []
  for (const entry of scored) {
    if (limits[entry.kind] <= 0) continue
    // Un nombre de empresa o habilidad que coincide sin avisos no ayuda; un cargo oficial sí.
    if (entry.kind !== "cargo" && entry.count === 0) continue
    limits[entry.kind] -= 1
    out.push({ kind: entry.kind, label: entry.label, count: entry.count })
    if (out.length >= 8) break
  }
  return out
}

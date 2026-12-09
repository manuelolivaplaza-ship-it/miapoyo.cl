import { createHash } from "node:crypto"
import habilidades from "@/data/config/encaje-habilidades.json"
import sinonimos from "@/data/config/habilidades-sinonimos.json"

// Diccionario de habilidades del puntaje de encaje: alias → clave canónica, con implicancias
// (quien sabe PostgreSQL también sabe SQL). Une encaje-habilidades.json con los sinónimos
// que ya usa el calce de la plataforma.

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#./ ]+/g, " ")
    .replace(/\//g, " ")
    .replace(/\.(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

interface SkillEntry {
  key: string
  label: string
  implies: string[]
}

interface RawSkill {
  alias: string[]
  perfil?: string[]
  implica?: string[]
}

const entries = new Map<string, SkillEntry>()
/** Alias que se pueden buscar en el texto de un aviso. */
const textAliases = new Map<string, string>()
/** Alias que solo valen al leer un perfil (incluye los de texto). */
const profileAliases = new Map<string, string>()

for (const [label, raw] of Object.entries(habilidades.habilidades as Record<string, RawSkill>)) {
  const key = normalize(label)
  entries.set(key, { key, label, implies: (raw.implica ?? []).map(normalize) })
  for (const alias of [label, ...raw.alias]) {
    const a = normalize(alias)
    if (a && !textAliases.has(a)) textAliases.set(a, key)
    if (a && !profileAliases.has(a)) profileAliases.set(a, key)
  }
  for (const alias of raw.perfil ?? []) {
    const a = normalize(alias)
    if (a && !profileAliases.has(a)) profileAliases.set(a, key)
  }
}

// Variantes del calce existente demasiado genéricas para leer un aviso («manager» no es un ERP).
const GENERIC_VARIANTS = new Set(["manager", "balance", "bi", "kpi", "kpis", "b2", "c1", "planillas", "postventa", "despacho", "abastecimiento"])

// Sinónimos del calce existente (por ejemplo «inglés», «licencia de conducir»): se suman si no chocan.
for (const [canonical, variants] of Object.entries(sinonimos.synonyms as Record<string, string[]>)) {
  const canonKey = normalize(canonical)
  const target = profileAliases.get(canonKey) ?? canonKey
  if (!entries.has(target)) entries.set(target, { key: target, label: canonical.charAt(0).toUpperCase() + canonical.slice(1), implies: [] })
  for (const variant of [canonical, ...variants]) {
    const v = normalize(variant)
    if (!v || GENERIC_VARIANTS.has(v)) continue
    if (!profileAliases.has(v)) profileAliases.set(v, target)
    if (!textAliases.has(v)) textAliases.set(v, target)
  }
}

// El inglés se mide aparte (nivel de idioma), no como habilidad.
const LANGUAGE_KEYS = new Set(["ingles", "english"])
for (const k of LANGUAGE_KEYS) {
  textAliases.delete(k)
  entries.delete(k)
}

/** Huella del diccionario de habilidades: si cambia, la ingesta reprocesa las ofertas. */
export const SKILLS_FINGERPRINT = createHash("sha256")
  .update(JSON.stringify([...textAliases.entries()]))
  .digest("base64url")
  .slice(0, 12)

/** Alias ordenados del más largo al más corto, para que «excel avanzado» gane sobre «excel». */
const sortedTextAliases = [...textAliases.entries()].sort((a, b) => b[0].length - a[0].length)

export function skillLabel(key: string): string {
  return entries.get(key)?.label ?? key
}

export function isKnownSkill(key: string): boolean {
  return entries.has(key)
}

/** Lleva una habilidad escrita por la persona (o por un conector) a su clave canónica. */
export function canonicalSkill(raw: string): string {
  const n = normalize(raw)
  if (!n || LANGUAGE_KEYS.has(n)) return ""
  return profileAliases.get(n) ?? n
}

/** Suma las habilidades implicadas (PostgreSQL ⇒ SQL). */
export function expandSkills(keys: Iterable<string>): Set<string> {
  const out = new Set<string>()
  const stack = [...keys]
  while (stack.length > 0) {
    const k = stack.pop()
    if (!k || out.has(k)) continue
    out.add(k)
    for (const implied of entries.get(k)?.implies ?? []) stack.push(implied)
  }
  return out
}

/** Busca habilidades del diccionario en un texto ya normalizado. Devuelve claves canónicas sin repetir. */
export function findSkills(normalizedText: string): string[] {
  const padded = ` ${normalizedText} `
  const found: string[] = []
  const seen = new Set<string>()
  let remaining = padded
  for (const [alias, key] of sortedTextAliases) {
    if (!remaining.includes(` ${alias} `)) continue
    // Quita el alias para que «excel avanzado» no cuente también «excel».
    remaining = remaining.split(` ${alias} `).join("  ")
    if (!seen.has(key)) {
      seen.add(key)
      found.push(key)
    }
  }
  return found
}

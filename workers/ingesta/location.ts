import comunasData from "../../data/official/comunas.json"
import regionesData from "../../data/official/regiones.json"
import type { NormalizedLocation } from "./types"

interface ComunaEntry {
  slug: string
  nombre: string
  regionSlug: string
  regionIne: number
  capital: boolean
}

interface RegionEntry {
  slug: string
  ineCode: number
  name: string
  officialName: string
}

const comunas = (comunasData as { comunas: ComunaEntry[] }).comunas
const regiones = regionesData as RegionEntry[]

export function normalizeGeoText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const comunaByNorm = new Map<string, ComunaEntry>()
for (const c of comunas) {
  comunaByNorm.set(normalizeGeoText(c.nombre), c)
  comunaByNorm.set(normalizeGeoText(c.slug.replace(/-/g, " ")), c)
}

const regionByNorm = new Map<string, RegionEntry>()
for (const r of regiones) {
  regionByNorm.set(normalizeGeoText(r.name), r)
  regionByNorm.set(normalizeGeoText(r.officialName), r)
  regionByNorm.set(normalizeGeoText(r.slug.replace(/-/g, " ")), r)
}

// Alias comunes en ATS internacionales y locales
const REGION_ALIASES: Record<string, string> = {
  rm: "metropolitana",
  "region metropolitana": "metropolitana",
  "santiago metropolitan": "metropolitana",
  "santiago metropolitan region": "metropolitana",
  "metropolitana de santiago": "metropolitana",
  "gran santiago": "metropolitana",
  "v region": "valparaiso",
  "quinta region": "valparaiso",
  "region de valparaiso": "valparaiso",
  "valparaiso region": "valparaiso",
  "vina del mar": "valparaiso",
  "viii region": "biobio",
  "octava region": "biobio",
  "region del biobio": "biobio",
  "region del bio bio": "biobio",
  concepcion: "biobio",
  biobio: "biobio",
  "bio bio": "biobio",
  "bio-bio": "biobio",
  "iv region": "coquimbo",
  "vi region": "ohiggins",
  "vii region": "maule",
  "ix region": "araucania",
  araucania: "araucania",
  "x region": "los-lagos",
  "xiv region": "los-rios",
  "xv region": "arica-y-parinacota",
  "xvi region": "nuble",
  "i region": "tarapaca",
  "ii region": "antofagasta",
  "ii r": "antofagasta",
  "iii region": "atacama",
  "xi region": "aysen",
  "xii region": "magallanes",
  "1ra": "tarapaca",
  "2da": "antofagasta",
  "3ra": "atacama",
  "4ta": "coquimbo",
  "5ta": "valparaiso",
  "6ta": "ohiggins",
  "7ma": "maule",
  "8va": "biobio",
  "9na": "araucania",
  "10ma": "los-lagos",
  "11va": "aysen",
  "12va": "magallanes",
  "14va": "los-rios",
  "15va": "arica-y-parinacota",
  "16va": "nuble",
  "cooperativa bernardo o": "ohiggins",
  "cooperativa bernardo o higgins": "ohiggins",
  "o higgins": "ohiggins",
  ohiggins: "ohiggins",
  "los lagos": "los-lagos",
  "los rios": "los-rios",
  nuble: "nuble",
  tarapaca: "tarapaca",
  atacama: "atacama",
  magallanes: "magallanes",
  aysen: "aysen",
  "rm -": "metropolitana",
  "bi de chile": "metropolitana",
}

const EXTRA_CHILE_COMUNA_TO_REGION: Record<string, { nombre: string; regionSlug: string }> = {
  "san joaquin": { nombre: "San Joaquín", regionSlug: "metropolitana" },
  melipilla: { nombre: "Melipilla", regionSlug: "metropolitana" },
  talagante: { nombre: "Talagante", regionSlug: "metropolitana" },
  buin: { nombre: "Buin", regionSlug: "metropolitana" },
  paine: { nombre: "Paine", regionSlug: "metropolitana" },
  penaflor: { nombre: "Peñaflor", regionSlug: "metropolitana" },
  "el monte": { nombre: "El Monte", regionSlug: "metropolitana" },
  "isla de maipo": { nombre: "Isla de Maipo", regionSlug: "metropolitana" },
  molina: { nombre: "Molina", regionSlug: "maule" },
  lontue: { nombre: "Molina", regionSlug: "maule" },
  constitucion: { nombre: "Constitución", regionSlug: "maule" },
  cauquenes: { nombre: "Cauquenes", regionSlug: "maule" },
  parral: { nombre: "Parral", regionSlug: "maule" },
  "tierra amarilla": { nombre: "Tierra Amarilla", regionSlug: "atacama" },
  vallenar: { nombre: "Vallenar", regionSlug: "atacama" },
  caldera: { nombre: "Caldera", regionSlug: "atacama" },
  nacimiento: { nombre: "Nacimiento", regionSlug: "biobio" },
  arauco: { nombre: "Arauco", regionSlug: "biobio" },
  coronel: { nombre: "Coronel", regionSlug: "biobio" },
  lota: { nombre: "Lota", regionSlug: "biobio" },
  tome: { nombre: "Tomé", regionSlug: "biobio" },
  "san vicente": { nombre: "San Vicente", regionSlug: "ohiggins" },
  machali: { nombre: "Machalí", regionSlug: "ohiggins" },
  rengo: { nombre: "Rengo", regionSlug: "ohiggins" },
  "santa cruz": { nombre: "Santa Cruz", regionSlug: "ohiggins" },
  marchigue: { nombre: "Marchigüe", regionSlug: "ohiggins" },
  chiloe: { nombre: "Chiloé", regionSlug: "los-lagos" },
  "posada lilen": { nombre: "Calama", regionSlug: "antofagasta" },
  "ministro hales": { nombre: "Calama", regionSlug: "antofagasta" },
  "radomiro tomic": { nombre: "Calama", regionSlug: "antofagasta" },
  chuquicamata: { nombre: "Calama", regionSlug: "antofagasta" },
  "el teniente": { nombre: "Rancagua", regionSlug: "ohiggins" },
  andina: { nombre: "Los Andes", regionSlug: "valparaiso" },
  salvador: { nombre: "Diego de Almagro", regionSlug: "atacama" },
  ventanas: { nombre: "Puchuncaví", regionSlug: "valparaiso" },
  mejillones: { nombre: "Mejillones", regionSlug: "antofagasta" },
  tocopilla: { nombre: "Tocopilla", regionSlug: "antofagasta" },
  sanfelipe: { nombre: "San Felipe", regionSlug: "valparaiso" },
  "san felipe": { nombre: "San Felipe", regionSlug: "valparaiso" },
  "los andes": { nombre: "Los Andes", regionSlug: "valparaiso" },
  limache: { nombre: "Limache", regionSlug: "valparaiso" },
  villarrica: { nombre: "Villarrica", regionSlug: "araucania" },
  pucon: { nombre: "Pucón", regionSlug: "araucania" },
  angol: { nombre: "Angol", regionSlug: "araucania" },
  sanfernando: { nombre: "San Fernando", regionSlug: "ohiggins" },
  "san fernando": { nombre: "San Fernando", regionSlug: "ohiggins" },
  "san carlos": { nombre: "San Carlos", regionSlug: "nuble" },
}

const COMUNA_ALIASES: Record<string, string> = {
  stgo: "santiago",
  "santiago centro": "santiago",
  "ciudad empresarial": "huechuraba",
  "el golf": "las condes",
  "nueva las condes": "las condes",
  chicureo: "colina",
  curauma: "valparaiso",
  placilla: "valparaiso",
  renaca: "vina del mar",
  "san pedro de la paz": "san pedro de la paz",
  "puerto varas": "puerto varas",
  "puerto montt": "puerto montt",
  osorno: "osorno",
  valdivia: "valdivia",
  temuco: "temuco",
  chillan: "chillan",
  talcahuano: "talcahuano",
  concepcion: "concepcion",
  rancagua: "rancagua",
  "vina del mar": "vina del mar",
  valparaiso: "valparaiso",
  antofagasta: "antofagasta",
  calama: "calama",
  iquique: "iquique",
  "la serena": "la serena",
  coquimbo: "coquimbo",
  "punta arenas": "punta arenas",
  copiapo: "copiapo",
  talca: "talca",
  curico: "curico",
  linares: "linares",
  ovalle: "ovalle",
  arica: "arica",
  castro: "castro",
  ancud: "ancud",
  coyhaique: "coyhaique",
  providencia: "providencia",
  "las condes": "las condes",
  vitacura: "vitacura",
  nunoa: "nunoa",
  huechuraba: "huechuraba",
  quilicura: "quilicura",
  maipu: "maipu",
  pudahuel: "pudahuel",
  "san bernardo": "san bernardo",
  "puente alto": "puente alto",
  "lo barnechea": "lo barnechea",
  "la florida": "la florida",
  renca: "renca",
  lampa: "lampa",
  colina: "colina",
  "los angeles": "los angeles",
  "san antonio": "san antonio",
  quillota: "quillota",
  quilpue: "quilpue",
  "villa alemana": "villa alemana",
  concon: "concon",
}

const FALSE_POSITIVE_PHRASES = [
  "santiago de queretaro",
  "santiago queretaro",
  "santiago de compostela",
  "santiago de los caballeros",
  "santiago de cuba",
  "santiago del estero",
  "santiago de veraguas",
  "santiago de cali",
  "valparaiso in",
  "valparaiso indiana",
  "valparaiso us",
  "valparaiso zacatecas",
  "los angeles ca",
  "san antonio tx",
  "santa cruz de la sierra",
  "santa cruz de tenerife",
  "santa cruz ca",
  "la florida fl",
]

const NON_CHILE_COUNTRY_TOKENS = [
  "argentina",
  "brasil",
  "brazil",
  "colombia",
  "mexico",
  "peru",
  "uruguay",
  "paraguay",
  "bolivia",
  "ecuador",
  "venezuela",
  "costa rica",
  "panama",
  "guatemala",
  "el salvador",
  "honduras",
  "nicaragua",
  "dominicana",
  "cuba",
  "puerto rico",
  "spain",
  "espana",
  "compostela",
  "queretaro",
  "united states",
  "estados unidos",
  "usa",
  "canada",
  "united kingdom",
  "uk",
  "germany",
  "alemania",
  "france",
  "francia",
  "portugal",
  "india",
  "philippines",
  "poland",
  "ukraine",
  "romania",
  "australia",
  "singapore",
  "japan",
]

const PROHIBITED_DOMAINS_OR_ACCOUNTS = [
  "jobgether",
  "jooble",
  "neuvoo",
  "talent.com",
  "computrabajo",
  "chiletrabajos",
  "trabajando.cl",
  "laborum",
  "bumeran",
  "indeed.com",
  "glassdoor.com",
  "ziprecruiter.com",
  "simplyhired.com",
  "remoterocketship",
  "getonbrd.com/redirect",
  "crossover.com",
]

export function isProhibitedAggregator(params: {
  company?: string
  applyUrl?: string
  domain?: string
}): boolean {
  const combined = normalizeGeoText(
    `${params.company ?? ""} ${params.applyUrl ?? ""} ${params.domain ?? ""}`,
  )
  return PROHIBITED_DOMAINS_OR_ACCOUNTS.some((token) => combined.includes(normalizeGeoText(token)))
}

function hasWordToken(haystack: string, token: string): boolean {
  const padded = ` ${haystack} `
  return padded.includes(` ${token} `)
}

export function detectSecondaryChileGeo(text: string): {
  regionSlug?: string
  comuna?: string
  comunaSlug?: string
} {
  const norm = normalizeGeoText(text)
  if (!norm) return {}
  const geo = detectComunaAndRegion(norm)
  if (geo.comuna) {
    return {
      regionSlug: geo.regionSlug,
      comuna: geo.comuna.nombre,
      comunaSlug: geo.comuna.slug,
    }
  }
  return { regionSlug: geo.regionSlug }
}

function detectComunaAndRegion(normText: string): {
  comuna?: { slug: string; nombre: string; regionSlug: string }
  regionSlug?: string
} {
  const spaced = normText.replace(/[/-]+/g, " ").replace(/\s+/g, " ").trim()
  let matchedComuna: { slug: string; nombre: string; regionSlug: string } | undefined
  let bestLen = 0

  for (const [alias, targetNorm] of Object.entries(COMUNA_ALIASES)) {
    if (hasWordToken(spaced, alias) && alias.length > bestLen) {
      const entry = comunaByNorm.get(targetNorm)
      if (entry) {
        matchedComuna = entry
        bestLen = alias.length
      }
    }
  }

  for (const [normName, entry] of comunaByNorm) {
    if (normName.length < 4) continue
    if (hasWordToken(spaced, normName) && normName.length > bestLen) {
      matchedComuna = entry
      bestLen = normName.length
    }
  }

  for (const [extraKey, extraVal] of Object.entries(EXTRA_CHILE_COMUNA_TO_REGION)) {
    if (hasWordToken(spaced, extraKey) && extraKey.length > bestLen) {
      matchedComuna = {
        slug: extraKey.replace(/\s+/g, "-"),
        nombre: extraVal.nombre,
        regionSlug: extraVal.regionSlug,
      }
      bestLen = extraKey.length
    }
  }

  if (matchedComuna) {
    return { comuna: matchedComuna, regionSlug: matchedComuna.regionSlug }
  }

  for (const [alias, slug] of Object.entries(REGION_ALIASES)) {
    if (hasWordToken(spaced, alias) || hasWordToken(normText, alias)) {
      return { regionSlug: slug }
    }
  }

  for (const [normName, entry] of regionByNorm) {
    if (normName.length >= 4 && hasWordToken(spaced, normName)) {
      return { regionSlug: entry.slug }
    }
  }

  return {}
}

export function normalizeChileLocation(input: {
  locationText?: string
  countryCode?: string
  isRemote?: boolean
  isInternationalSource?: boolean
}): NormalizedLocation {
  const rawLoc = (input.locationText ?? "").trim()
  const norm = normalizeGeoText(rawLoc)
  const normCountry = normalizeGeoText(input.countryCode ?? "")

  if (input.isInternationalSource) {
    const parts = rawLoc
      .split(/[,;|/]+/)
      .map((p) => normalizeGeoText(p))
      .filter(Boolean)
    const acceptsChile = parts.some((p) =>
      ["chile", "latam", "latin america", "latin america and caribbean", "south america", "anywhere", "worldwide"].includes(p) ||
      p.includes("latin america") ||
      p.includes("latam"),
    )
    if (!acceptsChile) {
      return { isChile: false, isInternationalRemote: false, rejectedReason: "geo_not_chile_or_latam" }
    }
    const mentionsChileExplicitly = parts.includes("chile") || hasWordToken(norm, "chile")
    return {
      isChile: true,
      isInternationalRemote: true,
      coverage: mentionsChileExplicitly || parts.some((p) => p.includes("latam") || p.includes("latin america"))
        ? "Remoto (acepta Chile)"
        : "Remoto internacional",
    }
  }

  const mentionsOtherCountry = NON_CHILE_COUNTRY_TOKENS.some((c) => hasWordToken(norm, c))
  const isFalsePositivePhrase =
    FALSE_POSITIVE_PHRASES.some((phrase) => hasWordToken(norm, phrase)) ||
    (hasWordToken(norm, "chile chico") && mentionsOtherCountry)

  if (isFalsePositivePhrase && !hasWordToken(norm, "chile") && normCountry !== "cl") {
    return { isChile: false, isInternationalRemote: false, rejectedReason: "non_chile_false_positive" }
  }
  if (hasWordToken(norm, "chile chico") && mentionsOtherCountry) {
    return { isChile: false, isInternationalRemote: false, rejectedReason: "non_chile_false_positive" }
  }

  const explicitChile =
    normCountry === "cl" ||
    normCountry === "chile" ||
    hasWordToken(norm, "chile") ||
    /\bcl\b/.test(norm) ||
    hasWordToken(norm, "rm") ||
    hasWordToken(norm, "stgo") ||
    hasWordToken(norm, "region metropolitana") ||
    hasWordToken(norm, "ciudad empresarial") ||
    hasWordToken(norm, "el golf") ||
    hasWordToken(norm, "chicureo")

  const mentionsLatam =
    hasWordToken(norm, "latam") ||
    hasWordToken(norm, "latin america") ||
    hasWordToken(norm, "latinoamerica") ||
    hasWordToken(norm, "south america") ||
    hasWordToken(norm, "sudamerica")
  const mentionsWorldwide =
    hasWordToken(norm, "worldwide") ||
    hasWordToken(norm, "anywhere") ||
    hasWordToken(norm, "global")

  const geo = detectComunaAndRegion(norm)

  if (explicitChile && (mentionsOtherCountry || mentionsLatam || mentionsWorldwide) && (input.isRemote !== false || !geo.comuna)) {
    return {
      isChile: true,
      isInternationalRemote: true,
      regionSlug: geo.regionSlug,
      comuna: geo.comuna?.nombre,
      comunaSlug: geo.comuna?.slug,
      coverage: "Remoto (acepta Chile)",
    }
  }

  if (mentionsLatam && (input.isRemote === true || hasWordToken(norm, "remote") || hasWordToken(norm, "remoto"))) {
    return {
      isChile: true,
      isInternationalRemote: true,
      coverage: "Remoto (acepta Chile)",
    }
  }

  if (mentionsOtherCountry && !explicitChile) {
    return { isChile: false, isInternationalRemote: false, rejectedReason: "non_chile_country" }
  }

  // "Santiago" sin país explícito puede ser Santiago de Compostela o Santiago de Cuba si viene con otro país,
  // pero ya descartamos NON_CHILE_COUNTRY_TOKENS arriba. Si es Santiago o comuna chilena única, aceptamos si
  // tiene Chile explícito o comuna chilena clara (no ambigua).
  if (explicitChile) {
    return {
      isChile: true,
      isInternationalRemote: false,
      regionSlug: geo.regionSlug ?? (hasWordToken(norm, "santiago") ? "metropolitana" : undefined),
      comuna: geo.comuna?.nombre ?? (hasWordToken(norm, "santiago") ? "Santiago" : undefined),
      comunaSlug: geo.comuna?.slug ?? (hasWordToken(norm, "santiago") ? "santiago" : undefined),
    }
  }

  // Comunas chilenas inequívocas (excluyendo nombres genéricos que existen fuera de Chile como "san jose", "san antonio", "la union", "san carlos", "victoria", "santa cruz", "san fernando", "santiago", "florida", "san felipe", "san javier", "los angeles", "san vicente")
  const AMBIGUOUS_OUTSIDE_CHILE = new Set([
    "santiago",
    "la-union",
    "san-jose-de-maipo",
    "san-antonio",
    "san-carlos",
    "victoria",
    "santa-cruz",
    "san-fernando",
    "la-florida",
    "florida",
    "san-felipe",
    "san-javier",
    "los-angeles",
    "san-vicente",
    "conception",
    "valencia",
    "buenos-aires",
    "independencia",
    "providencia",
    "la-reina",
    "reina",
    "las-condes",
  ])

  if (geo.comuna && !AMBIGUOUS_OUTSIDE_CHILE.has(geo.comuna.slug)) {
    return {
      isChile: true,
      isInternationalRemote: false,
      regionSlug: geo.regionSlug,
      comuna: geo.comuna.nombre,
      comunaSlug: geo.comuna.slug,
    }
  }

  if (geo.regionSlug && (norm.includes("region") || geo.regionSlug === "metropolitana" || geo.regionSlug === "valparaiso" || geo.regionSlug === "biobio" || geo.regionSlug === "antofagasta")) {
    return {
      isChile: true,
      isInternationalRemote: false,
      regionSlug: geo.regionSlug,
      comuna: geo.comuna?.nombre,
      comunaSlug: geo.comuna?.slug,
    }
  }

  return { isChile: false, isInternationalRemote: false, rejectedReason: "not_chile_location" }
}

const ES_STOPWORDS = new Set([
  "para",
  "con",
  "sobre",
  "buscamos",
  "empresa",
  "equipo",
  "experiencia",
  "requisitos",
  "funciones",
  "beneficios",
  "postular",
  "modalidad",
  "contrato",
  "sueldo",
  "trabajo",
  "nuestro",
  "somos",
  "cargo",
])

const EN_STOPWORDS = new Set([
  "the",
  "and",
  "with",
  "for",
  "you",
  "will",
  "our",
  "team",
  "experience",
  "requirements",
  "responsibilities",
  "benefits",
  "looking",
  "join",
  "role",
  "work",
  "remote",
  "skills",
])

const REQUIRES_ENGLISH_RE =
  /(?:fluent\s+english|english\s+(?:required|fluency|proficiency)|proficient\s+in\s+english|advanced\s+english|ingl[eé]s\s+(?:avanzado|fluido|excluyente|requerido|intermedio-?avanzado)|b2\/?c1\s*(?:english|ingl[eé]s)|c1\/?c2\s*(?:english|ingl[eé]s))/i

export function detectJobLanguage(
  title: string,
  description?: string,
): { language: "es" | "en"; requiresEnglish: boolean } {
  const sample = `${title} ${(description ?? "").replace(/<[^>]+>/g, " ").slice(0, 1200)}`
  const tokens = normalizeGeoText(sample).split(/\s+/).filter(Boolean)
  let esScore = 0
  let enScore = 0
  for (const tok of tokens) {
    if (ES_STOPWORDS.has(tok)) esScore++
    if (EN_STOPWORDS.has(tok)) enScore++
  }
  const language: "es" | "en" = enScore > esScore ? "en" : "es"
  const requiresEnglish = language === "en" || REQUIRES_ENGLISH_RE.test(sample)
  return { language, requiresEnglish }
}

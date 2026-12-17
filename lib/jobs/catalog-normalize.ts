import { normalizeText } from "./match"
import { httpsUrl, offerSchema, type CatalogOffer } from "./catalog-model"
import type { CargoRef } from "./types"

const skills: Record<string, string[]> = {
  Excel: ["microsoft excel", "ms excel"],
  "Power BI": ["powerbi", "power-bi"],
  SQL: ["t-sql", "sql server", "postgresql", "mysql"],
  Python: [],
  Javascript: ["js", "ecmascript"],
  TypeScript: [],
  React: ["react.js", "reactjs", "react native"],
  "Node.js": ["nodejs", "node js"],
  AWS: ["amazon web services"],
  Azure: ["microsoft azure"],
  Docker: [],
  Kubernetes: ["k8s"],
  Linux: [],
  Bash: [],
  Git: ["github", "gitlab"],
  Tableau: [],
  Figma: [],
  SAP: [],
  Salesforce: [],
  HubSpot: [],
  "Google Sheets": ["hojas de calculo de google"],
  "Análisis de datos": ["data analysis", "data analytics"],
  "Atención al cliente": ["customer support", "customer service", "servicio al cliente"],
  "Gestión de proyectos": ["project management"],
  "Control de inventario": ["inventory management", "inventory control"],
  Scrum: [],
  Contabilidad: ["accounting", "bookkeeping"],
  Inglés: ["english"],
}

export function containsWords(haystack: string, phrase: string) {
  const find = normalizeText(phrase)
  return Boolean(find) && (" " + normalizeText(haystack).replace(/[.]+(?=\s|$)/g, "") + " ").includes(" " + find + " ")
}

export function skillKey(value: string) {
  const normalized = normalizeText(value)
  const known = Object.entries(skills).find(([label, alternatives]) =>
    [label, ...alternatives].some((name) => normalizeText(name) === normalized))
  return normalizeText(known?.[0] ?? value)
}

export function detectSkills(description: string) {
  return Object.entries(skills).flatMap(([label, aliases]) =>
    [label, ...aliases].some((name) => containsWords(description, name)) ? [label] : []).slice(0, 24)
}

export function listUnique(values: string[]) {
  const seen = new Set<string>()
  return values.filter((value) => {
    const key = normalizeText(value)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const entity: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  rsquo: "'",
  lsquo: "'",
  ldquo: '"',
  rdquo: '"',
  laquo: '"',
  raquo: '"',
  bull: "-",
  middot: " ",
  hellip: "...",
  iquest: "¿",
  iexcl: "¡",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  ntilde: "ñ",
  uuml: "ü",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  Ntilde: "Ñ",
  Uuml: "Ü",
  ccedil: "ç",
  Ccedil: "Ç",
  ordm: "º",
  ordf: "ª",
  deg: "°",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
}

function decodeEntities(input: string): string {
  let current = input
  for (let pass = 0; pass < 3; pass++) {
    const next = current.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] !== "#") return entity[code] ?? entity[code.toLowerCase()] ?? whole
      const point = code[1]?.toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(point) && point > 31 && point <= 0x10ffff ? String.fromCodePoint(point) : " "
    })
    if (next === current) break
    current = next
  }
  return current
}

export function plainText(value: string) {
  if (!value) return ""
  const decodedBefore = decodeEntities(value)
  const stripped = decodedBefore
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\s*\/?\s*(?:p|div|li|h[1-6]|br|section|article|ul|ol|tr|td|th)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
  return decodeEntities(stripped)
    .replace(/[<>]/g, " ")
    .replace(/&(?:#x[\da-f]+|#\d+|[a-z]{2,12});/gi, " ")
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, " ")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
}

const englishRoles: Record<string, string[]> = {
  "analista-de-datos": [
    "data analyst",
    "analytics analyst",
    "data engineer",
    "data scientist",
    "analytics engineer",
    "business intelligence",
    "machine learning engineer",
    "ai engineer",
  ],
  "analista-financiero": ["financial analyst", "fp a analyst", "finance analyst", "treasury analyst"],
  "analista-contable": ["accounting analyst", "accountant", "general accountant", "senior accountant"],
  "analista-de-control-de-gestion": ["controller", "business controller", "financial controller", "management control"],
  "asistente-administrativo": ["administrative assistant", "executive assistant", "office assistant"],
  "administrativo": ["administrative analyst", "office coordinator", "administrative coordinator"],
  "analista-de-recursos-humanos": [
    "hr analyst",
    "human resources analyst",
    "people analyst",
    "talent acquisition",
    "recruiter",
    "hr business partner",
    "hrbp",
    "people partner",
  ],
  "ejecutivo-comercial": [
    "account executive",
    "sales representative",
    "sales executive",
    "account manager",
    "key account manager",
    "business development",
    "sales development",
    "sales specialist",
  ],
  "jefe-de-ventas": ["head of sales", "sales manager", "commercial manager", "sales lead"],
  "desarrollador-de-software": [
    "software engineer",
    "software developer",
    "full stack",
    "fullstack",
    "backend engineer",
    "backend developer",
    "frontend engineer",
    "frontend developer",
    "devops engineer",
    "site reliability engineer",
    "qa engineer",
    "qa automation",
    "mobile developer",
    "ios developer",
    "android developer",
    "react developer",
    "python developer",
    "java developer",
    "node developer",
    "platform engineer",
    "cloud engineer",
  ],
  "especialista-de-marketing": [
    "marketing specialist",
    "marketing manager",
    "digital marketing",
    "growth marketing",
    "growth manager",
    "performance marketing",
    "brand manager",
    "community manager",
    "social media manager",
    "paid media",
  ],
  "jefe-de-proyectos": [
    "project manager",
    "product manager",
    "product owner",
    "scrum master",
    "technical project manager",
    "delivery manager",
  ],
  "disenador-ux-ui": ["ux designer", "ui designer", "ux ui designer", "product designer", "graphic designer"],
  "tecnico-de-mantenimiento": ["maintenance technician", "field service technician", "field technician"],
  "ejecutivo-de-atencion-al-cliente": ["customer success", "customer support", "customer experience", "client support"],
  "soporte-informatico": ["it support", "help desk", "helpdesk", "service desk", "technical support engineer"],
  "supervisor-de-operaciones": ["operations manager", "operations analyst", "operations specialist", "operations lead"],
}

// Correspondencias de títulos explícitos con grupos primarios del CIUO-08.CL del INE.
// Etiquetas ambiguas se dejan sin código. Solo los cargos de la taxonomía MiApoyo tienen una ficha asociada.
const occupationalTitles: Record<string, string[]> = {
  "1330": ["gerente de informática", "gerente de tecnología de la información", "director de desarrollo de software",
    "directora de desarrollo de software", "software engineering director", "cloud engineering manager", "openstack engineering manager",
    "engineering manager ubuntu", "engineering manager mlops", "engineering manager apparmor", "engineering manager data platform",
    "engineering manager ceph", "engineering manager distributed systems", "engineering manager security standards"],
  "2166": ["diseñador gráfico", "diseñadora gráfica", "graphic designer"],
  "2411": ["accounting manager", "accountant", "contador auditor", "contadora auditora"],
  "2423": ["especialista en reclutamiento", "recruitment specialist", "senior recruiter", "talent acquisition specialist"],
  "2431": ["especialista en marketing", "marketing specialist", "marketing automation specialist", "lifecycle marketing", "performance marketer"],
  "2434": ["especialista en venta de software", "software sales engineer", "software solution sales", "ubuntu sales engineer"],
  "2511": ["analista de sistemas de información", "information systems analyst", "systems analyst", "cloud solutions architect"],
  "2512": ["desarrollador de software", "desarrolladora de software", "ingeniero de software", "ingeniera de software",
    "software engineer", "software developer", "backend engineer", "backend developer", "full stack engineer",
    "full stack developer", "engineer full stack", "linux kernel engineer", "golang engineer", "microservices engineer",
    "python engineer", "distributed systems engineer", "orioledb developer", "data api engineer", "principal ai engineer",
    "rust engineering lead", "release engineer"],
  "2513": ["desarrollador web", "desarrolladora web", "web developer", "frontend developer", "web frontend engineer"],
  "2521": ["administrador de bases de datos", "administradora de bases de datos", "database administrator", "database engineer"],
  "2522": ["administrador de sistemas", "administradora de sistemas", "systems administrator", "system administrator",
    "site reliability engineer", "site reliability gitops engineer", "linux systems engineer", "linux platform integration",
    "containerization virtualisation engineer", "cloud platform engineer"],
  "2529": ["ingeniero en ciberseguridad", "especialista en ciberseguridad", "security operations engineer",
    "information security engineer", "application security engineer", "security architect", "cybersecurity engineer",
    "ubuntu security engineer", "web security engineer", "pentester"],
  "2641": ["technical author", "technical writer", "redactor técnico", "redactora técnica"],
  "2643": ["linguist", "interpreter", "translator", "traductor", "traductora", "intérprete"],
}

export function codeForTitle(title: string) {
  let best: { code: string; length: number } | undefined
  for (const [code, aliases] of Object.entries(occupationalTitles)) {
    for (const alias of aliases) {
      if (alias.length > (best?.length ?? 0) && containsWords(title, alias)) best = { code, length: alias.length }
    }
  }
  return best?.code
}

function expandCargoNameAliases(name: string): string[] {
  const clean = name.replace(/\/a\b/gi, "")
  const fem = name.replace(/([a-zA-ZáéíóúñÁÉÍÓÚÑ]+)\/a\b/gi, (_, stem: string) =>
    stem.endsWith("or") ? `${stem}a` : `${stem.slice(0, -1)}a`,
  )
  return Array.from(new Set([name, clean, fem]))
}

export function cargoForTitle(title: string, cargos: CargoRef[]) {
  let best: CargoRef | undefined
  let weight = 0
  for (const cargo of cargos) {
    const aliases = [
      ...expandCargoNameAliases(cargo.name),
      ...cargo.synonyms,
      ...(englishRoles[cargo.slug] ?? []),
    ]
    for (const alias of aliases) {
      const length = normalizeText(alias).length
      if (length > weight && containsWords(title, alias)) {
        best = cargo
        weight = length
      }
    }
  }
  return best
}

export function similarRole(title: string, goal: string) {
  if (containsWords(title, goal)) return true
  const words = normalizeText(goal).split(" ").filter((word) => word.length > 3)
  return words.length >= 2 && words.every((word) => containsWords(title, word))
}

const directRoleAliases: Record<string, string[]> = {
  "analista-de-datos": ["data analyst", "analytics analyst", "analista de datos"],
  "analista-bi": ["business intelligence analyst", "bi analyst", "analista de inteligencia de negocios", "analista bi"],
  "desarrollador-de-software": ["desarrollador de software", "desarrolladora de software", "software developer", "software engineer", "ingeniero de software", "ingeniera de software"],
  "contador-auditor": ["contador auditor", "contadora auditora", "accountant", "auditor contable"],
  "enfermeria": ["enfermero", "enfermera", "registered nurse", "staff nurse", "enfermería"],
  "ejecutivo-comercial": ["ejecutivo comercial", "ejecutiva comercial", "ejecutivo de ventas", "sales executive", "sales representative", "account executive"],
}

export function directRoleMatch(title: string, cargoSlug: string | undefined, goal: string) {
  if (similarRole(title, goal) || normalizeText(goal).replace(/ /g, "-") === cargoSlug) return true
  return Object.values(directRoleAliases).some((aliases) =>
    aliases.some((alias) => normalizeText(goal) === normalizeText(alias)) && aliases.some((alias) => containsWords(title, alias)))
}

export function sourceLink(raw: string, hosts: readonly string[]) {
  const url = httpsUrl(raw)
  return url && hosts.includes(url.hostname.toLowerCase()) ? raw : undefined
}

const dayFormats = new Map<string, Intl.DateTimeFormat>()

function dayFormat(timeZone: string) {
  let format = dayFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    dayFormats.set(timeZone, format)
  }
  return format
}

export function publishDay(raw: string, timeZone = "America/Santiago") {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + "T12:00:00Z" : raw.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/, "$1T$2Z"))
  if (!Number.isFinite(date.getTime())) return undefined
  const parts = Object.fromEntries(dayFormat(timeZone)
    .formatToParts(date).map(({ type, value }) => [type, value]))
  return [parts.year, parts.month, parts.day].join("-")
}

export function sanitizeOffer(candidate: unknown): CatalogOffer | null {
  const result = offerSchema.safeParse(candidate)
  return result.success ? result.data : null
}

export function slugifyCompany(name: string): string | undefined {
  const slug = normalizeText(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
  return slug || undefined
}

export function deduplicate(offers: CatalogOffer[]) {
  const seenIds = new Set<string>()
  const seenUrls = new Set<string>()
  const isDirectOffer = (o: CatalogOffer) =>
    o.source.id === "publicacion-directa" || o.source.id === "miapoyo" || o.nivel === "directo"
  const ordered = [...offers].sort((a, b) =>
    Number(isDirectOffer(b)) - Number(isDirectOffer(a)) ||
    Number(a.source.id === "jobicy") - Number(b.source.id === "jobicy") ||
    Number(a.source.aggregates) - Number(b.source.aggregates) ||
    b.datePosted.localeCompare(a.datePosted) ||
    a.id.localeCompare(b.id))

  const result: CatalogOffer[] = []
  const bySignature = new Map<string, CatalogOffer[]>()

  for (const offer of ordered) {
    const url = new URL(offer.url)
    const idKey = "id:" + offer.id
    const urlKey = "url:" + url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/$/, "")
    if (seenIds.has(idKey) || seenUrls.has(urlKey)) continue

    if (offer.company) {
      const sig = [offer.company, offer.title, offer.comuna ?? ""].map(normalizeText).join("|")
      const offerMs = Date.parse(`${offer.datePosted}T12:00:00Z`)
      const group = bySignature.get(sig) ?? []
      const match = group.find((primary) => {
        const primaryMs = Date.parse(`${primary.datePosted}T12:00:00Z`)
        return Number.isFinite(offerMs) && Number.isFinite(primaryMs) && Math.abs(primaryMs - offerMs) <= 14 * 86_400_000
      })

      if (match) {
        seenIds.add(idKey)
        seenUrls.add(urlKey)
        const existing = match.alsoPublishedOn ?? []
        if (
          offer.source.id !== match.source.id &&
          !existing.some((item) => item.id === offer.source.id && item.url === offer.url)
        ) {
          match.alsoPublishedOn = [
            ...existing,
            { id: offer.source.id, name: offer.source.name, url: offer.url },
          ].slice(0, 10)
        }
        continue
      }

      seenIds.add(idKey)
      seenUrls.add(urlKey)
      const cloned: CatalogOffer = { ...offer }
      group.push(cloned)
      bySignature.set(sig, group)
      result.push(cloned)
      continue
    }

    seenIds.add(idKey)
    seenUrls.add(urlKey)
    result.push(offer)
  }

  return result
}

const clp = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 })
const periods = { mes: "al mes", ano: "al año", hora: "por hora", dia: "por día", semana: "por semana" } as const

export function salaryLabel(salary: CatalogOffer["salary"]) {
  if (!salary) return "Sueldo sin informar"
  const { min, max, currency, period, basis } = salary
  const prefix = currency === "CLP" ? "$" : currency + " "
  const first = min ?? max ?? 0
  const range = min && max && min !== max ? " a " + prefix + clp.format(max) : ""
  const start = !min ? "Hasta " : !max ? "Desde " : ""
  return start + prefix + clp.format(first) + range + " " + periods[period] + (basis ? " · " + (basis === "liquido" ? "líquido" : "bruto") : "")
}

export function canonicalOfferId(id: string): string {
  return id.includes(":") ? id : `miapoyo:${id}`
}

export function canonicalOfferUrl(id: string, baseUrl = "https://miapoyo.cl"): string {
  return `${baseUrl.replace(/\/+$/, "")}/empleos/aviso/${encodeURIComponent(canonicalOfferId(id))}`
}

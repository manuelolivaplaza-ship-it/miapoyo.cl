import seedEmpresasJson from "@/data/config/fuentes-empresas.seed.json"
import fuentesCandidatasV7Json from "@/data/config/fuentes-candidatas-v7.json"
import fuentesCandidatasV8Json from "@/data/config/fuentes-candidatas-v8.json"
import fuentesCandidatasV8cJson from "@/data/config/fuentes-candidatas-v8c.json"
import fuentesDecisionesJson from "@/data/config/fuentes-decisiones.json"
import fuentesOfertasJson from "@/data/config/fuentes-ofertas.json"
import type { SeedSource, SourceEstado, SourceTipo } from "../../workers/ingesta/types"

export interface RawSeedCompanyEntry {
  ats: string
  slug: string
  name?: string
  nombre?: string
  endpoint: string
  total?: number
  chile?: number
  totalReportado?: number
  chileReportado?: number
  estado?: SourceEstado
  motivoEstado?: string
  dominioEmpresa?: string
  consultora?: boolean
  tipo?: SourceTipo
  terminosUrl?: string
  fullDescriptionAllowed?: boolean
  nota?: string
  id?: string
}

export type NormalizedSeedSource = SeedSource

export const BLOCKED_ATS = new Set(["smartrecruiters", "buk", "pinpoint", "successfactors-legacy"])
export const ACTIVE_PUBLIC_ATS = new Set([
  "greenhouse",
  "lever",
  "ashby",
  "teamtailor",
  "workable",
  "breezy",
  "recruitee",
  "personio",
  "bamboohr",
  "sap-csb",
  "gupy",
  "zoho_recruit",
  "adp_csv",
])
export const SEED_VERIFIED_AT = "2026-12-04T21:05:00-03:00"

const VALID_ESTADOS = new Set<SourceEstado>([
  "activa",
  "pendiente",
  "pausada",
  "bloqueada",
  "retirada",
  "excluida",
  "revisar",
  "propuesta",
])

export const KNOWN_COMPANY_DOMAINS: Record<string, string> = {
  "greenhouse:chile": "checkr.com",
  "greenhouse:btgpactualchile": "btgpactual.cl",
  "greenhouse:cabify": "cabify.com",
  "greenhouse:pagerduty": "pagerduty.com",
  "greenhouse:binance": "binance.com",
  "greenhouse:clara": "clara.com",
  "lever:fintual": "fintual.cl",
  "lever:xepelin": "xepelin.com",
  "lever:applydigital": "applydigital.com",
  "lever:minesense": "minesense.com",
  "lever:coderio": "coderio.com",
  "lever:insiderone": "useinsider.com",
  "lever:despegar": "despegar.com",
  "lever:doola": "doola.com",
  "ashby:toku": "trytoku.com",
  "ashby:canals": "canals.ai",
  "ashby:frontcareers": "front.com",
  "ashby:vegatech": "vegatech.io",
  "ashby:copilot-money": "copilot.money",
  "ashby:capchase": "capchase.com",
  "teamtailor:tenpo": "tenpo.cl",
  "teamtailor:betterfly": "betterfly.com",
  "teamtailor:global66": "global66.com",
  "teamtailor:nubox": "nubox.com",
  "teamtailor:fracttal": "fracttal.com",
  "teamtailor:geovictoria": "geovictoria.com",
  "teamtailor:arkho": "arkho.tech",
  "teamtailor:apiuxtech": "apiux.cl",
  "teamtailor:tinet": "tinet.cl",
  "teamtailor:atlasrenewableenergy": "atlasrenewableenergy.com",
  "teamtailor:vincicompass": "vincicompass.com",
  "teamtailor:empleosknaufsouthamerica": "knauf.com",
  "teamtailor:grupoclave": "grupoclave.es",
  "teamtailor:jobsglexecutive": "glexecutive.com",
  "teamtailor:hrgrowin": "hrgrowin.cl",
  "teamtailor:puelchehc": "puelchehc.cl",
  "workable:rentokil-initial": "rentokil-initial.com",
  "workable:action1": "action1.com",
  "workable:jobicompany": "jobicompany.com",
  "workable:fibraconsulting": "fibraconsulting.cl",
  "workable:validate-talent": "validatetalent.cl",
  "smartrecruiters:SGS": "sgs.com",
  "smartrecruiters:Accor": "accor.com",
  "smartrecruiters:RedBull": "redbull.com",
  "smartrecruiters:AECOM2": "aecom.com",
  "smartrecruiters:BoschGroup": "bosch.com",
  "smartrecruiters:Statkraft1": "statkraft.com",
  "smartrecruiters:Experian": "experian.com",
  "smartrecruiters:Lesaffre": "lesaffre.com",
  "smartrecruiters:AngloAmericanDeBeersGroup": "angloamerican.com",
  "smartrecruiters:Genfar": "genfar.com",
  "smartrecruiters:NielsenIQ": "nielseniq.com",
  "smartrecruiters:jooycar": "jooycar.com",
}

function defaultBlockedReason(ats: string): string {
  if (ats === "smartrecruiters") {
    return "robots.txt Disallow: / en api.smartrecruiters.com"
  }
  if (ats === "buk") {
    return "Buk bloquea robots; invitar a /empresas/conectar"
  }
  return "Fuente bloqueada por robots o politica"
}

export function normalizeSeedEntry(entry: RawSeedCompanyEntry): NormalizedSeedSource {
  const ats = String(entry.ats ?? "").toLowerCase().trim()
  const slug = String(entry.slug ?? "").trim()
  const rawName = String(entry.name ?? entry.nombre ?? slug).trim()
  const safeSlug = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-")
  const id = entry.id?.trim() || `${ats}-${safeSlug}`

  const consultora = typeof entry.consultora === "boolean" ? entry.consultora : /\(consultora\)/i.test(rawName)
  const nombre = rawName.replace(/\s*\(consultora\)\s*$/i, "").trim()

  let estado: SourceEstado
  let motivoEstado = entry.motivoEstado

  if (BLOCKED_ATS.has(ats)) {
    // Nunca activar fuentes bloqueadas por robots.txt o politica.
    estado = "bloqueada"
    motivoEstado = motivoEstado ?? defaultBlockedReason(ats)
  } else if (entry.estado && VALID_ESTADOS.has(entry.estado)) {
    estado = entry.estado
  } else if (ACTIVE_PUBLIC_ATS.has(ats)) {
    estado = "activa"
  } else {
    estado = "pendiente"
  }

  const tipo: SourceTipo =
    entry.tipo ??
    (ats === "getonboard" || ats === "jobicy" || ats === "himalayas" || ats === "remoteok"
      ? "api-publica"
      : ats === "crawler" || ats === "sap-csb"
        ? "crawler"
        : "ats-publico")

  const dominioEmpresa =
    entry.dominioEmpresa?.trim().toLowerCase() ||
    KNOWN_COMPANY_DOMAINS[`${ats}:${slug}`] ||
    KNOWN_COMPANY_DOMAINS[`${ats}:${safeSlug}`] ||
    ""

  const totalReportado =
    typeof entry.total === "number"
      ? entry.total
      : typeof entry.totalReportado === "number"
        ? entry.totalReportado
        : 0

  const chileReportado =
    typeof entry.chile === "number"
      ? entry.chile
      : typeof entry.chileReportado === "number"
        ? entry.chileReportado
        : 0

  return {
    id,
    nombre,
    tipo,
    ats,
    endpoint: String(entry.endpoint ?? "").trim(),
    dominioEmpresa,
    consultora,
    estado,
    motivoEstado,
    totalReportado,
    chileReportado,
    nota: entry.nota ?? (consultora ? "consultora" : "empleador"),
    fullDescriptionAllowed: entry.fullDescriptionAllowed ?? false,
    terminosUrl: entry.terminosUrl,
  }
}

export function normalizeSeedCatalog(raw: unknown): NormalizedSeedSource[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { sources?: unknown[] }).sources)
      ? (raw as { sources: unknown[] }).sources
      : []

  return list
    .filter((item): item is RawSeedCompanyEntry => Boolean(item && typeof item === "object"))
    .map(normalizeSeedEntry)
}

interface OfferSourceConfigEntry {
  id?: string
  name?: string
  termsUrl?: string
  status?: string
  fullDescriptionAllowed?: boolean
}

function mapOfferStatus(status: string | undefined): SourceEstado {
  if (status === "activa" || status === "pendiente" || status === "excluida") return status
  return "pendiente"
}

export function getBuiltInPublicApiSources(offerSourcesRaw: unknown = fuentesOfertasJson): NormalizedSeedSource[] {
  const entries = Array.isArray(offerSourcesRaw) ? (offerSourcesRaw as OfferSourceConfigEntry[]) : []
  const getonboard = entries.find((item) => item.id === "getonboard")
  const list: NormalizedSeedSource[] = []

  if (getonboard) {
    list.push({
      id: "getonboard",
      nombre: getonboard.name?.trim() || "Get on Board",
      tipo: "api-publica",
      ats: "getonboard",
      endpoint:
        "https://www.getonbrd.com/api/v0/search/jobs?country_code=CL&per_page=100&expand=%5B%22company%22%2C%22modality%22%2C%22seniority%22%2C%22location_cities%22%2C%22location_regions%22%5D",
      dominioEmpresa: "getonbrd.com",
      consultora: false,
      estado: mapOfferStatus(getonboard.status),
      totalReportado: 0,
      chileReportado: 0,
      nota: "API publica v1.3 sec 7.1",
      fullDescriptionAllowed: Boolean(getonboard.fullDescriptionAllowed),
      terminosUrl: getonboard.termsUrl || "https://www.getonbrd.com/about/tos",
    })
  }

  list.push(
    {
      id: "himalayas",
      nombre: "Himalayas",
      tipo: "api-publica",
      ats: "himalayas",
      endpoint: "https://himalayas.app/jobs/api/search?country=CL",
      dominioEmpresa: "himalayas.app",
      consultora: false,
      estado: "activa",
      totalReportado: 3627,
      chileReportado: 0,
      nota: "Remoto abierto a Chile y LatAm (solo pestaña remoto; sin JobPosting ni sitemaps)",
      fullDescriptionAllowed: false,
      terminosUrl: "https://himalayas.app/terms",
      medidoEn: "2026-12-04",
    },
    {
      id: "remoteok",
      nombre: "Remote OK",
      tipo: "api-publica",
      ats: "remoteok",
      endpoint: "https://remoteok.com/api",
      dominioEmpresa: "remoteok.com",
      consultora: false,
      estado: "activa",
      totalReportado: 100,
      chileReportado: 0,
      nota: "Remoto Worldwide/LATAM/Chile (solo pestaña remoto; enlace dofollow sin logo)",
      fullDescriptionAllowed: false,
      terminosUrl: "https://remoteok.com/terms",
      medidoEn: "2026-12-04",
    },
    {
      id: "jobicy",
      nombre: "Jobicy",
      tipo: "api-publica",
      ats: "jobicy",
      endpoint: "https://jobicy.com/api/v2/remote-jobs?count=50&geo=latam",
      dominioEmpresa: "jobicy.com",
      consultora: false,
      estado: "activa",
      totalReportado: 100,
      chileReportado: 0,
      nota: "Remoto LatAm/Chile (solo pestaña remoto; sin JobPosting ni sitemaps)",
      fullDescriptionAllowed: false,
      terminosUrl: "https://jobicy.com/jobs-rss-feed#fair-use",
      medidoEn: "2026-12-04",
    },
  )

  return list
}

interface CandidateV7Entry {
  idea?: number
  empresa?: string
  ats?: string
  slug?: string
  endpoint?: string
  enlace_detectado?: string
  avisos_total?: number | null
  avisos_chile?: number | null
  estado?: string
  motivo?: string
  calidad?: string
  muestra_titulos?: string[]
  medido?: string
  sector?: string
  nota?: string
}

interface DecisionesFile {
  approved?: Array<Partial<NormalizedSeedSource> & { id: string }>
  rejected?: string[]
  permissionRequests?: Record<string, string>
}

const STAFFING_OR_AI_RE =
  /(?:anyone-ai|agency|apt-resources|avomind|abakus|mercor|outlier|dataannotation|human data|ai trainer|freelance project|staffing|recruiting|talent acquisition)/i

function mapCandidateAts(rawAts: string | undefined, empresa: string): string {
  const s = (rawAts ?? "").toLowerCase().trim()
  if (s.includes("sap-successfactors-csb")) return "sap-csb"
  if (s.includes("successfactors")) return "successfactors-legacy"
  if (s.includes("genoma")) return "genoma"
  if (s.includes("cornerstone")) return "cornerstone"
  if (s.includes("trabajando")) return "trabajando"
  if (s.includes("smartrecruiters")) return "smartrecruiters"
  if (s.includes("workday")) return "workday"
  if (s.includes("eightfold")) return "eightfold"
  if (s) return s
  const emp = empresa.toLowerCase()
  if (emp.includes("empleos públicos") || emp.includes("empleos publicos")) return "empleos-publicos"
  if (emp.includes("bolsa nacional de empleo") || emp.includes("bne")) return "bne-sence"
  if (emp.includes("omil")) return "omil"
  if (emp.includes("himalayas")) return "himalayas"
  if (emp.includes("remote ok")) return "remoteok"
  if (emp.includes("jobicy")) return "jobicy"
  if (emp.includes("we work remotely")) return "weworkremotely"
  if (emp.includes("working nomads")) return "workingnomads"
  if (emp.includes("remotive")) return "remotive"
  if (emp.includes("arbeitnow")) return "arbeitnow"
  return "crawler"
}

function gatedEnvSwitchForAts(ats: string): string | undefined {
  if (ats === "empleos-publicos") return "SOURCE_EMPLEOS_PUBLICOS"
  if (ats === "bne-sence") return "SOURCE_BNE"
  if (ats === "omil") return "SOURCE_OMIL"
  if (ats === "workday") return "SOURCE_WORKDAY"
  if (ats === "eightfold") return "SOURCE_EIGHTFOLD"
  return undefined
}

function isStaffingOrAiTrainingBoard(entry: CandidateV7Entry): boolean {
  const sample = (entry.muestra_titulos ?? []).join(" ")
  const text = `${entry.empresa ?? ""} ${entry.slug ?? ""} ${sample}`
  if (entry.calidad?.includes("revisar") && STAFFING_OR_AI_RE.test(text)) {
    return true
  }
  return false
}

function safeSlug(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function normalizeCandidatesV7(raw: unknown = fuentesCandidatasV7Json): NormalizedSeedSource[] {
  const list =
    raw && typeof raw === "object" && Array.isArray((raw as { fuentes?: unknown[] }).fuentes)
      ? ((raw as { fuentes: CandidateV7Entry[] }).fuentes)
      : []

  const results: NormalizedSeedSource[] = []
  for (const item of list) {
    const rawEstado = (item.estado ?? "").toLowerCase().trim()
    if (!item.empresa || rawEstado === "link-out" || rawEstado === "descartada" || rawEstado === "descartar" || rawEstado === "no medido") {
      continue
    }
    if (rawEstado.startsWith("activa (ya integrada)")) {
      continue
    }

    const ats = mapCandidateAts(item.ats, item.empresa)
    // Himalayas, Remote OK y Jobicy se cargan como APIs públicas integradas
    if (ats === "himalayas" || ats === "remoteok" || ats === "jobicy") {
      continue
    }

    const rawSlug = item.slug?.trim() || safeSlug(item.empresa)
    const id = `${ats}-${rawSlug}`
    let endpoint = (item.endpoint ?? item.enlace_detectado ?? "").trim()
    let prefixFilter: string | undefined
    const prefixMatch = /\(prefijo\s+([^)]+)\)/i.exec(endpoint)
    if (prefixMatch) {
      prefixFilter = prefixMatch[1].trim()
      endpoint = endpoint.replace(/\s*\(prefijo[^)]*\)/i, "").trim()
    }
    if (endpoint && !endpoint.startsWith("http")) {
      endpoint = `https://${endpoint}`
    }

    const envSwitch = gatedEnvSwitchForAts(ats)
    const switchOn = envSwitch ? process.env[envSwitch] === "on" : false
    let estado: SourceEstado = "pendiente"
    let motivoEstado = item.motivo

    if (rawEstado === "activable") {
      if (isStaffingOrAiTrainingBoard(item)) {
        estado = "revisar"
        motivoEstado = "Tablero remoto multipais con mayoría staffing/entrenamiento IA; revisar antes de activar"
      } else {
        estado = "activa"
      }
    } else if (rawEstado === "activable-tras-revisar-terminos") {
      estado = "pendiente"
      motivoEstado = motivoEstado || "términos por revisar"
    } else if (rawEstado === "requiere-permiso" || rawEstado === "bloqueada") {
      estado = envSwitch && switchOn ? "activa" : "bloqueada"
    }

    let dominioEmpresa = KNOWN_COMPANY_DOMAINS[`${ats}:${rawSlug}`] ?? ""
    if (!dominioEmpresa && ats === "sap-csb" && endpoint) {
      try {
        dominioEmpresa = new URL(endpoint).hostname.replace(/^www\./, "")
      } catch {
        dominioEmpresa = ""
      }
    }

    results.push({
      id,
      nombre: item.empresa.trim(),
      tipo: ats === "sap-csb" ? "crawler" : "ats-publico",
      ats,
      endpoint,
      dominioEmpresa,
      consultora: false,
      estado,
      motivoEstado,
      totalReportado: typeof item.avisos_total === "number" ? item.avisos_total : 0,
      chileReportado: typeof item.avisos_chile === "number" ? item.avisos_chile : 0,
      nota: item.nota,
      fullDescriptionAllowed: false,
      envSwitch,
      esperandoPermiso: rawEstado === "requiere-permiso" || Boolean(envSwitch),
      calidad: item.calidad,
      medidoEn: item.medido,
      sector: item.sector,
      prefixFilter,
    })
  }
  return results
}

function dedupKey(source: NormalizedSeedSource): string {
  const cleanEndpoint = source.endpoint.trim().toLowerCase().replace(/\/+$/, "")
  return `${source.ats.toLowerCase()}::${cleanEndpoint || source.id.toLowerCase()}`
}

const KNOWN_CHILE_URL_PATTERNS: Record<string, string[]> = {
  "sap-csb-lundinmining": ["-at", "copiapo", "tierra-amarilla", "candelaria", "ojos-del-salado", "santiago", "-cl"],
  "sap-csb-teck": ["-ta", "pica", "iquique", "andacollo", "santiago", "quebrada-blanca", "-cl"],
  "sap-csb-engie": ["-cl", "chile", "santiago", "antofagasta", "mejillones", "tocopilla", "calama"],
}

export function normalizeCandidatesV8(raw: unknown = fuentesCandidatasV8Json): NormalizedSeedSource[] {
  const list =
    raw && typeof raw === "object" && Array.isArray((raw as { fuentes?: unknown[] }).fuentes)
      ? ((raw as { fuentes: CandidateV7Entry[] }).fuentes)
      : []

  const results: NormalizedSeedSource[] = []
  for (const item of list) {
    const rawEstado = (item.estado ?? "").toLowerCase().trim()
    if (
      !item.empresa ||
      rawEstado === "link-out" ||
      rawEstado === "descartada" ||
      rawEstado === "descartar" ||
      rawEstado === "no medido"
    ) {
      continue
    }

    const ats = mapCandidateAts(item.ats, item.empresa)
    if (ats === "himalayas" || ats === "remoteok" || ats === "jobicy") continue

    const rawSlug = item.slug?.trim() || safeSlug(item.empresa)
    const id = `${ats}-${rawSlug}`
    let endpoint = (item.endpoint ?? item.enlace_detectado ?? "").trim()
    if (endpoint && !endpoint.startsWith("http")) endpoint = `https://${endpoint}`

    const envSwitch = gatedEnvSwitchForAts(ats)
    const switchOn = envSwitch ? process.env[envSwitch] === "on" : false
    let estado: SourceEstado = "pendiente"
    let motivoEstado = item.motivo

    if (rawEstado === "activable") {
      estado = "activa"
    } else if (rawEstado === "activable-tras-revisar-terminos") {
      estado = "pendiente"
      motivoEstado = motivoEstado || "términos por revisar"
    } else if (rawEstado === "revisar") {
      estado = "revisar"
    } else if (rawEstado === "requiere-permiso" || rawEstado === "bloqueada") {
      estado = envSwitch && switchOn ? "activa" : "bloqueada"
    }

    let dominioEmpresa = KNOWN_COMPANY_DOMAINS[`${ats}:${rawSlug}`] ?? ""
    if (!dominioEmpresa && endpoint) {
      try {
        dominioEmpresa = new URL(endpoint).hostname.replace(/^www\./, "")
      } catch {
        dominioEmpresa = ""
      }
    }

    results.push({
      id,
      nombre: item.empresa.trim(),
      tipo: ats === "sap-csb" ? "crawler" : "ats-publico",
      ats,
      endpoint,
      dominioEmpresa,
      consultora: false,
      estado,
      motivoEstado,
      totalReportado: typeof item.avisos_total === "number" ? item.avisos_total : 0,
      chileReportado: typeof item.avisos_chile === "number" ? item.avisos_chile : 0,
      nota: item.nota,
      fullDescriptionAllowed: false,
      envSwitch,
      esperandoPermiso: rawEstado === "requiere-permiso" || Boolean(envSwitch),
      medidoEn: item.medido,
      chileUrlPatterns: KNOWN_CHILE_URL_PATTERNS[id],
    })
  }
  return results
}

interface CandidateV8cEntry {
  slug?: string
  nombre?: string
  tipo?: string
  endpoint?: string
  enlace_salida?: string
  isConsultora?: boolean
  estado?: string
  riesgo?: string
  medido?: { avisos?: number; convocatorias_60_dias?: number }
}

export function normalizeCandidatesV8c(raw: unknown = fuentesCandidatasV8cJson): NormalizedSeedSource[] {
  const list =
    raw && typeof raw === "object" && Array.isArray((raw as { fuentes_nuevas?: unknown[] }).fuentes_nuevas)
      ? ((raw as { fuentes_nuevas: CandidateV8cEntry[] }).fuentes_nuevas)
      : []

  const results: NormalizedSeedSource[] = []
  for (const item of list) {
    if (!item.slug || !item.nombre || !item.endpoint) continue
    const rawTipo = (item.tipo ?? "").toLowerCase().trim()
    const ats =
      rawTipo === "zoho_recruit"
        ? "zoho_recruit"
        : rawTipo === "csv_datos_abiertos"
          ? "adp_csv"
          : rawTipo === "jsonld"
            ? "crawler"
            : rawTipo || "crawler"
    let dominioEmpresa = ""
    try {
      dominioEmpresa = new URL(item.endpoint).hostname.replace(/^www\./, "")
    } catch {
      dominioEmpresa = ""
    }
    const chileReportado =
      typeof item.medido?.avisos === "number"
        ? item.medido.avisos
        : typeof item.medido?.convocatorias_60_dias === "number"
          ? item.medido.convocatorias_60_dias
          : 0

    results.push({
      id: item.slug,
      nombre: item.nombre,
      tipo: ats === "crawler" || ats === "adp_csv" ? "crawler" : "ats-publico",
      ats,
      endpoint: item.endpoint,
      dominioEmpresa,
      consultora: Boolean(item.isConsultora),
      estado: "activa",
      motivoEstado: item.riesgo,
      totalReportado: chileReportado,
      chileReportado,
      nota: item.riesgo,
      fullDescriptionAllowed: false,
      terminosUrl: item.enlace_salida,
      medidoEn: "2026-12-08",
    })
  }
  return results
}

export function getDefaultSeedSources(options?: { includePublicApis?: boolean }): NormalizedSeedSource[] {
  const base = normalizeSeedCatalog(seedEmpresasJson)
  const candidatesV7 = normalizeCandidatesV7(fuentesCandidatasV7Json)
  const candidatesV8 = normalizeCandidatesV8(fuentesCandidatasV8Json)
  const candidatesV8c = normalizeCandidatesV8c(fuentesCandidatasV8cJson)
  const merged: NormalizedSeedSource[] = []
  const seenKeys = new Set<string>()
  const seenIds = new Set<string>()

  const pushUnique = (s: NormalizedSeedSource) => {
    const withPatterns =
      !s.chileUrlPatterns && KNOWN_CHILE_URL_PATTERNS[s.id]
        ? { ...s, chileUrlPatterns: KNOWN_CHILE_URL_PATTERNS[s.id] }
        : s
    const key = dedupKey(withPatterns)
    if (seenKeys.has(key) || seenIds.has(withPatterns.id)) return
    seenKeys.add(key)
    seenIds.add(withPatterns.id)
    merged.push(withPatterns)
  }

  for (const s of base) pushUnique(s)
  for (const s of candidatesV8c) pushUnique(s)
  for (const s of candidatesV8) pushUnique(s)
  for (const s of candidatesV7) pushUnique(s)

  if (options?.includePublicApis) {
    for (const s of getBuiltInPublicApiSources()) {
      pushUnique(s)
    }
  }

  // Aplicar decisiones persistidas en /panel/fuentes (aprobaciones, rechazos y fechas de solicitud de permiso)
  const decisions = (fuentesDecisionesJson ?? {}) as DecisionesFile
  const rejectedSet = new Set(decisions.rejected ?? [])
  const approvedMap = new Map((decisions.approved ?? []).map((a) => [a.id, a]))
  const permDates = decisions.permissionRequests ?? {}

  const finalList: NormalizedSeedSource[] = []
  for (const src of merged) {
    if (rejectedSet.has(src.id)) {
      finalList.push({ ...src, estado: "excluida", motivoEstado: "Rechazada en /panel/fuentes" })
      continue
    }
    const approvedOverride = approvedMap.get(src.id)
    const fechaPerm = permDates[src.id] ?? src.fechaSolicitudPermiso
    if (approvedOverride) {
      finalList.push({
        ...src,
        ...approvedOverride,
        estado: approvedOverride.estado ?? "activa",
        fechaSolicitudPermiso: fechaPerm,
      })
    } else {
      finalList.push(fechaPerm ? { ...src, fechaSolicitudPermiso: fechaPerm } : src)
    }
  }

  for (const extra of approvedMap.values()) {
    if (!seenIds.has(extra.id) && extra.endpoint && extra.ats) {
      finalList.push({
        id: extra.id,
        nombre: extra.nombre ?? extra.id,
        tipo: extra.tipo ?? "ats-publico",
        ats: extra.ats,
        endpoint: extra.endpoint,
        dominioEmpresa: extra.dominioEmpresa ?? "",
        consultora: Boolean(extra.consultora),
        estado: extra.estado ?? "activa",
        motivoEstado: extra.motivoEstado,
        fullDescriptionAllowed: false,
      })
    }
  }

  return finalList
}

import seedEmpresasJson from "@/data/config/fuentes-empresas.seed.json"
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

export const BLOCKED_ATS = new Set(["smartrecruiters", "buk"])
export const ACTIVE_PUBLIC_ATS = new Set(["greenhouse", "lever", "ashby", "teamtailor", "workable"])
export const SEED_VERIFIED_AT = "2026-12-03T22:27:00-03:00"

const VALID_ESTADOS = new Set<SourceEstado>([
  "activa",
  "pendiente",
  "pausada",
  "bloqueada",
  "retirada",
  "excluida",
  "revisar",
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
    entry.tipo ?? (ats === "getonboard" || ats === "jobicy" ? "api-publica" : ats === "crawler" ? "crawler" : "ats-publico")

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
  if (!getonboard) return []

  const estado = mapOfferStatus(getonboard.status)
  return [
    {
      id: "getonboard",
      nombre: getonboard.name?.trim() || "Get on Board",
      tipo: "api-publica",
      ats: "getonboard",
      endpoint:
        "https://www.getonbrd.com/api/v0/search/jobs?country_code=CL&per_page=100&expand=%5B%22company%22%2C%22modality%22%2C%22seniority%22%2C%22location_cities%22%2C%22location_regions%22%5D",
      dominioEmpresa: "getonbrd.com",
      consultora: false,
      estado,
      totalReportado: 0,
      chileReportado: 0,
      nota: "API publica v1.3 sec 7.1",
      fullDescriptionAllowed: Boolean(getonboard.fullDescriptionAllowed),
      terminosUrl: getonboard.termsUrl || "https://www.getonbrd.com/about/tos",
    },
  ]
}

export function getDefaultSeedSources(options?: { includePublicApis?: boolean }): NormalizedSeedSource[] {
  const base = normalizeSeedCatalog(seedEmpresasJson)
  if (!options?.includePublicApis) return base

  const byId = new Set(base.map((s) => s.id))
  const extras = getBuiltInPublicApiSources().filter((s) => !byId.has(s.id))
  return [...base, ...extras]
}

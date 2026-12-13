import type { CatalogContract, CatalogModality, CatalogOffer, CatalogSchedule, OfferSalary, ScamFlag } from "../../lib/jobs/catalog-model"

export type SourceTipo =
  | "ats-publico"
  | "crawler"
  | "api-publica"
  | "directa"
  | "autorizada"
  | "excluida"

export type SourceEstado =
  | "activa"
  | "pendiente"
  | "pausada"
  | "bloqueada"
  | "retirada"
  | "excluida"
  | "revisar"
  | "propuesta"

export type AtsProvider =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "teamtailor"
  | "workable"
  | "recruitee"
  | "personio"
  | "bamboohr"
  | "breezy"
  | "sap-csb"
  | "genoma"
  | "gupy"
  | "zoho_recruit"
  | "adp_csv"
  | "himalayas"
  | "remoteok"
  | "getonboard"
  | "jobicy"
  | "empleos-publicos"
  | "bne-sence"
  | "omil"
  | "workday"
  | "eightfold"
  | "pinpoint"
  | "successfactors-legacy"
  | "smartrecruiters"
  | "buk"
  | "crawler"

export interface SeedSource {
  id: string
  nombre: string
  tipo?: SourceTipo
  ats: AtsProvider | string
  endpoint: string
  dominioEmpresa: string
  consultora: boolean
  estado: SourceEstado
  motivoEstado?: string
  totalReportado?: number
  chileReportado?: number
  nota?: string
  fullDescriptionAllowed?: boolean
  requiereJs?: boolean
  terminosUrl?: string
  etag?: string | null
  lastModified?: string | null
  consecutiveFailures?: number
  consecutiveEmpty?: number
  pausedUntil?: string | null
  envSwitch?: string
  esperandoPermiso?: boolean
  fechaSolicitudPermiso?: string
  calidad?: string
  medidoEn?: string
  sector?: string
  prefixFilter?: string
  chileUrlPatterns?: string[]
  semillaOrigen?: string
  authHeaderName?: string
  authHeaderValue?: string
}

export interface AlsoPublishedRef {
  id: string
  name: string
  url: string
}

export interface NormalizedLocation {
  isChile: boolean
  isInternationalRemote: boolean
  regionSlug?: string
  comuna?: string
  comunaSlug?: string
  coverage?: string
  rejectedReason?: string
}

export interface IngestedJob {
  id: string
  sourceId: string
  sourceName: string
  sourceTipo: SourceTipo
  sourceTerms: string
  sourceAggregates: boolean
  nivel: "publico" | "autorizado" | "directo"
  externalId: string
  title: string
  company: string
  companySlug: string
  companyLogoUrl?: string
  companyWebsite?: string
  regionSlug?: string
  comuna?: string
  comunaSlug?: string
  coverage?: string
  modality: CatalogModality
  schedule: CatalogSchedule
  contract?: CatalogContract
  weeklyHours?: number
  salary?: OfferSalary
  minYears?: number
  seniority?: "inicial" | "intermedia" | "avanzada"
  cargoSlug?: string
  ciuoCode?: string
  skills: string[]
  requiredSkills?: string[]
  preferredSkills?: string[]
  excerpt: string
  descriptionForFilter: string
  contentHash: string
  applyUrl: string
  fullDescriptionAllowed: boolean
  isConsultora: boolean
  clientCompanyDeclared: boolean
  isInternationalRemote: boolean
  alsoPublishedOn: AlsoPublishedRef[]
  scamFlags: ScamFlag[]
  availability: "active" | "closed" | "unconfirmed"
  datePosted: string
  validThrough: string
  language?: string
  requiresEnglish?: boolean
  sourceListingUrl?: string
  firstSeenAt?: string
  lastVerifiedAt: string
}

export interface RawAdapterJob {
  externalId: string
  title: string
  company?: string
  clientCompanyDeclared?: boolean
  locationText?: string
  countryCode?: string
  isRemote?: boolean
  modalityHint?: CatalogModality
  scheduleHint?: CatalogSchedule
  contractHint?: CatalogContract
  weeklyHours?: number
  salary?: OfferSalary
  minYears?: number
  seniorityHint?: "inicial" | "intermedia" | "avanzada"
  rawDescription?: string
  applyUrl: string
  sourceListingUrl?: string
  datePosted?: string
  validThrough?: string
  firstSeenAt?: string
  language?: string
  requiresEnglish?: boolean
  companyLogoUrl?: string
  companyWebsite?: string
  skillsHint?: string[]
  isInternationalRemote?: boolean
}

export interface AdapterFetchResult {
  status: "ok" | "not_modified" | "blocked" | "error"
  jobs: RawAdapterJob[]
  requestsCount: number
  etag?: string | null
  lastModified?: string | null
  errorMessage?: string
  blockedReason?: string
  warning?: string
  transientSkip?: boolean
}

export interface SourceRunSummary {
  sourceId: string
  nombre: string
  ats: string
  status: "ok" | "not_modified" | "blocked" | "error" | "skipped"
  durationMs: number
  requestsCount: number
  fetchedCount: number
  chileValidCount: number
  afterScamFilterCount: number
  chileCount?: number
  remoteCount?: number
  newCount?: number
  expiredCount?: number
  pctWithComuna?: number
  pctWithSalary?: number
  duplicatesDropped?: number
  httpErrors?: number
  lastSuccessAt?: string
  dropAlert?: boolean
  dropPct?: number
  staleOver72h?: boolean
  warning?: string
  hiddenByAgeCount?: number
  errorMessage?: string
}

export interface LocationQualityMetrics {
  nonRemoteTotal: number
  nonRemoteWithRegion: number
  pctNonRemoteWithRegion: number
  nonRemoteWithRecognizableCity: number
  nonRemoteWithComuna: number
  pctNonRemoteWithComuna: number
  unresolvedTop20: Array<{ locationText: string; count: number }>
}

export interface IngestionRunResult {
  runAt: string
  dryRun: boolean
  sourcesProcessed: number
  sourcesOk: number
  sourcesFailed: number
  sourcesBlocked: number
  sourcesSkipped: number
  totalFetched: number
  totalChileValid: number
  totalAfterScamFilter: number
  totalAfterDedup: number
  hiddenByAgeTotal?: number
  totalDropPct?: number
  totalDropAlert?: boolean
  snapshotSizeBytes?: number
  snapshotGzipBytes?: number
  snapshotWritten?: boolean
  locationMetrics?: LocationQualityMetrics
  revalidated: boolean
  sourceResults: SourceRunSummary[]
}

export interface SnapshotOfferCard {
  id: string
  sourceId: string
  sourceName: string
  nivel: "publico" | "autorizado" | "directo"
  title: string
  company: string
  companySlug: string
  regionSlug?: string
  comuna?: string
  comunaSlug?: string
  coverage?: string
  modality: CatalogModality
  schedule: CatalogSchedule
  contract?: CatalogContract
  salary?: OfferSalary
  minYears?: number
  seniority?: "inicial" | "intermedia" | "avanzada"
  cargoSlug?: string
  ciuoCode?: string
  skills: string[]
  excerpt: string
  applyUrl: string
  fullDescriptionAllowed: boolean
  isConsultora: boolean
  clientCompanyDeclared: boolean
  isInternationalRemote: boolean
  alsoPublishedOn?: AlsoPublishedRef[]
  scamFlags?: ScamFlag[]
  availability: "active" | "closed" | "unconfirmed"
  datePosted: string
  validThrough: string
  language?: string
  requiresEnglish?: boolean
  sourceListingUrl?: string
  firstSeenAt?: string
  lastVerifiedAt?: string
}

export type CompanyLogoSource = "panel" | "ats-api" | "ats-career-page" | "official-site"

export interface SnapshotCompanyLogo {
  url96: string
  url192: string
  source: CompanyLogoSource
  updatedAt?: string
}

export interface SnapshotPayload {
  version: 1
  generatedAt: string
  totalOffers: number
  offers: SnapshotOfferCard[]
  sources: {
    id: string
    name: string
    tipo: SourceTipo
    chileActiveCount: number
    lastRunAt: string
  }[]
  companyLogos?: Record<string, SnapshotCompanyLogo>
  excludedLogoDomains?: string[]
  locationMetrics?: LocationQualityMetrics
}

export type CatalogOfferAdapter = CatalogOffer

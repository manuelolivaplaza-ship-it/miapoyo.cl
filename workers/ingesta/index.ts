import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { gzipSync } from "node:zlib"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import cargosJson from "../../data/official/cargos.json"
import { httpsUrl, type CatalogOffer } from "../../lib/jobs/catalog-model"
import { cargoForTitle, codeForTitle, detectSkills, slugifyCompany } from "../../lib/jobs/catalog-normalize"
import { getCatalogMaxAgeDays } from "../../lib/jobs/freshness"
import { applyScamFilterToOffer } from "../../lib/jobs/scam-filter"
import { buildAtsEndpoint, decryptAtsApiKey } from "../../lib/jobs/ats-connections"
import { BLOCKED_ATS, getDefaultSeedSources } from "../../lib/jobs/seed-sources"
import { fetchFromSourceAdapter } from "./adapters"
import { deduplicateJobsWithStats } from "./dedup"
import { encajeInputsFromJobs, runEncajeEnrichment } from "./encaje"
import { detectJobLanguage, detectSecondaryChileGeo, isProhibitedAggregator, normalizeChileLocation } from "./location"
import { buildExcerpt, computeContentHash, scrubPii, stripHtml } from "./pii"
import { getOrSetFirstSeenDate, pruneFirstSeenDates, saveSitemapCache } from "./sitemap-cache"
import { syncCompanyLogos, type CompanyLogoInput } from "./logos"
import type {
  IngestedJob,
  IngestionRunResult,
  LocationQualityMetrics,
  RawAdapterJob,
  SeedSource,
  SnapshotCompanyLogo,
  SnapshotOfferCard,
  SnapshotPayload,
  SourceEstado,
  SourceRunSummary,
  SourceTipo,
} from "./types"

const MAX_SNAPSHOT_GZIP_BYTES = 750 * 1024

interface CargoTaxonomyEntry {
  slug: string
  name: string
  synonyms: string[]
  ciuo: { code: string }
}

const cargoTax = (cargosJson as CargoTaxonomyEntry[]).map((c) => ({
  slug: c.slug,
  name: c.name,
  synonyms: c.synonyms,
  ciuoCode: c.ciuo.code,
}))

function addDaysIso(dateIso: string, days: number): string {
  const ms = Date.parse(`${dateIso}T12:00:00Z`)
  if (!Number.isFinite(ms)) return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10)
}

function inferSourceTipo(source: SeedSource): SourceTipo {
  if (source.tipo) return source.tipo
  const ats = source.ats.toLowerCase()
  if (ats === "getonboard" || ats === "jobicy") return "api-publica"
  if (ats === "crawler") return "crawler"
  return "ats-publico"
}

function makeJobId(sourceId: string, externalId: string): string {
  const safeSource = sourceId
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "fuente"
  const safeExt = externalId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100) || "item"
  return `${safeSource}:${safeExt}`
}

function loadSeedSources(): SeedSource[] {
  return getDefaultSeedSources({ includePublicApis: true })
}

async function loadOptoutDomains(supabase: SupabaseClient | null): Promise<{
  excludedAll: Set<string>
  excludedLogos: Set<string>
}> {
  const excludedAll = new Set<string>()
  const excludedLogos = new Set<string>()
  const removedPath = resolve(process.cwd(), "data/config/removed-urls.json")
  if (existsSync(removedPath)) {
    try {
      const parsed = JSON.parse(readFileSync(removedPath, "utf8")) as unknown
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const val = typeof item === "string" ? item : (item as { domain?: string })?.domain
          if (typeof val === "string" && val.trim() && !val.includes("://")) {
            const norm = val.trim().toLowerCase().replace(/^www\./, "")
            excludedAll.add(norm)
            excludedLogos.add(norm)
          }
        }
      }
    } catch {
      // Ignorar si removed-urls.json es invalido
    }
  }
  if (supabase) {
    try {
      let data: Array<{ domain?: string; scope?: string }> | null = null
      const resWithScope = await supabase
        .from("miapoyo_source_optouts")
        .select("domain, scope")
        .in("status", ["pending", "confirmed"])
        .limit(1000)

      if (resWithScope.error) {
        const resFallback = await supabase
          .from("miapoyo_source_optouts")
          .select("domain")
          .in("status", ["pending", "confirmed"])
          .limit(1000)
        data = (resFallback.data ?? []) as Array<{ domain?: string; scope?: string }>
      } else {
        data = (resWithScope.data ?? []) as Array<{ domain?: string; scope?: string }>
      }

      for (const row of data) {
        if (!row.domain) continue
        const norm = row.domain.trim().toLowerCase().replace(/^www\./, "")
        excludedLogos.add(norm)
        if (row.scope !== "logo") {
          excludedAll.add(norm)
        }
      }
    } catch {
      // Ignorar si falla lectura de optouts
    }
  }
  return { excludedAll, excludedLogos }
}

function isDomainExcluded(domainOrUrl: string, excludedDomains: Set<string>): boolean {
  if (!domainOrUrl || excludedDomains.size === 0) return false
  let host = domainOrUrl.trim().toLowerCase().replace(/^www\./, "")
  if (host.includes("://")) {
    try {
      host = new URL(host).hostname.toLowerCase().replace(/^www\./, "")
    } catch {
      return false
    }
  }
  for (const d of excludedDomains) {
    if (host === d || host.endsWith(`.${d}`)) return true
  }
  return false
}

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return null
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function mergeDbSources(seedSources: SeedSource[], supabase: SupabaseClient | null): Promise<SeedSource[]> {
  if (!supabase) return seedSources
  const { data, error } = await supabase.from("miapoyo_job_sources").select("*")
  if (error || !data) {
    console.warn(`[ingesta] No se pudo leer miapoyo_job_sources: ${error?.message ?? "sin datos"}`)
    return seedSources
  }

  const byId = new Map<string, SeedSource>()
  for (const s of seedSources) {
    byId.set(s.id, s)
  }
  for (const row of data as Array<Record<string, unknown>>) {
    const id = String(row.id ?? "")
    if (!id) continue
    const existing = byId.get(id)
    const ats = String(row.ats ?? existing?.ats ?? "crawler").toLowerCase().trim()
    const tipo = (row.tipo as SourceTipo | undefined) ?? existing?.tipo
    const rawEstado = (row.estado as SourceEstado | undefined) ?? existing?.estado ?? "pendiente"
    const isBlockedAts = BLOCKED_ATS.has(ats) && tipo !== "autorizada"
    const estado: SourceEstado = isBlockedAts ? "bloqueada" : rawEstado

    byId.set(id, {
      id,
      nombre: String(row.nombre ?? existing?.nombre ?? id),
      tipo,
      ats,
      endpoint: String(row.endpoint ?? existing?.endpoint ?? ""),
      dominioEmpresa: String(row.dominio_empresa ?? existing?.dominioEmpresa ?? ""),
      consultora: Boolean(row.consultora ?? existing?.consultora ?? false),
      estado,
      motivoEstado: (row.motivo_estado as string | undefined) ?? existing?.motivoEstado,
      fullDescriptionAllowed: Boolean(row.full_description_allowed ?? existing?.fullDescriptionAllowed ?? false),
      requiereJs: Boolean(row.requiere_js ?? existing?.requiereJs ?? false),
      terminosUrl: (row.terminos_url as string | undefined) ?? existing?.terminosUrl,
      etag: (row.etag as string | null | undefined) ?? existing?.etag,
      lastModified: (row.last_modified as string | null | undefined) ?? existing?.lastModified,
      consecutiveFailures: Number(row.consecutive_failures ?? 0),
      consecutiveEmpty: Number(row.consecutive_empty ?? 0),
      pausedUntil: (row.paused_until as string | null | undefined) ?? null,
    })
  }
  const rowsOut = [...byId.values()]

  // Incluir conexiones ATS autorizadas desde /empresas/conectar (incluido Buk con API key cifrada)
  const { data: atsConns } = await supabase
    .from("miapoyo_ats_connections")
    .select("id, company_name, company_slug, provider, portal_slug_or_token, encrypted_api_key, status")
    .eq("status", "active")
    .limit(100)

  for (const conn of (atsConns ?? []) as Array<{
    id: string
    company_name: string
    company_slug: string
    provider: string
    portal_slug_or_token: string
    encrypted_api_key?: string | null
  }>) {
    const built = buildAtsEndpoint(conn.provider as never, conn.portal_slug_or_token)
    if (!built) continue
    const decryptedKey = decryptAtsApiKey(conn.encrypted_api_key)
    if (conn.provider === "buk" && !decryptedKey) continue
    const connSourceId = `ats-${conn.provider}-${conn.company_slug}`.slice(0, 40)
    if (byId.has(connSourceId)) continue
    rowsOut.push({
      id: connSourceId,
      nombre: conn.company_name,
      tipo: "autorizada",
      ats: conn.provider,
      endpoint: built.endpoint,
      dominioEmpresa: `${conn.company_slug}.cl`,
      consultora: false,
      estado: "activa",
      fullDescriptionAllowed: true,
      ...(decryptedKey ? { authHeaderName: "auth_token", authHeaderValue: decryptedKey } : {}),
    })
  }

  return rowsOut
}

function santiagoDateIso(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

function normalizeAndFilterJob(
  raw: RawAdapterJob,
  source: SeedSource,
  now: Date,
  maxAgeDays = getCatalogMaxAgeDays(),
): { job?: IngestedJob; reason?: string } {
  if (!httpsUrl(raw.applyUrl)) {
    return { reason: "invalid_url" }
  }

  const isGetOnBoard = source.id === "getonboard"
  const rawCompany = raw.company !== undefined ? raw.company.trim() : source.nombre.trim()
  const company = (isGetOnBoard && /^get on board$/i.test(rawCompany) ? "" : rawCompany).slice(0, 160)
  if (!company && !isGetOnBoard) return { reason: "missing_company" }

  if (
    source.id !== "adp-serviciocivil" &&
    isProhibitedAggregator({
      company,
      applyUrl: raw.applyUrl,
      domain: source.dominioEmpresa,
    })
  ) {
    return { reason: "prohibited_aggregator" }
  }

  const atsLower = source.ats.toLowerCase()
  const isRemoteOnlyApi = atsLower === "jobicy" || atsLower === "himalayas" || atsLower === "remoteok"
  const isInternationalSource = isRemoteOnlyApi || Boolean(raw.isInternationalRemote)
  const loc = normalizeChileLocation({
    locationText: raw.locationText,
    countryCode: raw.countryCode,
    isRemote: raw.isRemote,
    isInternationalSource: isRemoteOnlyApi,
  })

  if (!loc.isChile) {
    return { reason: loc.rejectedReason ?? "not_chile" }
  }

  if (!loc.isInternationalRemote && !isRemoteOnlyApi && (!loc.regionSlug || !loc.comuna)) {
    const secondaryText = `${raw.title} ${(raw.rawDescription ?? "").replace(/<[^>]+>/g, " ").slice(0, 700)}`
    const secondaryGeo = detectSecondaryChileGeo(secondaryText)
    if (!loc.comuna && secondaryGeo.comuna) {
      loc.comuna = secondaryGeo.comuna
      loc.comunaSlug = secondaryGeo.comunaSlug
      loc.regionSlug = loc.regionSlug ?? secondaryGeo.regionSlug
    } else if (!loc.regionSlug && secondaryGeo.regionSlug) {
      loc.regionSlug = secondaryGeo.regionSlug
    }
  }

  const todayIso = santiagoDateIso(now)
  const id = makeJobId(source.id, raw.externalId)
  const firstSeenAt = raw.firstSeenAt ?? getOrSetFirstSeenDate(id, todayIso)
  const rawDatePosted = raw.datePosted && /^\d{4}-\d{2}-\d{2}$/.test(raw.datePosted) ? raw.datePosted : firstSeenAt
  const datePosted = rawDatePosted > todayIso ? todayIso : rawDatePosted

  const postedMs = Date.parse(`${datePosted}T12:00:00Z`)
  if (Number.isFinite(postedMs) && now.getTime() - postedMs > maxAgeDays * 86_400_000) {
    return { reason: "older_than_max_age" }
  }

  const validThrough =
    raw.validThrough && /^\d{4}-\d{2}-\d{2}$/.test(raw.validThrough)
      ? raw.validThrough
      : addDaysIso(datePosted, maxAgeDays)
  if (validThrough < todayIso) {
    return { reason: "expired_valid_through" }
  }

  const fullDescriptionAllowed = Boolean(source.fullDescriptionAllowed)
  const plainForMemory = scrubPii(stripHtml(raw.rawDescription ?? ""))
  const maxExcerptLen = isInternationalSource || loc.isInternationalRemote ? 180 : 280
  const excerpt = buildExcerpt(raw.rawDescription ?? raw.title, maxExcerptLen, { fullDescriptionAllowed })
  const skills = (raw.skillsHint && raw.skillsHint.length > 0 ? raw.skillsHint : detectSkills(plainForMemory)).slice(0, 24)

  const title = stripHtml(raw.title).replace(/\s+/g, " ").trim().slice(0, 180)
  if (!title) return { reason: "missing_title" }

  const cargo = cargoForTitle(title, cargoTax)
  const ciuoCode = cargo?.ciuoCode ?? codeForTitle(title)
  const modality = raw.modalityHint ?? (loc.isInternationalRemote || raw.isRemote ? "remoto" : "no_informada")
  const schedule = raw.scheduleHint ?? "completa"
  const sourceTipo = inferSourceTipo(source)
  const nivel: IngestedJob["nivel"] =
    sourceTipo === "directa" ? "directo" : sourceTipo === "autorizada" ? "autorizado" : "publico"

  const langDetected = raw.language
    ? {
        language: raw.language,
        requiresEnglish: Boolean(raw.requiresEnglish || raw.language === "en"),
      }
    : detectJobLanguage(title, plainForMemory)
  const companySlug = company ? slugifyCompany(company) || "empresa" : ""
  const clientCompanyDeclared = source.consultora ? Boolean(raw.clientCompanyDeclared) : Boolean(company)

  const catalogOfferForScam: CatalogOffer = {
    id,
    title,
    company,
    cargoSlug: cargo?.slug,
    ciuoCode,
    regionSlug: loc.regionSlug,
    comuna: loc.comuna,
    coverage: loc.coverage,
    modality,
    schedule,
    contract: raw.contractHint,
    salary: raw.salary,
    minYears: raw.minYears,
    seniority: raw.seniorityHint,
    skills,
    description: plainForMemory.slice(0, 5500) || excerpt,
    datePosted,
    validThrough,
    source: {
      id: source.id,
      name: source.nombre,
      terms: source.terminosUrl || `https://${source.dominioEmpresa || "miapoyo.cl"}`,
      aggregates: sourceTipo === "api-publica" || source.consultora,
    },
    url: raw.applyUrl,
    weeklyHours: raw.weeklyHours,
    fullDescriptionAllowed,
    isInternationalRemote: isInternationalSource || loc.isInternationalRemote,
    verifiedEmployer: nivel === "autorizado",
  }

  const filtered = applyScamFilterToOffer(catalogOfferForScam, { now })
  if (!filtered) {
    return { reason: "scam_filter_high_risk" }
  }

  const job: IngestedJob = {
    id,
    sourceId: source.id,
    sourceName: source.nombre,
    sourceTipo,
    sourceTerms: catalogOfferForScam.source.terms,
    sourceAggregates: catalogOfferForScam.source.aggregates,
    nivel,
    externalId: raw.externalId,
    title,
    company,
    companySlug,
    companyLogoUrl: raw.companyLogoUrl,
    companyWebsite: raw.companyWebsite,
    regionSlug: loc.regionSlug,
    comuna: loc.comuna,
    comunaSlug: loc.comunaSlug,
    coverage: loc.coverage,
    modality,
    schedule,
    contract: raw.contractHint,
    weeklyHours: raw.weeklyHours,
    salary: raw.salary,
    minYears: raw.minYears,
    seniority: raw.seniorityHint,
    cargoSlug: cargo?.slug,
    ciuoCode,
    skills,
    excerpt,
    descriptionForFilter: plainForMemory.slice(0, 1200),
    contentHash: computeContentHash(`${title}|${company}|${excerpt}|${raw.applyUrl}`),
    applyUrl: raw.applyUrl,
    fullDescriptionAllowed,
    isConsultora: source.consultora,
    clientCompanyDeclared,
    isInternationalRemote: Boolean(catalogOfferForScam.isInternationalRemote),
    alsoPublishedOn: [],
    scamFlags: filtered.scamFlags ?? [],
    availability: "active",
    datePosted,
    validThrough,
    language: langDetected.language,
    requiresEnglish: langDetected.requiresEnglish,
    sourceListingUrl: raw.sourceListingUrl,
    firstSeenAt,
    lastVerifiedAt: now.toISOString(),
  }

  return { job }
}

function toSnapshotCard(job: IngestedJob): SnapshotOfferCard {
  return {
    id: job.id,
    sourceId: job.sourceId,
    sourceName: job.sourceName,
    nivel: job.nivel,
    title: job.title,
    company: job.company,
    companySlug: job.companySlug,
    regionSlug: job.regionSlug,
    comuna: job.comuna,
    comunaSlug: job.comunaSlug,
    coverage: job.coverage,
    modality: job.modality,
    schedule: job.schedule,
    contract: job.contract,
    salary: job.salary,
    minYears: job.minYears,
    seniority: job.seniority,
    cargoSlug: job.cargoSlug,
    ciuoCode: job.ciuoCode,
    skills: job.skills.slice(0, 8),
    excerpt: job.excerpt,
    applyUrl: job.applyUrl,
    fullDescriptionAllowed: job.fullDescriptionAllowed,
    isConsultora: job.isConsultora,
    clientCompanyDeclared: job.clientCompanyDeclared,
    isInternationalRemote: job.isInternationalRemote,
    alsoPublishedOn: job.alsoPublishedOn.length > 0 ? job.alsoPublishedOn : undefined,
    scamFlags: job.scamFlags.length > 0 ? job.scamFlags : undefined,
    availability: job.availability,
    datePosted: job.datePosted,
    validThrough: job.validThrough,
    language: job.language,
    requiresEnglish: job.requiresEnglish || undefined,
    sourceListingUrl: job.sourceListingUrl,
    firstSeenAt: job.firstSeenAt,
    lastVerifiedAt: job.lastVerifiedAt,
  }
}

export function computeLocationQualityMetrics(
  jobs: IngestedJob[],
  rawLocationById: Map<string, string>,
): LocationQualityMetrics {
  const nonRemote = jobs.filter((j) => !j.isInternationalRemote && j.modality !== "remoto")
  const nonRemoteTotal = nonRemote.length
  const nonRemoteWithRegion = nonRemote.filter((j) => Boolean(j.regionSlug)).length

  let nonRemoteWithRecognizableCity = 0
  let nonRemoteWithComuna = 0
  const unresolvedCounts = new Map<string, number>()

  for (const job of nonRemote) {
    const rawLoc = (rawLocationById.get(job.id) ?? "").trim()
    const geoFromRaw = rawLoc ? detectSecondaryChileGeo(rawLoc) : {}
    const hasRecognizableCity = Boolean(job.comuna || geoFromRaw.comuna)
    if (hasRecognizableCity) {
      nonRemoteWithRecognizableCity++
      if (job.comuna) nonRemoteWithComuna++
    }
    if (!job.regionSlug || !job.comuna) {
      const label = rawLoc || "(sin ubicacion)"
      unresolvedCounts.set(label, (unresolvedCounts.get(label) ?? 0) + 1)
    }
  }

  const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 100)
  const unresolvedTop20 = [...unresolvedCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 20)
    .map(([locationText, count]) => ({ locationText, count }))

  return {
    nonRemoteTotal,
    nonRemoteWithRegion,
    pctNonRemoteWithRegion: pct(nonRemoteWithRegion, nonRemoteTotal),
    nonRemoteWithRecognizableCity,
    nonRemoteWithComuna,
    pctNonRemoteWithComuna: pct(nonRemoteWithComuna, nonRemoteWithRecognizableCity),
    unresolvedTop20,
  }
}

function normalizeSnapshotForSemanticCompare(payload: SnapshotPayload): unknown {
  return {
    version: payload.version,
    totalOffers: payload.totalOffers,
    offers: [...payload.offers]
      .map((o) => ({
        ...o,
        lastVerifiedAt: undefined,
      }))
      .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id)),
    sources: [...payload.sources]
      .map((s) => ({
        id: s.id,
        name: s.name,
        tipo: s.tipo,
        chileActiveCount: s.chileActiveCount,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    companyLogos: Object.fromEntries(
      Object.entries(payload.companyLogos ?? {})
        .map(([k, v]) => [k, { url96: v.url96, url192: v.url192, source: v.source }])
        .sort((a, b) => (a[0] as string).localeCompare(b[0] as string)),
    ),
    excludedLogoDomains: [...(payload.excludedLogoDomains ?? [])].sort(),
  }
}

export function hasSnapshotSemanticChanges(prevRaw: string | null, nextPayload: SnapshotPayload): boolean {
  if (!prevRaw || !prevRaw.trim()) return true
  try {
    const prevParsed = JSON.parse(prevRaw) as SnapshotPayload
    return (
      JSON.stringify(normalizeSnapshotForSemanticCompare(prevParsed)) !==
      JSON.stringify(normalizeSnapshotForSemanticCompare(nextPayload))
    )
  } catch {
    return true
  }
}

function buildCompactSnapshot(
  jobs: IngestedJob[],
  summaries: SourceRunSummary[],
  sources: SeedSource[],
  nowIso: string,
  locationMetrics?: LocationQualityMetrics,
  companyLogos?: Record<string, SnapshotCompanyLogo>,
  excludedLogoDomains?: string[],
): { payload: SnapshotPayload; json: string; gzipBytes: number } {
  const sourceById = new Map(sources.map((s) => [s.id, s]))
  const activeCountBySource = new Map<string, number>()
  for (const job of jobs) {
    activeCountBySource.set(job.sourceId, (activeCountBySource.get(job.sourceId) ?? 0) + 1)
  }

  const sourceList = summaries
    .filter((s) => s.status === "ok" || s.status === "not_modified")
    .map((s) => {
      const src = sourceById.get(s.sourceId)
      return {
        id: s.sourceId,
        name: s.nombre,
        tipo: src ? inferSourceTipo(src) : ("ats-publico" as SourceTipo),
        chileActiveCount: activeCountBySource.get(s.sourceId) ?? 0,
        lastRunAt: nowIso,
      }
    })
    .sort((a, b) => a.id.localeCompare(b.id))

  let chileCards = [...jobs]
    .filter((j) => !j.isInternationalRemote)
    .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id))
    .map(toSnapshotCard)

  let remoteCards = [...jobs]
    .filter((j) => j.isInternationalRemote)
    .sort((a, b) => b.datePosted.localeCompare(a.datePosted) || a.id.localeCompare(b.id))
    .map(toSnapshotCard)

  let cards = [...chileCards, ...remoteCards]
  let payload: SnapshotPayload & { locationMetrics?: LocationQualityMetrics } = {
    version: 1,
    generatedAt: nowIso,
    totalOffers: cards.length,
    offers: cards,
    sources: sourceList,
    ...(companyLogos && Object.keys(companyLogos).length > 0 ? { companyLogos } : {}),
    ...(excludedLogoDomains && excludedLogoDomains.length > 0 ? { excludedLogoDomains } : {}),
    ...(locationMetrics ? { locationMetrics } : {}),
  }
  let json = JSON.stringify(payload)
  let gzipBytes = gzipSync(Buffer.from(json, "utf8")).length

  // Conservar todos los avisos en Chile primero; recortar remotos mas antiguos si supera 450 KB gzip
  while (gzipBytes > MAX_SNAPSHOT_GZIP_BYTES && remoteCards.length > 0) {
    remoteCards = remoteCards.slice(0, Math.floor(remoteCards.length * 0.85))
    cards = [...chileCards, ...remoteCards]
    payload = { ...payload, totalOffers: cards.length, offers: cards }
    json = JSON.stringify(payload)
    gzipBytes = gzipSync(Buffer.from(json, "utf8")).length
  }
  while (gzipBytes > MAX_SNAPSHOT_GZIP_BYTES && chileCards.length > 50) {
    chileCards = chileCards.slice(0, Math.floor(chileCards.length * 0.9))
    cards = [...chileCards]
    payload = { ...payload, totalOffers: cards.length, offers: cards }
    json = JSON.stringify(payload)
    gzipBytes = gzipSync(Buffer.from(json, "utf8")).length
  }

  return { payload, json, gzipBytes }
}

async function persistToSupabase(
  supabase: SupabaseClient,
  sources: SeedSource[],
  summaries: SourceRunSummary[],
  jobs: IngestedJob[],
  now: Date,
  companyLogos: Record<string, SnapshotCompanyLogo> = {},
): Promise<void> {
  const nowIso = now.toISOString()

  // 1. Upsert fuentes
  const sourceRows = sources.map((s) => {
    const summary = summaries.find((r) => r.sourceId === s.id)
    const isBlocked = summary?.status === "blocked"
    const isError = summary?.status === "error"
    const isOk = summary?.status === "ok" || summary?.status === "not_modified"
    const nextFailures = isError ? (s.consecutiveFailures ?? 0) + 1 : isOk ? 0 : (s.consecutiveFailures ?? 0)
    const nextEmpty = isOk && (summary?.chileValidCount ?? 0) === 0 ? (s.consecutiveEmpty ?? 0) + 1 : 0
    const autoPaused = nextFailures >= 3

    return {
      id: s.id,
      nombre: s.nombre,
      tipo: inferSourceTipo(s),
      ats: s.ats,
      endpoint: s.endpoint,
      dominio_empresa: s.dominioEmpresa,
      consultora: s.consultora,
      requiere_js: Boolean(s.requiereJs),
      estado: isBlocked ? "bloqueada" : autoPaused ? "pausada" : s.estado,
      motivo_estado: isBlocked
        ? summary?.errorMessage ?? "Bloqueada durante ingesta"
        : autoPaused
          ? "Pausada automaticamente tras 3 corridas fallidas"
          : s.motivoEstado ?? null,
      full_description_allowed: Boolean(s.fullDescriptionAllowed),
      ultima_corrida: summary && summary.status !== "skipped" ? nowIso : undefined,
      ultimo_resultado: summary?.status ?? undefined,
      avisos_vigentes_chile: summary?.afterScamFilterCount ?? undefined,
      consecutive_failures: nextFailures,
      consecutive_empty: nextEmpty,
      etag: s.etag ?? null,
      last_modified: s.lastModified ?? null,
      updated_at: nowIso,
    }
  })

  if (sourceRows.length > 0) {
    const { error } = await supabase.from("miapoyo_job_sources").upsert(sourceRows, { onConflict: "id" })
    if (error) console.error(`[ingesta:supabase] Error upsert sources: ${error.message}`)
  }

  // 2. Upsert ofertas vigentes
  if (jobs.length > 0) {
    const jobRows = jobs.map((j) => ({
      id: j.id,
      source_id: j.sourceId,
      nivel: j.nivel,
      external_id: j.externalId,
      title: j.title,
      company: j.company,
      company_slug: j.companySlug,
      company_logo_url: companyLogos[j.companySlug]?.url96 ?? null,
      region_slug: j.regionSlug ?? null,
      comuna: j.comuna ?? null,
      comuna_slug: j.comunaSlug ?? null,
      modality: j.modality,
      schedule: j.schedule,
      contract: j.contract ?? null,
      weekly_hours: j.weeklyHours ?? null,
      salary_min: j.salary?.min ?? null,
      salary_max: j.salary?.max ?? null,
      salary_currency: j.salary?.currency ?? null,
      salary_period: j.salary?.period ?? null,
      salary_basis: j.salary?.basis ?? null,
      cargo_slug: j.cargoSlug ?? null,
      ciuo_code: j.ciuoCode ?? null,
      skills: j.skills,
      excerpt: j.excerpt,
      content_hash: j.contentHash,
      apply_url: j.applyUrl,
      full_description_allowed: j.fullDescriptionAllowed,
      is_consultora: j.isConsultora,
      client_company_declared: j.clientCompanyDeclared,
      is_international_remote: j.isInternationalRemote,
      also_published_on: j.alsoPublishedOn,
      scam_flags: j.scamFlags,
      availability: j.availability,
      date_posted: j.datePosted,
      valid_through: j.validThrough,
      missed_runs: 0,
      last_seen_at: nowIso,
    }))

    for (let i = 0; i < jobRows.length; i += 200) {
      const batch = jobRows.slice(i, i + 200)
      const { error } = await supabase.from("miapoyo_jobs").upsert(batch, { onConflict: "id" })
      if (error) console.error(`[ingesta:supabase] Error upsert jobs batch ${i}: ${error.message}`)
    }
  }

  // 3. Cierre tras 2 corridas ausentes + unconfirmed tras 48h de fallas
  const seenIdsBySource = new Map<string, Set<string>>()
  for (const j of jobs) {
    const set = seenIdsBySource.get(j.sourceId) ?? new Set<string>()
    set.add(j.id)
    seenIdsBySource.set(j.sourceId, set)
  }

  for (const summary of summaries) {
    if (summary.status === "ok") {
      const seen = seenIdsBySource.get(summary.sourceId) ?? new Set<string>()
      const { data: existingRows } = await supabase
        .from("miapoyo_jobs")
        .select("id, missed_runs")
        .eq("source_id", summary.sourceId)
        .eq("availability", "active")

      for (const row of (existingRows ?? []) as Array<{ id: string; missed_runs: number }>) {
        if (seen.has(row.id)) continue
        await supabase
          .from("miapoyo_jobs")
          .update({ availability: "closed", missed_runs: (row.missed_runs ?? 0) + 1, closed_at: nowIso })
          .eq("id", row.id)
      }
    } else if (summary.status === "error") {
      const cutoff48h = new Date(now.getTime() - 48 * 3600 * 1000).toISOString()
      await supabase
        .from("miapoyo_jobs")
        .update({ availability: "unconfirmed" })
        .eq("source_id", summary.sourceId)
        .eq("availability", "active")
        .lt("last_seen_at", cutoff48h)
    }
  }

  // 4. Registrar corridas en miapoyo_job_runs
  const runRows = summaries
    .filter((s) => s.status !== "skipped")
    .map((s) => ({
      source_id: s.sourceId,
      started_at: nowIso,
      finished_at: new Date().toISOString(),
      duration_ms: s.durationMs,
      requests_count: s.requestsCount,
      offers_new: s.afterScamFilterCount,
      offers_updated: 0,
      offers_closed: 0,
      chile_active_count: s.afterScamFilterCount,
      status: s.status,
      error_message: s.errorMessage ?? null,
    }))

  if (runRows.length > 0) {
    const { error } = await supabase.from("miapoyo_job_runs").insert(runRows)
    if (error) console.error(`[ingesta:supabase] Error insert job_runs: ${error.message}`)
  }
}

async function triggerRevalidation(): Promise<boolean> {
  const secret = process.env.REVALIDATE_SECRET
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  if (!secret || !siteUrl) return false

  try {
    const endpoint = `${siteUrl.replace(/\/+$/, "")}/api/empleos/revalidar`
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ tag: "jobs-catalog" }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) {
      console.warn(`[ingesta] Revalidación respondió HTTP ${res.status}`)
      return false
    }
    return true
  } catch (err) {
    console.warn(`[ingesta] Error al revalidar: ${err instanceof Error ? err.message : String(err)}`)
    return false
  }
}

export async function runIngestion(opts: { dryRun?: boolean } = {}): Promise<IngestionRunResult> {
  if (process.env.MIAPOYO_INGESTA === "off") {
    console.log("[ingesta] Kill switch MIAPOYO_INGESTA=off activo. Saliendo con código 0.")
    return {
      runAt: new Date().toISOString(),
      dryRun: Boolean(opts.dryRun),
      sourcesProcessed: 0,
      sourcesOk: 0,
      sourcesFailed: 0,
      sourcesBlocked: 0,
      sourcesSkipped: 0,
      totalFetched: 0,
      totalChileValid: 0,
      totalAfterScamFilter: 0,
      totalAfterDedup: 0,
      revalidated: false,
      sourceResults: [],
    }
  }

  const dryRun = Boolean(opts.dryRun)
  const now = new Date()
  const nowIso = now.toISOString()
  const supabase = dryRun ? null : getSupabaseAdmin()

  const seedSources = loadSeedSources()
  const [allSources, optoutResult] = await Promise.all([
    mergeDbSources(seedSources, supabase),
    loadOptoutDomains(supabase),
  ])
  const optoutDomains = optoutResult.excludedAll
  const optoutLogoDomains = optoutResult.excludedLogos

  const activeQueue: SeedSource[] = []
  const summaries: SourceRunSummary[] = []

  for (const source of allSources) {
    if (isDomainExcluded(source.dominioEmpresa || source.endpoint, optoutDomains)) {
      summaries.push({
        sourceId: source.id,
        nombre: source.nombre,
        ats: source.ats,
        status: "skipped",
        durationMs: 0,
        requestsCount: 0,
        fetchedCount: 0,
        chileValidCount: 0,
        afterScamFilterCount: 0,
        errorMessage: "Empresa retirada por opt-out",
      })
      continue
    }

    const pausedFuture =
      source.pausedUntil && Number.isFinite(Date.parse(source.pausedUntil)) && Date.parse(source.pausedUntil) > now.getTime()

    if (source.estado !== "activa" || pausedFuture || !source.endpoint) {
      summaries.push({
        sourceId: source.id,
        nombre: source.nombre,
        ats: source.ats,
        status: "skipped",
        durationMs: 0,
        requestsCount: 0,
        fetchedCount: 0,
        chileValidCount: 0,
        afterScamFilterCount: 0,
        errorMessage: source.motivoEstado ?? `estado=${source.estado}`,
      })
      continue
    }
    activeQueue.push(source)
  }

  const maxConcurrency = Math.max(1, Math.min(8, Number(process.env.INGESTA_MAX_HOSTS ?? 4)))
  const collectedJobs: IngestedJob[] = []
  const rawLocationById = new Map<string, string>()
  let cursor = 0

  async function workerLoop(): Promise<void> {
    while (cursor < activeQueue.length) {
      const idx = cursor++
      const source = activeQueue[idx]
      const started = Date.now()
      const res = await fetchFromSourceAdapter(source)
      const durationMs = Date.now() - started

      if (res.etag) source.etag = res.etag
      if (res.lastModified) source.lastModified = res.lastModified

      if (res.status !== "ok") {
        summaries.push({
          sourceId: source.id,
          nombre: source.nombre,
          ats: source.ats,
          status: res.status,
          durationMs,
          requestsCount: res.requestsCount,
          fetchedCount: 0,
          chileValidCount: 0,
          afterScamFilterCount: 0,
          warning: res.warning,
          errorMessage: res.blockedReason ?? res.errorMessage ?? res.warning,
        })
        continue
      }

      let chileValidCount = 0
      let afterScamFilterCount = 0
      let hiddenByAgeCount = 0
      const maxAgeDays = getCatalogMaxAgeDays()

      for (const rawJob of res.jobs) {
        const result = normalizeAndFilterJob(rawJob, source, now, maxAgeDays)
        if (result.job) {
          chileValidCount++
          afterScamFilterCount++
          rawLocationById.set(result.job.id, rawJob.locationText ?? "")
          collectedJobs.push(result.job)
        } else if (result.reason === "scam_filter_high_risk") {
          chileValidCount++
        } else if (result.reason === "older_than_max_age") {
          hiddenByAgeCount++
        }
      }

      summaries.push({
        sourceId: source.id,
        nombre: source.nombre,
        ats: source.ats,
        status: "ok",
        durationMs,
        requestsCount: res.requestsCount,
        fetchedCount: res.jobs.length,
        chileValidCount,
        afterScamFilterCount,
        hiddenByAgeCount,
        warning: res.warning,
      })
    }
  }

  await Promise.all(Array.from({ length: Math.min(maxConcurrency, Math.max(1, activeQueue.length)) }, () => workerLoop()))

  const { jobs: deduped, duplicatesDroppedBySource, totalDuplicatesMerged } = deduplicateJobsWithStats(
    collectedJobs.filter((j) => !isDomainExcluded(j.applyUrl, optoutDomains)),
  )
  const locationMetrics = computeLocationQualityMetrics(deduped, rawLocationById)

  // Calcular metricas por fuente (§8.2) comparando con snapshot/reporte previo
  const snapshotPath = resolve(process.cwd(), "data/generated/jobs-snapshot.json")
  const prevRaw = existsSync(snapshotPath) ? readFileSync(snapshotPath, "utf8") : null
  const prevReportPath = resolve(process.cwd(), "data/generated/ingesta-report-latest.json")
  const prevReportSources: Record<string, SourceRunSummary> = {}
  const prevOfferIds = new Set<string>()
  const prevOfferSourceById = new Map<string, string>()
  let prevTotalPublished = 0

  if (prevRaw) {
    try {
      const prevSnap = JSON.parse(prevRaw) as SnapshotPayload
      for (const o of prevSnap.offers ?? []) {
        prevOfferIds.add(o.id)
        prevOfferSourceById.set(o.id, o.sourceId)
      }
    } catch {
      // Ignorar snapshot previo invalido
    }
  }
  if (existsSync(prevReportPath)) {
    try {
      const prevRep = JSON.parse(readFileSync(prevReportPath, "utf8")) as IngestionRunResult
      for (const s of prevRep.sourceResults ?? []) {
        prevReportSources[s.sourceId] = s
      }
      prevTotalPublished = prevRep.totalAfterDedup ?? 0
    } catch {
      // Ignorar reporte previo invalido
    }
  }

  const jobsBySource = new Map<string, IngestedJob[]>()
  for (const job of deduped) {
    const arr = jobsBySource.get(job.sourceId) ?? []
    arr.push(job)
    jobsBySource.set(job.sourceId, arr)
  }

  for (const s of summaries) {
    const srcJobs = jobsBySource.get(s.sourceId) ?? []
    const chileCount = srcJobs.filter((j) => !j.isInternationalRemote).length
    const remoteCount = srcJobs.filter((j) => j.isInternationalRemote).length
    const withComuna = srcJobs.filter((j) => Boolean(j.comuna)).length
    const withSalary = srcJobs.filter((j) => Boolean(j.salary && (j.salary.min || j.salary.max))).length
    const newCount = prevOfferIds.size > 0 ? srcJobs.filter((j) => !prevOfferIds.has(j.id)).length : srcJobs.length
    const activeIds = new Set(srcJobs.map((j) => j.id))
    let expiredCount = 0
    for (const [oldId, oldSrc] of prevOfferSourceById.entries()) {
      if (oldSrc === s.sourceId && !activeIds.has(oldId)) expiredCount++
    }
    const prevSummary = prevReportSources[s.sourceId]
    const lastSuccessAt =
      s.status === "ok" || s.status === "not_modified" ? nowIso : prevSummary?.lastSuccessAt
    const prevTotal = prevSummary?.afterScamFilterCount ?? 0
    const curTotal = s.afterScamFilterCount
    const dropPct = prevTotal >= 4 && curTotal < prevTotal ? Math.round(((prevTotal - curTotal) / prevTotal) * 100) : 0
    const dropAlert = dropPct > 50
    const lastSuccessMs = lastSuccessAt ? Date.parse(lastSuccessAt) : NaN
    const staleOver72h = Number.isFinite(lastSuccessMs) ? now.getTime() - lastSuccessMs > 72 * 3600_000 : false

    s.chileCount = chileCount
    s.remoteCount = remoteCount
    s.newCount = newCount
    s.expiredCount = expiredCount
    s.pctWithComuna = srcJobs.length > 0 ? Math.round((withComuna / srcJobs.length) * 1000) / 10 : 0
    s.pctWithSalary = srcJobs.length > 0 ? Math.round((withSalary / srcJobs.length) * 1000) / 10 : 0
    s.duplicatesDropped = duplicatesDroppedBySource[s.sourceId] ?? 0
    s.httpErrors = s.status === "error" || s.status === "blocked" ? 1 : 0
    s.lastSuccessAt = lastSuccessAt
    s.dropPct = dropPct
    s.dropAlert = dropAlert
    s.staleOver72h = staleOver72h
  }

  let snapshotSizeBytes: number | undefined
  let snapshotGzipBytes: number | undefined
  let snapshotChanged = false
  let revalidated = false

  if (!dryRun) {
    let companyLogos: Record<string, SnapshotCompanyLogo> = {}
    let excludedLogoDomains: string[] = [...optoutLogoDomains]
    if (process.env.INGESTA_SKIP_LOGOS !== "1") {
      try {
        const sourceById = new Map(allSources.map((s) => [s.id, s]))
        const logoInputs: CompanyLogoInput[] = deduped
          .filter((j) => Boolean(j.companySlug && j.companySlug !== "get-on-board"))
          .map((j) => {
            const src = sourceById.get(j.sourceId)
            return {
              companySlug: j.companySlug,
              companyName: j.company,
              sourceId: j.sourceId,
              ats: src?.ats ?? j.sourceId.split("-")[0] ?? "crawler",
              sourceEndpoint: src?.endpoint,
              sourceDomain: src?.dominioEmpresa,
              applyUrl: j.applyUrl,
              apiLogoUrl: j.companyLogoUrl,
              companyWebsite: j.companyWebsite,
              isConsultora: j.isConsultora,
            }
          })
        const logoResult = await syncCompanyLogos(logoInputs, {
          supabase,
          excludedDomains: optoutLogoDomains,
          localPublic: !supabase,
        })
        companyLogos = logoResult.companyLogos
        excludedLogoDomains = logoResult.excludedLogoDomains
      } catch (err) {
        console.warn(`[ingesta:logos] Error sincronizando logos: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    const { payload, json, gzipBytes } = buildCompactSnapshot(
      deduped,
      summaries,
      allSources,
      nowIso,
      locationMetrics,
      companyLogos,
      excludedLogoDomains,
    )
    snapshotChanged = hasSnapshotSemanticChanges(prevRaw, payload)
    if (snapshotChanged) {
      const dir = dirname(snapshotPath)
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
      writeFileSync(snapshotPath, json, "utf8")
    }
    snapshotSizeBytes = Buffer.byteLength(json, "utf8")
    snapshotGzipBytes = gzipBytes

    pruneFirstSeenDates(new Set(deduped.map((j) => j.id)), addDaysIso(santiagoDateIso(now), -getCatalogMaxAgeDays()))
    saveSitemapCache()

    if (supabase) {
      await persistToSupabase(supabase, allSources, summaries, deduped, now, companyLogos)
    }

    // Puntaje de encaje: campos estructurados de las ofertas nuevas o cambiadas (no altera la ingesta).
    try {
      const encaje = encajeInputsFromJobs(deduped)
      await runEncajeEnrichment(encaje.inputs, supabase, { now, textById: encaje.textById })
    } catch (error) {
      console.error(`[encaje] No se pudo enriquecer el catálogo: ${(error as Error).message}`)
    }

    revalidated = snapshotChanged ? await triggerRevalidation() : false
  }

  const chileTotal = deduped.filter((j) => !j.isInternationalRemote).length
  const remoteTotal = deduped.filter((j) => j.isInternationalRemote).length
  const hiddenByAgeTotal = summaries.reduce((acc, s) => acc + (s.hiddenByAgeCount ?? 0), 0)
  const totalDropPct =
    prevTotalPublished >= 10 && deduped.length < prevTotalPublished
      ? Math.round(((prevTotalPublished - deduped.length) / prevTotalPublished) * 100)
      : 0
  const totalDropAlert = totalDropPct > 20
  if (totalDropAlert) {
    console.warn(`[ingesta][alerta] Total de avisos publicados cayó ${totalDropPct}% (${prevTotalPublished} -> ${deduped.length})`)
  }

  const result: IngestionRunResult = {
    runAt: nowIso,
    dryRun,
    sourcesProcessed: activeQueue.length,
    sourcesOk: summaries.filter((s) => s.status === "ok" || s.status === "not_modified").length,
    sourcesFailed: summaries.filter((s) => s.status === "error").length,
    sourcesBlocked: summaries.filter((s) => s.status === "blocked").length,
    sourcesSkipped: summaries.filter((s) => s.status === "skipped").length,
    totalFetched: summaries.reduce((acc, s) => acc + s.fetchedCount, 0),
    totalChileValid: summaries.reduce((acc, s) => acc + s.chileValidCount, 0),
    totalAfterScamFilter: summaries.reduce((acc, s) => acc + s.afterScamFilterCount, 0),
    totalAfterDedup: deduped.length,
    hiddenByAgeTotal,
    totalDropPct,
    totalDropAlert,
    snapshotSizeBytes,
    snapshotGzipBytes,
    revalidated,
    sourceResults: summaries,
  }

  if (!dryRun) {
    const repDir = dirname(prevReportPath)
    if (!existsSync(repDir)) mkdirSync(repDir, { recursive: true })
    writeFileSync(
      prevReportPath,
      JSON.stringify(
        {
          ...result,
          chileTotal,
          remoteTotal,
          totalDuplicatesMerged,
          locationMetrics,
        },
        null,
        2,
      ) + "\n",
      "utf8",
    )
  }

  console.log(
    JSON.stringify(
      {
        runAt: result.runAt,
        dryRun: result.dryRun,
        sourcesProcessed: result.sourcesProcessed,
        sourcesOk: result.sourcesOk,
        sourcesFailed: result.sourcesFailed,
        sourcesBlocked: result.sourcesBlocked,
        sourcesSkipped: result.sourcesSkipped,
        totalFetched: result.totalFetched,
        totalChileValid: result.totalChileValid,
        totalAfterScamFilter: result.totalAfterScamFilter,
        totalAfterDedup: result.totalAfterDedup,
        chileTotal,
        remoteTotal,
        totalDuplicatesMerged,
        snapshotChanged,
        snapshotSizeBytes: result.snapshotSizeBytes,
        snapshotGzipBytes: result.snapshotGzipBytes,
        revalidated: result.revalidated,
        locationMetrics,
      },
      null,
      2,
    ),
  )

  return result
}

const isCliEntry = process.argv[1]?.replace(/\\/g, "/").endsWith("workers/ingesta/index.ts")
if (isCliEntry) {
  const dryRun = process.argv.includes("--dry-run")
  runIngestion({ dryRun })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[ingesta] Error fatal:", err)
      process.exit(1)
    })
}

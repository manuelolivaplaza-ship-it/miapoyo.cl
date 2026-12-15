"use client"

import {
  ArrowRightIcon,
  BellPlusIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  GlobeIcon,
  KeyboardIcon,
  LayoutListIcon,
  MapIcon,
  RotateCcwIcon,
  ScaleIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { HiringCompaniesDirectory } from "@/components/jobs/hiring-companies-directory"
import { JobCardV5, formatRelativeTimeEs } from "@/components/jobs/job-card-v5"
import { JobFilters, type FilterCounts, type JobFilterState } from "@/components/jobs/job-filters"
import { JobSearchBar } from "@/components/jobs/job-search-bar"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { track } from "@/lib/analytics"
import type { FitEntry } from "@/lib/encaje/types"
import type { HiringCompanyEntry } from "@/lib/jobs/hiring-directory"
import type {
  CatalogContract,
  CatalogModality,
  CatalogOffer,
  CatalogSchedule,
  JobStatus,
  ScamFlag,
  SearchProfile,
} from "@/lib/jobs/catalog-model"
const EMPTY_SEARCH_PROFILE: SearchProfile = {
  roles: [],
  region: "",
  comuna: "",
  locationMode: "ambas",
  schedule: "",
  minSalary: null,
  years: null,
  skills: [],
  alerts: true,
}
import { upsertLocalKanbanItem } from "@/lib/jobs/personal-store"
import {
  analyzeSearchQuery,
  createJobSearchIndex,
  getAutocompleteSuggestions,
  isConsultoraOffer,
  normalizeSearchText,
  offerMatchesAnalyzedQuery,
  type SourceKind,
} from "@/lib/jobs/search-engine"
import { scoreJob } from "@/lib/jobs/search-ranking"
import type { Modality } from "@/lib/jobs/types"
import { usePlatformStore } from "@/lib/platform/client-store"
import { cn } from "@/lib/utils"

const JobDetailSheet = dynamic(() => import("@/components/jobs/job-detail-sheet").then((m) => m.JobDetailSheet), {
  ssr: false,
})

const JobMap = dynamic(() => import("@/components/jobs/job-map").then((m) => m.JobMap), {
  ssr: false,
  loading: () => (
    <div
      aria-label="Cargando mapa de regiones"
      className="grid h-[34rem] animate-pulse gap-6 rounded-2xl border border-black/[0.08] bg-muted/30 p-6 lg:grid-cols-2"
    >
      <div className="rounded-xl bg-muted/60" />
      <div className="rounded-xl bg-muted/60" />
    </div>
  ),
})

export interface JobCardOffer {
  id: string
  title: string
  company: string
  cargoSlug?: string
  ciuoCode?: string
  regionSlug?: string
  comuna?: string
  coverage?: string
  modality?: CatalogModality
  schedule?: CatalogSchedule
  contract?: CatalogContract
  salary?: CatalogOffer["salary"]
  minYears?: number
  seniority?: "inicial" | "intermedia" | "avanzada"
  skills: string[]
  requiredSkills?: string[]
  preferredSkills?: string[]
  availability?: "active" | "closed" | "unknown"
  datePosted: string
  source: { id: string; name: string; terms: string; aggregates: boolean }
  url: string
  language?: string
  requiresEnglish?: boolean
  sourceListingUrl?: string
  lastVerifiedAt?: string
  weeklyHours?: number
  inclusionLaw21015?: boolean
  noExperience?: boolean
  firstJob?: boolean
  verifiedEmployer?: boolean
  fullDescriptionAllowed?: boolean
  isInternationalRemote?: boolean
  alsoPublishedOn?: { id: string; name: string; url: string }[]
  scamFlags?: ScamFlag[]
  employerSlug?: string
  companyLogoUrl?: string
  companyLogoUrl192?: string
}

export interface JobSalaryReference {
  p50: number
  groupCode: string
  groupName: string
  groupShortName?: string
  esiYear?: number
  cargoSlug?: string
  cargoName?: string
  regionLabel: string
}

export interface JobSalaryMap {
  byCargoSlug: Record<string, JobSalaryReference>
  byCiuoCode: Record<string, JobSalaryReference>
  byGroupCode: Record<string, JobSalaryReference>
}

export interface JobCargoIndexItem {
  slug: string
  name: string
  synonyms: string[]
}

export interface JobAggregateItem {
  cargoSlug: string
  regionSlug: string
  count: number
}

export interface CatalogSourceInfo {
  id: string
  name: string
  terms: string
  state: "ok" | "error"
}

export type WeeklyHoursBucket = "" | "<=40" | "41-42" | "43-44" | "no-declara"
export type DateRangeFilter = "" | "hoy" | "3d" | "7d" | "30d"
export type SortOrder = "fecha" | "calce" | "sueldo"

interface EmpleosHubStudioProps {
  initialTab: "chile" | "internacional"
  initialQuery: string
  initialRegion: string
  initialComuna: string
  initialModality: Modality | ""
  initialSchedule: CatalogSchedule | ""
  initialContract: CatalogContract | ""
  initialWeeklyHours: WeeklyHoursBucket
  initialInclusion: boolean
  initialNoExperience: boolean
  initialFirstJob: boolean
  regions: { slug: string; name: string }[]
  offers: JobCardOffer[]
  salaryMap: JobSalaryMap
  cargosIndex: JobCargoIndexItem[]
  aggregation: JobAggregateItem[]
  sources: CatalogSourceInfo[]
  hasSourceError: boolean
  onlyRemote: boolean
  hiringCompanies?: HiringCompanyEntry[]
  totalChileCount?: number
  totalInternacionalCount?: number
  activeCompanyPortalsCount?: number
  serverNowMs?: number
}

const SAVED_SEARCHES_KEY = "miapoyo:busquedas-guardadas:v1"
const DISMISSED_OFFERS_KEY = "miapoyo:empleos-descartados:v1"
const LOCAL_TRACKER_KEY = "miapoyo:empleos-tracker:v1"
const SHORTCUTS_PREF_KEY = "miapoyo:empleos-shortcuts:v1"
const PAGE_STEP = 20

interface SavedSearchEntry {
  id: string
  label: string
  createdAt: string
  filters: {
    tab: "chile" | "internacional"
    q: string
    region: string
    comuna: string
    modalidad: Modality | ""
    jornada: CatalogSchedule | ""
    contrato: CatalogContract | ""
    horas: WeeklyHoursBucket
    sourceKind: SourceKind | ""
    conSueldo: boolean
    last24h: boolean
  }
}

function readJsonArray<T>(key: string, max: number): T[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(key)
    const parsed = JSON.parse(raw ?? "[]")
    return Array.isArray(parsed) ? parsed.slice(0, max) : []
  } catch {
    return []
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Almacenamiento lleno o bloqueado.
  }
}

function readLocalTracker(): Record<string, JobStatus> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(LOCAL_TRACKER_KEY)
    return raw ? (JSON.parse(raw) as Record<string, JobStatus>) : {}
  } catch {
    return {}
  }
}

function loadGuestCvProfile(): { skills: string[]; years: number | null; roles: string[] } | null {
  if (typeof window === "undefined") return null
  try {
    const draftRaw = window.sessionStorage.getItem("miapoyo:cv-borrador")
    if (draftRaw) {
      const parsed = JSON.parse(draftRaw) as {
        data?: { sections?: { skills?: { items?: { name?: string }[] } }; basics?: { headline?: string } }
      }
      const skillNames =
        parsed?.data?.sections?.skills?.items?.map((i) => i.name?.trim()).filter((x): x is string => Boolean(x)) ?? []
      const headline = parsed?.data?.basics?.headline?.trim()
      if (skillNames.length > 0 || headline) {
        return { skills: skillNames, years: null, roles: headline ? [headline] : [] }
      }
    }
  } catch {
    // Ignorar error de lectura.
  }
  return null
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

export function EmpleosHubStudio({
  initialTab,
  initialQuery,
  initialRegion,
  initialComuna,
  initialModality,
  initialSchedule,
  initialContract,
  initialWeeklyHours,
  initialInclusion,
  initialNoExperience,
  initialFirstJob,
  regions,
  offers,
  salaryMap,
  cargosIndex,
  hasSourceError,
  hiringCompanies = [],
  totalChileCount,
  totalInternacionalCount,
  activeCompanyPortalsCount,
  serverNowMs,
}: EmpleosHubStudioProps) {
  const platform = usePlatformStore()
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const [allOffers, setAllOffers] = useState<JobCardOffer[]>(offers)
  const [fullCatalogLoaded, setFullCatalogLoaded] = useState(false)
  const [tab, setTab] = useState<"chile" | "internacional">(initialTab)
  const [viewMode, setViewMode] = useState<"lista" | "mapa">("lista")
  const [query, setQuery] = useState(initialQuery)
  const [region, setRegion] = useState(initialRegion)
  const [comuna, setComuna] = useState(initialComuna)
  const [orden, setOrden] = useState<SortOrder>("fecha")
  const ordenTouchedRef = useRef(false)
  const [fitMap, setFitMap] = useState<Map<string, FitEntry> | null>(null)
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const [filters, setFilters] = useState<JobFilterState>({
    modalidad: initialModality,
    jornada: initialSchedule,
    contrato: initialContract,
    horas: initialWeeklyHours,
    fecha: "",
    sourceKind: "",
    hideConsultoras: false,
    conSueldo: false,
    sueldoMin: "",
    incluirEstimados: false,
    last24h: false,
    inclusion: initialInclusion,
    sinExperiencia: initialNoExperience,
    primerEmpleo: initialFirstJob,
    verificado: false,
  })

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [focusedIndex, setFocusedIndex] = useState<number>(-1)
  const [shortcutsEnabled, setShortcutsEnabled] = useState(true)
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false)

  const [tracker, setTracker] = useState<Record<string, JobStatus>>({})
  const [guestCv, setGuestCv] = useState<{ skills: string[]; years: number | null; roles: string[] } | null>(null)
  const [savedSearches, setSavedSearches] = useState<SavedSearchEntry[]>([])
  const [dismissedIds, setDismissedIds] = useState<string[]>([])
  const [lastDismissedId, setLastDismissedId] = useState<string | null>(null)
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [reportingOfferId, setReportingOfferId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState<"estafa" | "sueldo-falso" | "cerrado" | "discriminacion" | "otro">("estafa")
  const [reportDetails, setReportDetails] = useState("")
  const [reportMessage, setReportMessage] = useState<string | null>(null)
  const [directApplyBanner, setDirectApplyBanner] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(serverNowMs ?? 0)
  const [comunasData, setComunasData] = useState<{
    comunas: { slug: string; nombre: string; regionSlug: string; cercanas?: string[] }[]
  } | null>(null)

  useEffect(() => {
    if (comunasData || (!region && !comuna && !mobileFiltersOpen)) return
    let active = true
    import("@/data/official/comunas.json")
      .then((mod) => {
        if (active) setComunasData(mod.default)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [comunasData, region, comuna, mobileFiltersOpen])

  useEffect(() => {
    let active = true
    const frame = requestAnimationFrame(() => {
      if (!serverNowMs) setNowMs(Date.now())
      setTracker(readLocalTracker())
      setGuestCv(loadGuestCvProfile())
      setSavedSearches(readJsonArray<SavedSearchEntry>(SAVED_SEARCHES_KEY, 10))
      setDismissedIds(readJsonArray<string>(DISMISSED_OFFERS_KEY, 500))
      try {
        const pref = window.localStorage.getItem(SHORTCUTS_PREF_KEY)
        if (pref === "0") setShortcutsEnabled(false)
      } catch {}
    })

    const fetchTimer = window.setTimeout(
      () => {
        fetch("/api/empleos/catalogo")
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { offers?: JobCardOffer[] } | null) => {
            if (!active || !data?.offers?.length) return
            startTransition(() => {
              setAllOffers(data.offers!)
              setFullCatalogLoaded(true)
            })
          })
          .catch(() => undefined)
      },
      offers.length > 0 ? 1200 : 0,
    )

    return () => {
      active = false
      window.clearTimeout(fetchTimer)
      cancelAnimationFrame(frame)
    }
  }, [offers.length, serverNowMs])

  const regionNames = useMemo(() => new Map(regions.map((r) => [r.slug, r.name])), [regions])
  const dismissedSet = useMemo(() => new Set(dismissedIds), [dismissedIds])

  const chileOffers = useMemo(
    () =>
      allOffers.filter(
        (o) =>
          !o.isInternationalRemote &&
          o.source.id !== "jobicy" &&
          o.source.id !== "himalayas" &&
          o.source.id !== "remoteok",
      ),
    [allOffers],
  )
  const internationalOffers = useMemo(
    () =>
      allOffers.filter(
        (o) =>
          o.isInternationalRemote ||
          o.source.id === "jobicy" ||
          o.source.id === "himalayas" ||
          o.source.id === "remoteok",
      ),
    [allOffers],
  )
  const activePool = tab === "chile" ? chileOffers : internationalOffers

  // Índice pre-normalizado en memoria para búsqueda < 100 ms.
  const searchIndex = useMemo(() => createJobSearchIndex(allOffers, cargosIndex), [allOffers, cargosIndex])
  const queryAnalysis = useMemo(() => analyzeSearchQuery(query, searchIndex), [query, searchIndex])
  const autocompleteSuggestions = useMemo(
    () => getAutocompleteSuggestions(query, searchIndex, 6),
    [query, searchIndex],
  )

  const availableComunas = useMemo(() => {
    const set = new Set<string>()
    for (const c of comunasData?.comunas ?? []) {
      if (!region || c.regionSlug === region) set.add(c.nombre)
    }
    for (const o of chileOffers) {
      if (o.comuna && (!region || o.regionSlug === region)) set.add(o.comuna)
    }
    return [...set].sort((a, b) => a.localeCompare(b, "es-CL"))
  }, [chileOffers, comunasData, region])

  const resolveSalaryReference = useCallback(
    (offer: JobCardOffer): JobSalaryReference | null => {
      if (offer.cargoSlug && salaryMap.byCargoSlug[offer.cargoSlug]) {
        return salaryMap.byCargoSlug[offer.cargoSlug]
      }
      if (offer.ciuoCode && salaryMap.byCiuoCode[offer.ciuoCode]) {
        return salaryMap.byCiuoCode[offer.ciuoCode]
      }
      const majorCode = offer.ciuoCode?.slice(0, 1)
      if (majorCode && salaryMap.byGroupCode[majorCode]) {
        return salaryMap.byGroupCode[majorCode]
      }
      return null
    },
    [salaryMap],
  )

  const browserProfile: SearchProfile | null = useMemo(() => {
    const skills =
      platform.resumeSummary.extractedSkills.length > 0
        ? platform.resumeSummary.extractedSkills
        : (guestCv?.skills ?? [])
    const years = platform.resumeSummary.extractedYears ?? guestCv?.years ?? null
    const roles = guestCv?.roles ?? []
    if (skills.length === 0 && roles.length === 0 && years === null) return null
    return { ...EMPTY_SEARCH_PROFILE, roles, skills, years, region }
  }, [platform.resumeSummary, guestCv, region])

  // Perfil local para el puntaje de encaje (invitados: CV del navegador; cuentas: el servidor usa su perfil).
  const encajeProfile = useMemo(() => {
    const skills =
      platform.resumeSummary.extractedSkills.length > 0
        ? platform.resumeSummary.extractedSkills
        : (guestCv?.skills ?? [])
    const roles = guestCv?.roles ?? []
    if (skills.length === 0 && roles.length === 0) return null
    return {
      roles: roles.slice(0, 6),
      skills: skills.slice(0, 40),
      years: platform.resumeSummary.extractedYears ?? guestCv?.years ?? null,
    }
  }, [platform.resumeSummary, guestCv])
  const encajeEnabled = Boolean(encajeProfile || platform.ownerId)

  useEffect(() => {
    if (!encajeEnabled) return
    const controller = new AbortController()
    fetch("/api/encaje", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: encajeProfile ?? undefined }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { profile?: boolean; results?: FitEntry[] } | null) => {
        if (!data?.profile || !data.results?.length) return
        setFitMap(new Map(data.results.map((r) => [r.id, r])))
        if (!ordenTouchedRef.current) setOrden("calce")
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [encajeEnabled, encajeProfile])

  const sendFitSignal = useCallback(
    (jobId: string, signal: "guardar" | "no_me_interesa" | "postular") => {
      if (!fitMap || typeof navigator === "undefined" || !navigator.sendBeacon) return
      navigator.sendBeacon(
        "/api/encaje/senal",
        new Blob([JSON.stringify({ jobId, signal, profile: encajeProfile ?? undefined })], { type: "text/plain" }),
      )
    },
    [fitMap, encajeProfile],
  )

  const matchCache = useMemo(() => {
    const map = new Map<string, ReturnType<typeof scoreJob>>()
    if (!browserProfile) return map
    for (const offer of activePool) {
      map.set(offer.id, scoreJob(browserProfile, offer as unknown as CatalogOffer))
    }
    return map
  }, [activePool, browserProfile])

  const matchesOfferWithFilters = useCallback(
    (offer: JobCardOffer, ignoreKey?: keyof JobFilterState): boolean => {
      if (offer.availability === "closed") return false
      if (dismissedSet.has(offer.id)) return false
      if (!offerMatchesAnalyzedQuery(offer.id, offer.cargoSlug, queryAnalysis, searchIndex)) return false

      const meta = searchIndex.offersById.get(offer.id)
      const comunaNorm = normalizeSearchText(comuna)
      const minSalaryNum = Number(filters.sueldoMin.replace(/\D/g, "")) || 0

      if (tab === "chile") {
        if (region && offer.regionSlug !== region && offer.modality !== "remoto") return false
        if (comunaNorm && normalizeSearchText(offer.comuna ?? "") !== comunaNorm) return false
        if (ignoreKey !== "modalidad" && filters.modalidad && offer.modality !== filters.modalidad) return false
        if (ignoreKey !== "jornada" && filters.jornada && offer.schedule !== filters.jornada) return false
        if (ignoreKey !== "contrato" && filters.contrato && offer.contract !== filters.contrato) return false
        if (ignoreKey !== "horas" && filters.horas) {
          if (filters.horas === "no-declara" && offer.weeklyHours !== undefined) return false
          if (filters.horas === "<=40" && (offer.weeklyHours === undefined || offer.weeklyHours > 40)) return false
          if (
            filters.horas === "41-42" &&
            (offer.weeklyHours === undefined || offer.weeklyHours < 41 || offer.weeklyHours > 42)
          ) {
            return false
          }
          if (
            filters.horas === "43-44" &&
            (offer.weeklyHours === undefined || offer.weeklyHours < 43 || offer.weeklyHours > 44)
          ) {
            return false
          }
        }
        if (ignoreKey !== "sourceKind" && filters.sourceKind && meta?.sourceKind !== filters.sourceKind) return false
        if (ignoreKey !== "hideConsultoras" && filters.hideConsultoras && isConsultoraOffer(offer)) return false
        if (ignoreKey !== "inclusion" && filters.inclusion && !offer.inclusionLaw21015) return false
        if (ignoreKey !== "sinExperiencia" && filters.sinExperiencia && !offer.noExperience) return false
        if (ignoreKey !== "primerEmpleo" && filters.primerEmpleo && !offer.firstJob) return false
        if (ignoreKey !== "verificado" && filters.verificado && !offer.verifiedEmployer) return false

        if (minSalaryNum > 0) {
          const pub = meta?.publishedClp ?? null
          if (pub !== null) {
            if (pub < minSalaryNum) return false
          } else if (filters.incluirEstimados) {
            const est = resolveSalaryReference(offer)?.p50 ?? null
            if (!est || est < minSalaryNum) return false
          } else {
            return false
          }
        }
      }

      if (ignoreKey !== "conSueldo" && filters.conSueldo && !offer.salary) return false

      const effectiveDate = ignoreKey === "fecha" ? "" : filters.fecha
      const effective24h = ignoreKey === "last24h" ? false : filters.last24h
      const maxDays = effective24h
        ? 1
        : effectiveDate === "hoy"
          ? 1
          : effectiveDate === "3d"
            ? 3
            : effectiveDate === "7d"
              ? 7
              : effectiveDate === "30d"
                ? 30
                : null

      if (maxDays !== null && nowMs > 0 && meta && Number.isFinite(meta.postedMs)) {
        if (nowMs - meta.postedMs > maxDays * 86_400_000) return false
      }

      return true
    },
    [
      dismissedSet,
      queryAnalysis,
      searchIndex,
      comuna,
      filters,
      tab,
      region,
      nowMs,
      resolveSalaryReference,
    ],
  )

  const results = useMemo(() => {
    const filteredList = activePool.filter((o) => matchesOfferWithFilters(o))
    if (orden === "calce" && fitMap) {
      return [...filteredList].sort((a, b) => {
        const sa = fitMap.get(a.id)?.s ?? -1
        const sb = fitMap.get(b.id)?.s ?? -1
        return sb - sa || b.datePosted.localeCompare(a.datePosted)
      })
    }
    if (orden === "calce" && browserProfile) {
      return [...filteredList].sort((a, b) => {
        const ma = matchCache.get(a.id)
        const mb = matchCache.get(b.id)
        const sa = ma && !ma.lacksRequirements ? ma.score : -1
        const sb = mb && !mb.lacksRequirements ? mb.score : -1
        return sb - sa || b.datePosted.localeCompare(a.datePosted)
      })
    }
    if (orden === "sueldo") {
      return [...filteredList].sort((a, b) => {
        const sa = searchIndex.offersById.get(a.id)?.publishedClp ?? -1
        const sb = searchIndex.offersById.get(b.id)?.publishedClp ?? -1
        return sb - sa || b.datePosted.localeCompare(a.datePosted)
      })
    }
    return [...filteredList].sort((a, b) => b.datePosted.localeCompare(a.datePosted))
  }, [activePool, matchesOfferWithFilters, orden, fitMap, browserProfile, matchCache, searchIndex])

  // Contadores facetados para deshabilitar opciones en 0 sin ocultarlas.
  const filterCounts: FilterCounts = useMemo(() => {
    const counts: FilterCounts = {
      modality: { remoto: 0, hibrido: 0, presencial: 0 },
      schedule: { completa: 0, parcial: 0, turnos: 0, "4x3": 0, "7x7": 0, practica: 0 },
      contract: {},
      weeklyHours: { "<=40": 0, "41-42": 0, "43-44": 0, "no-declara": 0 },
      sourceKind: { directa: 0, ats: 0, getonboard: 0, consultora: 0 },
      dateRange: { hoy: 0, "3d": 0, "7d": 0, "30d": 0 },
      withSalary: 0,
      last24h: 0,
      inclusion: 0,
      noExperience: 0,
      firstJob: 0,
      verified: 0,
      consultoras: 0,
    }

    for (const o of activePool) {
      const meta = searchIndex.offersById.get(o.id)
      if (matchesOfferWithFilters(o, "modalidad") && o.modality && o.modality !== "no_informada") {
        counts.modality[o.modality] += 1
      }
      if (matchesOfferWithFilters(o, "jornada") && o.schedule) counts.schedule[o.schedule] += 1
      if (matchesOfferWithFilters(o, "contrato") && o.contract) {
        counts.contract[o.contract] = (counts.contract[o.contract] ?? 0) + 1
      }
      if (matchesOfferWithFilters(o, "horas")) {
        if (o.weeklyHours === undefined) counts.weeklyHours["no-declara"] += 1
        else if (o.weeklyHours <= 40) counts.weeklyHours["<=40"] += 1
        else if (o.weeklyHours <= 42) counts.weeklyHours["41-42"] += 1
        else if (o.weeklyHours <= 44) counts.weeklyHours["43-44"] += 1
      }
      if (matchesOfferWithFilters(o, "sourceKind") && meta) counts.sourceKind[meta.sourceKind] += 1
      if (matchesOfferWithFilters(o, "conSueldo") && o.salary) counts.withSalary += 1
      if (matchesOfferWithFilters(o, "inclusion") && o.inclusionLaw21015) counts.inclusion += 1
      if (matchesOfferWithFilters(o, "sinExperiencia") && o.noExperience) counts.noExperience += 1
      if (matchesOfferWithFilters(o, "primerEmpleo") && o.firstJob) counts.firstJob += 1
      if (matchesOfferWithFilters(o, "verificado") && o.verifiedEmployer) counts.verified += 1
      if (matchesOfferWithFilters(o, "hideConsultoras") && isConsultoraOffer(o)) counts.consultoras += 1

      if (matchesOfferWithFilters(o, "fecha") && nowMs > 0 && meta && Number.isFinite(meta.postedMs)) {
        const ageDays = (nowMs - meta.postedMs) / 86_400_000
        if (ageDays <= 1) {
          counts.dateRange.hoy += 1
          counts.last24h += 1
        }
        if (ageDays <= 3) counts.dateRange["3d"] += 1
        if (ageDays <= 7) counts.dateRange["7d"] += 1
        if (ageDays <= 30) counts.dateRange["30d"] += 1
      }
    }
    return counts
  }, [activePool, matchesOfferWithFilters, searchIndex, nowMs])

  const countsByRegion = useMemo(() => {
    const map: Record<string, number> = {}
    for (const o of results) {
      if (o.regionSlug) {
        map[o.regionSlug] = (map[o.regionSlug] ?? 0) + 1
      }
    }
    return map
  }, [results])

  const remoteCount = useMemo(
    () => results.filter((o) => o.modality === "remoto").length,
    [results],
  )

  const activeSourceCount = useMemo(() => {
    const ids = new Set<string>()
    for (const o of chileOffers) ids.add(o.source.id)
    return Math.max(1, ids.size)
  }, [chileOffers])

  const latestUpdateLabel = useMemo(() => {
    if (!nowMs || allOffers.length === 0) return "hoy"
    let maxDate = ""
    for (const o of allOffers) {
      const candidate = o.lastVerifiedAt ?? o.datePosted
      if (candidate > maxDate) maxDate = candidate
    }
    return formatRelativeTimeEs(maxDate, nowMs) || "hoy"
  }, [allOffers, nowMs])

  const activeFilterCount = useMemo(() => {
    let n = 0
    if (filters.modalidad) n++
    if (filters.jornada) n++
    if (filters.contrato) n++
    if (filters.horas) n++
    if (filters.fecha) n++
    if (filters.sourceKind) n++
    if (filters.hideConsultoras) n++
    if (filters.conSueldo) n++
    if (filters.sueldoMin) n++
    if (filters.last24h) n++
    if (filters.inclusion) n++
    if (filters.sinExperiencia) n++
    if (filters.primerEmpleo) n++
    if (filters.verificado) n++
    return n
  }, [filters])

  const visibleResults = useMemo(() => results.slice(0, visibleLimit), [results, visibleLimit])
  const selectedOffer = useMemo(
    () => results.find((o) => o.id === selectedOfferId) ?? null,
    [results, selectedOfferId],
  )

  const handleFilterChange = useCallback(<K extends keyof JobFilterState>(key: K, value: JobFilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setVisibleLimit(PAGE_STEP)
  }, [])

  const resetAllFilters = useCallback(() => {
    setQuery("")
    setRegion("")
    setComuna("")
    setFilters({
      modalidad: "",
      jornada: "",
      contrato: "",
      horas: "",
      fecha: "",
      sourceKind: "",
      hideConsultoras: false,
      conSueldo: false,
      sueldoMin: "",
      incluirEstimados: false,
      last24h: false,
      inclusion: false,
      sinExperiencia: false,
      primerEmpleo: false,
      verificado: false,
    })
    setVisibleLimit(PAGE_STEP)
  }, [])

  const toggleSaveOffer = useCallback((offer: JobCardOffer) => {
    setTracker((prev) => {
      const current = prev[offer.id]
      const nextStatus: JobStatus | undefined = current ? undefined : "guardada"
      const next = { ...prev }
      if (nextStatus) {
        next[offer.id] = nextStatus
        track("job_save", { offer_id: offer.id, action: "save" })
      } else {
        delete next[offer.id]
        track("job_save", { offer_id: offer.id, action: "unsave" })
      }
      writeJson(LOCAL_TRACKER_KEY, next)
      return next
    })
    upsertLocalKanbanItem({
      offerId: offer.id,
      status: "guardada",
      snapshot: {
        id: offer.id,
        title: offer.title,
        company: offer.company,
        cargoSlug: offer.cargoSlug,
        regionSlug: offer.regionSlug,
        modality: offer.modality === "no_informada" ? undefined : offer.modality,
        schedule: offer.schedule,
        seniority: offer.seniority,
        salary: offer.salary,
        skills: offer.skills,
        requiredSkills: offer.requiredSkills,
        excerpt: "",
        datePosted: offer.datePosted,
        sourceName: offer.source.name,
        url: offer.url,
      },
    })
  }, [])

  const dismissOffer = useCallback((offerId: string) => {
    setDismissedIds((prev) => {
      const next = [...new Set([offerId, ...prev])]
      writeJson(DISMISSED_OFFERS_KEY, next)
      return next
    })
    setLastDismissedId(offerId)
    setSelectedOfferId((curr) => (curr === offerId ? null : curr))
  }, [])

  const undoDismiss = useCallback(() => {
    if (!lastDismissedId) return
    setDismissedIds((prev) => {
      const next = prev.filter((id) => id !== lastDismissedId)
      writeJson(DISMISSED_OFFERS_KEY, next)
      return next
    })
    setLastDismissedId(null)
  }, [lastDismissedId])

  const handleDirectApply = useCallback((offer: JobCardOffer) => {
    setTracker((prev) => {
      const next: Record<string, JobStatus> = { ...prev, [offer.id]: "postule" }
      writeJson(LOCAL_TRACKER_KEY, next)
      return next
    })
    upsertLocalKanbanItem({
      offerId: offer.id,
      status: "postule",
      snapshot: {
        id: offer.id,
        title: offer.title,
        company: offer.company,
        cargoSlug: offer.cargoSlug,
        regionSlug: offer.regionSlug,
        modality: offer.modality === "no_informada" ? undefined : offer.modality,
        schedule: offer.schedule,
        seniority: offer.seniority,
        salary: offer.salary,
        skills: offer.skills,
        requiredSkills: offer.requiredSkills,
        excerpt: "",
        datePosted: offer.datePosted,
        sourceName: offer.source.name,
        url: offer.url,
      },
    })
    setDirectApplyBanner(`Postulación registrada en tu panel para «${offer.title}».`)
  }, [])

  const saveCurrentSearch = useCallback(() => {
    const labelParts = [
      query.trim() || "Todos los cargos",
      comuna || (region ? regionNames.get(region) : "Todo Chile"),
    ].filter(Boolean)
    const entry: SavedSearchEntry = {
      id: `${Date.now()}`,
      label: labelParts.join(" · "),
      createdAt: new Date().toISOString(),
      filters: {
        tab,
        q: query,
        region,
        comuna,
        modalidad: filters.modalidad,
        jornada: filters.jornada,
        contrato: filters.contrato,
        horas: filters.horas,
        sourceKind: filters.sourceKind,
        conSueldo: filters.conSueldo,
        last24h: filters.last24h,
      },
    }
    setSavedSearches((prev) => {
      const next = [entry, ...prev].slice(0, 10)
      writeJson(SAVED_SEARCHES_KEY, next)
      return next
    })
    track("alert_create", { source: "empleos_hub" })
  }, [query, comuna, region, regionNames, tab, filters])

  // Atajos de teclado: /, j, k, Enter, s, o, f, m, Esc, ?
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (shortcutsHelpOpen) {
          setShortcutsHelpOpen(false)
          return
        }
        if (reportingOfferId) {
          setReportingOfferId(null)
          return
        }
        if (mobileFiltersOpen) {
          setMobileFiltersOpen(false)
          return
        }
        if (selectedOfferId) {
          setSelectedOfferId(null)
          return
        }
      }

      if (!shortcutsEnabled) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isEditableElement(e.target)) return

      if (e.key === "?") {
        e.preventDefault()
        setShortcutsHelpOpen((v) => !v)
        return
      }
      if (e.key === "/") {
        e.preventDefault()
        searchInputRef.current?.focus()
        return
      }
      if (e.key === "f") {
        e.preventDefault()
        setMobileFiltersOpen((v) => !v)
        return
      }
      if (e.key === "m") {
        e.preventDefault()
        setViewMode((v) => (v === "lista" ? "mapa" : "lista"))
        return
      }
      if (e.key === "j") {
        e.preventDefault()
        setFocusedIndex((prev) => Math.min(visibleResults.length - 1, prev + 1))
        return
      }
      if (e.key === "k") {
        e.preventDefault()
        setFocusedIndex((prev) => Math.max(0, prev - 1))
        return
      }
      const targetOffer =
        (focusedIndex >= 0 ? visibleResults[focusedIndex] : null) ?? selectedOffer
      if (!targetOffer) return

      if (e.key === "Enter") {
        e.preventDefault()
        setSelectedOfferId(targetOffer.id)
      } else if (e.key === "s") {
        e.preventDefault()
        toggleSaveOffer(targetOffer)
      } else if (e.key === "o") {
        e.preventDefault()
        window.open(targetOffer.url, "_blank", "noopener,noreferrer")
      }
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [
    shortcutsEnabled,
    shortcutsHelpOpen,
    reportingOfferId,
    mobileFiltersOpen,
    selectedOfferId,
    visibleResults,
    focusedIndex,
    selectedOffer,
    toggleSaveOffer,
  ])

  // Comunas cercanas para el estado vacío paso 2.
  const nearbyComunas = useMemo(() => {
    if (!comuna.trim() || !comunasData) return []
    const norm = normalizeSearchText(comuna)
    const entry = comunasData.comunas.find((c) => normalizeSearchText(c.nombre) === norm)
    if (!entry || !entry.cercanas?.length) return []
    const slugToName = new Map(comunasData.comunas.map((c) => [c.slug, c.nombre]))
    return entry.cercanas.map((slug) => slugToName.get(slug)).filter((n): n is string => Boolean(n))
  }, [comuna, comunasData])

  const locationLabel = comuna || (region ? regionNames.get(region) ?? region : "")

  const hasAnySearchOrFilter = Boolean(query.trim() || region || comuna || activeFilterCount > 0)
  const displayedHeaderCount =
    !fullCatalogLoaded && !hasAnySearchOrFilter
      ? tab === "chile"
        ? (totalChileCount ?? results.length)
        : (totalInternacionalCount ?? results.length)
      : results.length
  const displayedChileTabCount = !fullCatalogLoaded ? (totalChileCount ?? chileOffers.length) : chileOffers.length
  const displayedIntlTabCount = !fullCatalogLoaded
    ? (totalInternacionalCount ?? internationalOffers.length)
    : internationalOffers.length
  const displayedSourceCount = !fullCatalogLoaded
    ? (activeCompanyPortalsCount ?? activeSourceCount)
    : activeSourceCount

  return (
    <div className="grid gap-6">
      {/* Encabezado de estado del catálogo y controles principales */}
      <div className="flex flex-col gap-3 border-b border-black/[0.08] pb-4 max-md:gap-2.5 max-md:pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-1">
          <p className="text-sm font-medium text-foreground tabular-nums max-md:min-h-8 max-md:text-xs max-md:leading-4 max-md:text-muted-foreground">
            {displayedHeaderCount.toLocaleString("es-CL")} avisos en{" "}
            {tab === "chile" ? "Chile" : "modalidad remota internacional"} · actualizado{" "}
            {latestUpdateLabel} · de {displayedSourceCount} fuentes
          </p>
          {hasSourceError && (
            <p className="text-xs text-muted-foreground">
              Algunas fuentes externas respondieron con demora; mostramos los avisos verificados disponibles.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tabs Chile / Internacional */}
          <div className="inline-flex rounded-full border border-black/[0.12] bg-muted/30 p-0.5">
            <button
              type="button"
              onClick={() => {
                setTab("chile")
                setVisibleLimit(PAGE_STEP)
              }}
              className={cn(
                "min-h-8 rounded-full px-3 text-xs font-medium transition-colors max-md:min-h-10",
                tab === "chile" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Chile ({displayedChileTabCount.toLocaleString("es-CL")})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("internacional")
                setViewMode("lista")
                setVisibleLimit(PAGE_STEP)
              }}
              className={cn(
                "inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs font-medium transition-colors max-md:min-h-10",
                tab === "internacional"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <GlobeIcon className="size-3" aria-hidden="true" />
              <span>Internacional ({displayedIntlTabCount.toLocaleString("es-CL")})</span>
            </button>
          </div>

          {/* Toggle Lista | Mapa */}
          {tab === "chile" && (
            <div className="inline-flex rounded-full border border-black/[0.12] bg-muted/30 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("lista")}
                aria-pressed={viewMode === "lista"}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors max-md:min-h-10",
                  viewMode === "lista" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <LayoutListIcon className="size-3.5" aria-hidden="true" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("mapa")}
                aria-pressed={viewMode === "mapa"}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors max-md:min-h-10",
                  viewMode === "mapa" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <MapIcon className="size-3.5" aria-hidden="true" />
                <span>Mapa</span>
              </button>
            </div>
          )}

          {/* Atajos de teclado */}
          <button
            type="button"
            onClick={() => setShortcutsHelpOpen(true)}
            aria-label="Ver atajos de teclado"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-3 text-xs text-muted-foreground hover:text-foreground max-md:hidden"
          >
            <KeyboardIcon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Atajos (?)</span>
          </button>
        </div>
      </div>

      {/* Buscador modular con cmdk, sinónimos y corrección tipográfica */}
      <JobSearchBar
        query={query}
        onQueryChange={(val) => {
          setQuery(val)
          setVisibleLimit(PAGE_STEP)
        }}
        locationLabel={locationLabel}
        regions={regions}
        comunas={availableComunas}
        selectedRegion={region}
        selectedComuna={comuna}
        onSelectRegion={(slug) => {
          setRegion(slug)
          setVisibleLimit(PAGE_STEP)
        }}
        onSelectComuna={(c) => {
          setComuna(c)
          setVisibleLimit(PAGE_STEP)
        }}
        suggestions={autocompleteSuggestions}
        didYouMean={queryAnalysis.didYouMean}
        onApplyDidYouMean={(corrected) => setQuery(corrected)}
        synonymBanner={queryAnalysis.synonymBanner}
        inputRef={searchInputRef}
      />

      {/* Barra secundaria: orden, guardar búsqueda y Empleos Públicos */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs max-md:gap-1">
        <div className="flex flex-wrap items-center gap-2 max-md:relative max-md:-mx-4 max-md:w-[calc(100%+2rem)] max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4 max-md:pb-1 max-md:[scrollbar-width:none] max-md:[&>*]:shrink-0">
          <div className="lg:hidden">
            <JobFilters
              tab={tab}
              state={filters}
              counts={filterCounts}
              activeFilterCount={activeFilterCount}
              resultCount={results.length}
              mobileOpen={mobileFiltersOpen}
              onMobileOpenChange={setMobileFiltersOpen}
              onChange={handleFilterChange}
              onResetAll={resetAllFilters}
            />
          </div>

          <label htmlFor="empleos-orden" className="inline-flex min-h-10 items-center gap-1.5 rounded-full max-md:min-h-11 border border-black/[0.12] bg-background px-3 text-xs">
            <span className="text-muted-foreground">Orden:</span>
            <select
              id="empleos-orden"
              name="orden"
              value={orden}
              onChange={(e) => {
                ordenTouchedRef.current = true
                setOrden(e.target.value as SortOrder)
              }}
              aria-label="Ordenar avisos"
              className="bg-transparent font-medium text-foreground focus:outline-none"
            >
              <option value="fecha">Más recientes</option>
              {(fitMap || browserProfile) && <option value="calce">Mejor para ti</option>}
              <option value="sueldo">Mayor sueldo publicado</option>
            </select>
          </label>

          <button
            type="button"
            disabled={savedSearches.length >= 10}
            onClick={saveCurrentSearch}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full max-md:min-h-11 border border-black/[0.12] px-3.5 text-xs font-medium text-foreground hover:bg-muted/60 disabled:opacity-50"
          >
            <BellPlusIcon className="size-3.5" aria-hidden="true" />
            <span>Guardar búsqueda<span className="max-md:hidden"> ({savedSearches.length}/10)</span></span>
          </button>
        </div>

        <a
          href="https://www.empleospublicos.cl/"
          target="_blank"
          rel="nofollow noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          <span>Empleos en el Estado: ver en Empleos Públicos</span>
          <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Banners de retroalimentación */}
      {directApplyBanner && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.12] bg-muted/40 px-4 py-2.5 text-xs text-foreground">
          <span>{directApplyBanner}</span>
          <button
            type="button"
            onClick={() => setDirectApplyBanner(null)}
            aria-label="Cerrar aviso"
            className="p-1 text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      )}

      {lastDismissedId && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.1] bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>Ocultaste un aviso de tu lista.</span>
          <button
            type="button"
            onClick={undoDismiss}
            className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
          >
            <Undo2Icon className="size-3.5" aria-hidden="true" />
            <span>Deshacer</span>
          </button>
        </div>
      )}

      {reportMessage && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.12] bg-muted/40 px-4 py-2.5 text-xs text-foreground">
          <span>{reportMessage}</span>
          <button type="button" onClick={() => setReportMessage(null)} className="p-1">
            <XIcon className="size-3.5" />
          </button>
        </div>
      )}

      {/* Búsquedas guardadas */}
      {savedSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-muted-foreground">Guardadas:</span>
          {savedSearches.map((entry) => (
            <div
              key={entry.id}
              className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] bg-muted/30 pl-3 pr-1.5 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  setTab(entry.filters.tab)
                  setQuery(entry.filters.q)
                  setRegion(entry.filters.region)
                  setComuna(entry.filters.comuna)
                  setFilters((prev) => ({
                    ...prev,
                    modalidad: entry.filters.modalidad,
                    jornada: entry.filters.jornada,
                    contrato: entry.filters.contrato,
                    horas: entry.filters.horas,
                    sourceKind: entry.filters.sourceKind,
                    conSueldo: entry.filters.conSueldo,
                    last24h: entry.filters.last24h,
                  }))
                }}
                className="min-h-7 py-1 font-medium text-foreground hover:underline"
              >
                {entry.label}
              </button>
              <button
                type="button"
                aria-label={`Eliminar búsqueda ${entry.label}`}
                onClick={() => {
                  setSavedSearches((prev) => {
                    const next = prev.filter((s) => s.id !== entry.id)
                    writeJson(SAVED_SEARCHES_KEY, next)
                    return next
                  })
                }}
                className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Cuerpo principal: Sidebar filtros (desktop) + Lista/Mapa + Detail Sheet */}
      {viewMode === "mapa" && tab === "chile" ? (
        <JobMap
          regions={regions}
          countsByRegion={countsByRegion}
          remoteCount={remoteCount}
          selectedRegion={region}
          onSelectRegion={(slug) => {
            setRegion(slug)
            setComuna("")
            if (slug) setViewMode("lista")
          }}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_24rem]">
          {/* Columna izquierda desktop (JobFilters ya se oculta en móvil y muestra su trigger arriba) */}
          <div className="hidden lg:block">
            <JobFilters
              tab={tab}
              state={filters}
              counts={filterCounts}
              activeFilterCount={activeFilterCount}
              resultCount={results.length}
              mobileOpen={mobileFiltersOpen}
              onMobileOpenChange={setMobileFiltersOpen}
              onChange={handleFilterChange}
              onResetAll={resetAllFilters}
            />
          </div>

          {/* Columna central: Listado de avisos o Estado vacío de 6 pasos */}
          <div className="min-w-0">
            {results.length === 0 ? (
              <section
                aria-label="Sin resultados"
                className="grid gap-5 rounded-2xl border border-black/[0.1] bg-muted/20 p-6"
              >
                <div>
                  <h2 className="display text-2xl text-foreground">No encontramos avisos con esa combinación</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Prueba alguno de estos pasos para ampliar tu búsqueda en Chile:
                  </p>
                </div>

                <ol className="grid gap-3 text-sm">
                  {/* Paso 1: didYouMean + sinónimos */}
                  <li className="rounded-xl border border-black/[0.08] bg-background p-4">
                    <p className="font-medium text-foreground">1. Revisa ortografía o sinónimos</p>
                    {queryAnalysis.didYouMean ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        ¿Quisiste decir{" "}
                        <button
                          type="button"
                          onClick={() => setQuery(queryAnalysis.didYouMean ?? "")}
                          className="font-semibold text-foreground underline"
                        >
                          {queryAnalysis.didYouMean}
                        </button>
                        ?
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Intenta con términos más amplios como «bodeguero», «analista», «vendedor» o «administrativo».
                      </p>
                    )}
                  </li>

                  {/* Paso 2: Comunas cercanas */}
                  <li className="rounded-xl border border-black/[0.08] bg-background p-4">
                    <p className="font-medium text-foreground">2. Amplía a comunas cercanas</p>
                    {nearbyComunas.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {nearbyComunas.map((cName) => (
                          <button
                            key={cName}
                            type="button"
                            onClick={() => setComuna(cName)}
                            className="min-h-8 rounded-full border border-black/[0.12] px-3 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {cName}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setComuna("")}
                          className="min-h-8 rounded-full border border-black/[0.12] px-3 text-xs text-muted-foreground hover:text-foreground"
                        >
                          Toda la región
                        </button>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {region ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRegion("")
                              setComuna("")
                            }}
                            className="font-medium text-foreground underline"
                          >
                            Buscar en todo Chile
                          </button>
                        ) : (
                          "Estás buscando en todo Chile."
                        )}
                      </p>
                    )}
                  </li>

                  {/* Paso 3: Cargos relacionados */}
                  <li className="rounded-xl border border-black/[0.08] bg-background p-4">
                    <p className="font-medium text-foreground">3. Explora cargos relacionados</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {cargosIndex.slice(0, 5).map((c) => (
                        <button
                          key={c.slug}
                          type="button"
                          onClick={() => setQuery(c.name)}
                          className="min-h-8 rounded-full border border-black/[0.12] px-3 text-xs text-foreground hover:bg-muted"
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </li>

                  {/* Paso 4: Quitar filtro principal */}
                  <li className="rounded-xl border border-black/[0.08] bg-background p-4">
                    <p className="font-medium text-foreground">4. Quita filtros restrictivos</p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-medium text-background"
                    >
                      <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                      <span>Limpiar todos los filtros</span>
                    </button>
                  </li>

                  {/* Paso 5: Guardar búsqueda */}
                  <li className="rounded-xl border border-black/[0.08] bg-background p-4">
                    <p className="font-medium text-foreground">5. Guarda esta búsqueda</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Guarda estos criterios para revisarlos rápido cuando ingresen nuevos avisos.
                    </p>
                    <button
                      type="button"
                      disabled={savedSearches.length >= 10}
                      onClick={saveCurrentSearch}
                      className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.14] px-4 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <BellPlusIcon className="size-3.5" aria-hidden="true" />
                      <span>Guardar búsqueda</span>
                    </button>
                  </li>

                  {/* Paso 6: Referencia salarial INE + Internacional */}
                  <li className="rounded-xl border border-black/[0.08] bg-background p-4">
                    <p className="font-medium text-foreground">6. Revisa referencias de sueldo INE o modalidad remota internacional</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Link
                        href="/sueldos"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.14] px-4 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <span>Ver sueldos reales INE</span>
                        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                      </Link>
                      {tab === "chile" && (
                        <button
                          type="button"
                          onClick={() => setTab("internacional")}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.14] px-4 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <GlobeIcon className="size-3.5" aria-hidden="true" />
                          <span>Ver avisos internacionales</span>
                        </button>
                      )}
                    </div>
                  </li>
                </ol>
              </section>
            ) : (
              <div className="grid gap-3">
                <ul className="grid gap-3" aria-label="Listado de avisos de empleo">
                  {visibleResults.map((offer, idx) => {
                    const match = browserProfile && !fitMap ? matchCache.get(offer.id) : undefined
                    return (
                      <li key={offer.id}>
                        <JobCardV5
                          offer={offer}
                          regionName={offer.regionSlug ? regionNames.get(offer.regionSlug) : undefined}
                          salaryRef={resolveSalaryReference(offer)}
                          matchScore={match?.score ?? null}
                          lacksRequirements={match?.lacksRequirements}
                          fit={fitMap?.get(offer.id) ?? null}
                          status={tracker[offer.id]}
                          nowMs={nowMs}
                          isSelected={selectedOfferId === offer.id}
                          isFocused={focusedIndex === idx}
                          onSelect={() => {
                            setFocusedIndex(idx)
                            setSelectedOfferId(offer.id)
                            track("job_view", { offer_id: offer.id, source: offer.source.id })
                          }}
                          onToggleSave={() => {
                            if (!tracker[offer.id]) sendFitSignal(offer.id, "guardar")
                            toggleSaveOffer(offer)
                          }}
                          onDismiss={() => {
                            sendFitSignal(offer.id, "no_me_interesa")
                            dismissOffer(offer.id)
                          }}
                          onDirectApply={() => handleDirectApply(offer)}
                          onApplyClick={() => sendFitSignal(offer.id, "postular")}
                        />
                      </li>
                    )
                  })}
                </ul>

                {visibleLimit < results.length && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-black/[0.16] bg-background px-6 text-sm font-medium text-foreground hover:bg-muted/60"
                    >
                      <span>
                        Cargar más ({Math.min(PAGE_STEP, results.length - visibleLimit)} de{" "}
                        {(results.length - visibleLimit).toLocaleString("es-CL")} restantes)
                      </span>
                      <ChevronDownIcon className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {tab === "chile" &&
                  hiringCompanies.length > 0 &&
                  results.length <= 5 &&
                  Boolean(query || region || comuna || filters.modalidad || filters.jornada || filters.contrato) && (
                    <HiringCompaniesDirectory companies={hiringCompanies} compact />
                  )}
              </div>
            )}
          </div>

          {/* Columna derecha: Detalle fijo en xl+ y sheet móvil */}
          <JobDetailSheet
            offer={selectedOffer}
            regionName={selectedOffer?.regionSlug ? regionNames.get(selectedOffer.regionSlug) : undefined}
            salaryRef={selectedOffer ? resolveSalaryReference(selectedOffer) : null}
            matchInfo={selectedOffer && browserProfile ? matchCache.get(selectedOffer.id) ?? null : null}
            status={selectedOffer ? tracker[selectedOffer.id] : undefined}
            nowMs={nowMs}
            isComparing={selectedOffer ? compareIds.includes(selectedOffer.id) : false}
            onClose={() => setSelectedOfferId(null)}
            onToggleSave={() => selectedOffer && toggleSaveOffer(selectedOffer)}
            onToggleCompare={() => {
              if (!selectedOffer) return
              setCompareIds((prev) =>
                prev.includes(selectedOffer.id)
                  ? prev.filter((id) => id !== selectedOffer.id)
                  : [...prev, selectedOffer.id].slice(-2),
              )
            }}
            onDirectApply={selectedOffer ? () => handleDirectApply(selectedOffer) : undefined}
            onOpenReport={() => selectedOffer && setReportingOfferId(selectedOffer.id)}
          />
        </div>
      )}

      {/* Barra flotante de comparador */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full max-md:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] border border-black/[0.16] bg-foreground px-4 py-2 text-xs text-background shadow-xl">
          <ScaleIcon className="size-3.5" aria-hidden="true" />
          <span>
            {compareIds.length === 1
              ? "1 aviso en comparador (elige otro)"
              : "2 avisos listos para comparar"}
          </span>
          <Link
            href={`/herramientas/comparador-ofertas-de-trabajo?a=${encodeURIComponent(compareIds[0])}${
              compareIds[1] ? `&b=${encodeURIComponent(compareIds[1])}` : ""
            }`}
            className="rounded-full bg-background px-3 py-1 font-semibold text-foreground"
          >
            Comparar
          </Link>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            aria-label="Limpiar comparador"
            className="p-1 text-background/80 hover:text-background"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      )}

      {/* Modal de reporte de aviso */}
      {reportingOfferId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Reportar aviso">
          <div className="w-full max-w-md rounded-2xl border border-black/[0.12] bg-background p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Reportar aviso</h2>
              <button type="button" onClick={() => setReportingOfferId(null)} aria-label="Cerrar">
                <XIcon className="size-4" />
              </button>
            </div>
            <div className="mt-4 grid gap-3">
              <label htmlFor="report-reason" className="grid gap-1 text-xs">
                <span className="font-medium text-foreground">Motivo</span>
                <select
                  id="report-reason"
                  name="reportReason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
                  className="h-10 rounded-lg border border-black/[0.14] bg-background px-2.5 text-sm"
                >
                  <option value="estafa">Posible estafa o cobro indebido</option>
                  <option value="sueldo-falso">Sueldo engañoso</option>
                  <option value="cerrado">Aviso ya cerrado</option>
                  <option value="discriminacion">Contenido discriminatorio</option>
                  <option value="otro">Otro motivo</option>
                </select>
              </label>
              <label htmlFor="report-details" className="grid gap-1 text-xs">
                <span className="font-medium text-foreground">Detalle opcional</span>
                <textarea
                  id="report-details"
                  name="reportDetails"
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="rounded-lg border border-black/[0.14] bg-background p-2.5 text-sm"
                  placeholder="Cuéntanos qué notaste en este aviso..."
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setReportingOfferId(null)
                  setReportDetails("")
                  setReportMessage("Gracias por tu reporte. Revisaremos este aviso.")
                }}
                className="min-h-10 rounded-full bg-foreground px-4 text-sm font-medium text-background"
              >
                Enviar reporte
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de atajos de teclado (?) */}
      {shortcutsHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Atajos de teclado">
          <div className="w-full max-w-md rounded-2xl border border-black/[0.12] bg-background p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/[0.08] pb-3">
              <h2 className="text-base font-semibold text-foreground">Atajos de teclado</h2>
              <button
                type="button"
                onClick={() => setShortcutsHelpOpen(false)}
                aria-label="Cerrar ayuda de atajos"
                className="flex size-8 items-center justify-center rounded-full hover:bg-muted"
              >
                <XIcon className="size-4" />
              </button>
            </div>
            <ul className="mt-4 grid gap-2 text-xs">
              {[
                ["/", "Enfocar buscador"],
                ["j / k", "Siguiente o anterior aviso"],
                ["Enter", "Abrir detalle del aviso"],
                ["s", "Guardar o quitar de guardados"],
                ["o", "Abrir postulación en nueva pestaña"],
                ["f", "Abrir filtros"],
                ["m", "Cambiar entre Lista y Mapa"],
                ["Esc", "Cerrar panel o modal"],
                ["?", "Mostrar u ocultar esta ayuda"],
              ].map(([keyLabel, desc]) => (
                <li key={keyLabel} className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{desc}</span>
                  <kbd className="rounded border border-black/[0.14] bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-foreground">
                    {keyLabel}
                  </kbd>
                </li>
              ))}
            </ul>
            <label htmlFor="shortcuts-enabled-checkbox" className="mt-4 flex cursor-pointer items-center justify-between border-t border-black/[0.08] pt-3 text-xs">
              <span className="font-medium text-foreground">Activar atajos de teclado</span>
              <input
                id="shortcuts-enabled-checkbox"
                name="shortcutsEnabled"
                type="checkbox"
                checked={shortcutsEnabled}
                onChange={(e) => {
                  const next = e.target.checked
                  setShortcutsEnabled(next)
                  try {
                    window.localStorage.setItem(SHORTCUTS_PREF_KEY, next ? "1" : "0")
                  } catch {}
                }}
                className="size-4 accent-foreground"
              />
            </label>
          </div>
        </div>
      )}
      {/* Bloque «Busca también en otros portales» (al final de /empleos y en búsquedas con 0–5 resultados) */}
      <OtherPortalsBlock
        cargo={query.trim() || undefined}
        ciudad={locationLabel || undefined}
        regionSlug={region || undefined}
        pagina="/empleos"
      />
    </div>
  )
}

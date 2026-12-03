"use client"

import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookmarkIcon,
  BriefcaseBusinessIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  FileTextIcon,
  FlagIcon,
  GlobeIcon,
  LayersIcon,
  MapPinIcon,
  MessageSquareIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { track } from "@/lib/analytics"
import { formatCLP } from "@/lib/format"
import type { CatalogContract, CatalogOffer, CatalogSchedule, ScamFlag, SearchProfile } from "@/lib/jobs/catalog-model"
import {
  catalogScheduleLabels,
  contractLabels,
  emptySearchProfile,
  jobStatusLabels,
  modalities,
  schedules,
  type JobStatus,
} from "@/lib/jobs/catalog-model"
import { directRoleMatch, salaryLabel } from "@/lib/jobs/catalog-normalize"
import { normalizeText } from "@/lib/jobs/match"
import { courseRecommendationsForMissing, matchesOffer, scoreJob } from "@/lib/jobs/search-ranking"
import { modalityLabels, type Modality } from "@/lib/jobs/types"
import { usePlatformStore } from "@/lib/platform/client-store"
import { programbiUrl } from "@/lib/programbi"
import { cn } from "@/lib/utils"

export interface JobCardOffer {
  id: string
  title: string
  company: string
  cargoSlug?: string
  ciuoCode?: string
  regionSlug?: string
  comuna?: string
  coverage?: string
  modality?: Modality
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
}

export interface JobSalaryReference {
  p50: number
  groupCode: string
  groupName: string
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

interface EmpleosHubStudioProps {
  initialTab: "chile" | "internacional"
  initialQuery: string
  initialRegion: string
  initialComuna: string
  initialModality: Modality | ""
  initialSchedule: CatalogSchedule | ""
  initialContract: CatalogContract | ""
  initialWeeklyHours: "" | "42" | "40"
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
}

const MODALITY_FILTER_LABELS: Record<Modality | "", string> = {
  "": "Todas",
  remoto: "Remoto",
  hibrido: "Híbrido",
  presencial: "Presencial",
}

const SCHEDULE_FILTER_LABELS: Record<CatalogSchedule | "", string> = {
  "": "Todas",
  completa: "Completa",
  parcial: "Parcial",
  turnos: "Turnos",
  "4x3": "Turnos 4x3",
  "7x7": "Turnos 7x7",
  practica: "Práctica",
}

const CHILE_CONTRACTS = ["", "indefinido", "plazo-fijo", "obra", "honorarios", "practica"] as const
type ChileContractFilter = (typeof CHILE_CONTRACTS)[number]

const CONTRACT_FILTER_LABELS: Record<ChileContractFilter, string> = {
  "": "Todos",
  indefinido: "Indefinido",
  "plazo-fijo": "Plazo fijo",
  obra: "Por obra o faena",
  honorarios: "Honorarios",
  practica: "Práctica",
}

const LEY_21561_OPTIONS = ["", "42", "40"] as const
const LEY_21561_LABELS: Record<(typeof LEY_21561_OPTIONS)[number], string> = {
  "": "Cualquier jornada",
  "42": "Hasta 42h (desde abr 2026)",
  "40": "Hasta 40h (desde abr 2028)",
}

const QUICK_ROLE_PILLS = [
  { label: "Analista de datos", query: "Analista de datos" },
  { label: "Desarrollador", query: "Desarrollador" },
  { label: "Ejecutivo comercial", query: "Ejecutivo comercial" },
  { label: "Contador", query: "Contador" },
  { label: "Soporte TI", query: "Soporte" },
  { label: "Enfermería", query: "Enfermero" },
]

const LOCAL_TRACKER_KEY = "miapoyo:empleos-tracker:v1"

function loadGuestCvProfile(): { skills: string[]; years: number | null; roles: string[] } | null {
  if (typeof window === "undefined") return null
  try {
    const draftRaw = window.sessionStorage.getItem("miapoyo:cv-borrador")
    if (draftRaw) {
      const parsed = JSON.parse(draftRaw) as { data?: { sections?: { skills?: { items?: { name?: string }[] } }; basics?: { headline?: string } } }
      const skillNames = parsed?.data?.sections?.skills?.items?.map((i) => i.name?.trim()).filter((x): x is string => Boolean(x)) ?? []
      const headline = parsed?.data?.basics?.headline?.trim()
      if (skillNames.length > 0 || headline) {
        return { skills: skillNames, years: null, roles: headline ? [headline] : [] }
      }
    }
    const jobsRaw = window.localStorage.getItem("miapoyo:busqueda-empleo:v1")
    if (jobsRaw) {
      const arr = JSON.parse(jobsRaw) as { profile?: { skills?: string[]; years?: number | null; roles?: string[] } }[]
      const first = Array.isArray(arr) ? arr[0]?.profile : undefined
      if (first && ((first.skills?.length ?? 0) > 0 || (first.roles?.length ?? 0) > 0)) {
        return { skills: first.skills ?? [], years: first.years ?? null, roles: first.roles ?? [] }
      }
    }
  } catch {
    // Almacenamiento no disponible o formato inesperado.
  }
  return null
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

function writeLocalTracker(next: Record<string, JobStatus>) {
  try {
    window.localStorage.setItem(LOCAL_TRACKER_KEY, JSON.stringify(next))
  } catch {
    // Almacenamiento lleno o bloqueado.
  }
}

function RegionPopoverPicker({
  regions,
  value,
  onChange,
}: {
  regions: { slug: string; name: string }[]
  value: string
  onChange: (slug: string) => void
}) {
  const id = useId()
  const searchId = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const currentLabel = value ? (regions.find((r) => r.slug === value)?.name ?? "Todo Chile") : "Todo Chile"
  const filteredRegions = useMemo(() => {
    const nq = normalizeText(search)
    if (!nq) return regions
    return regions.filter((r) => normalizeText(r.name).includes(nq))
  }, [regions, search])

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Región
      </label>
      <PopoverPrimitive.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setSearch("")
        }}
      >
        <PopoverPrimitive.Trigger asChild>
          <button
            id={id}
            type="button"
            className="group flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.12] bg-background px-3 text-left text-sm transition-all outline-none hover:border-foreground/40 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">{currentLabel}</span>
            </span>
            <ChevronDownIcon
              className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              inputRef.current?.focus()
            }}
            className="z-50 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-black/[0.1] bg-popover p-1.5 text-popover-foreground shadow-[0_20px_48px_-14px_rgb(0_0_0/0.22)]"
          >
            <div className="border-b border-black/[0.07] p-1.5">
              <label htmlFor={searchId} className="sr-only">
                Buscar región
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-black/[0.08] bg-muted/40 px-2.5">
                <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  ref={inputRef}
                  id={searchId}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar región..."
                  className="h-8 w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto p-1">
              {(!search || normalizeText("Todo Chile").includes(normalizeText(search))) && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("")
                    setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                    value === ""
                      ? "bg-[#121210] font-semibold text-white"
                      : "text-foreground hover:bg-muted/70",
                  )}
                >
                  <span>Todo Chile</span>
                  {value === "" && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                </button>
              )}
              {filteredRegions.map((r) => {
                const active = value === r.slug
                return (
                  <button
                    key={r.slug}
                    type="button"
                    onClick={() => {
                      onChange(r.slug)
                      setOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                      active
                        ? "bg-[#121210] font-semibold text-white"
                        : "text-foreground hover:bg-muted/70",
                    )}
                  >
                    <span className="truncate">{r.name}</span>
                    {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                )
              })}
              {filteredRegions.length === 0 && !normalizeText("Todo Chile").includes(normalizeText(search)) && (
                <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">Sin coincidencias</p>
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  )
}

function OptionPopoverPicker<T extends string>({
  label,
  value,
  options,
  labels,
  icon: Icon,
  onChange,
}: {
  label: string
  value: T
  options: readonly T[]
  labels: Record<T, string>
  icon: typeof LayersIcon
  onChange: (next: T) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild>
          <button
            id={id}
            type="button"
            className="group flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.12] bg-background px-3 text-left text-sm transition-all outline-none hover:border-foreground/40 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">{labels[value]}</span>
            </span>
            <ChevronDownIcon
              className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 w-56 overflow-hidden rounded-2xl border border-black/[0.1] bg-popover p-1.5 text-popover-foreground shadow-[0_20px_48px_-14px_rgb(0_0_0/0.22)]"
          >
            {options.map((opt) => {
              const active = value === opt
              return (
                <button
                  key={opt || "all"}
                  type="button"
                  onClick={() => {
                    onChange(opt)
                    setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                    active
                      ? "bg-[#121210] font-semibold text-white"
                      : "text-foreground hover:bg-muted/70",
                  )}
                >
                  <span>{labels[opt]}</span>
                  {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                </button>
              )
            })}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  )
}

function buildSearchUrl(state: {
  tab: "chile" | "internacional"
  q: string
  region: string
  comuna: string
  modalidad: Modality | ""
  jornada: CatalogSchedule | ""
  contrato: ChileContractFilter
  horas: "" | "42" | "40"
  inclusion: boolean
  sinExperiencia: boolean
  primerEmpleo: boolean
}) {
  const params = new URLSearchParams()
  if (state.tab === "internacional") params.set("tab", "internacional")
  if (state.q.trim()) params.set("q", state.q.trim())
  if (state.region) params.set("region", state.region)
  if (state.comuna.trim()) params.set("comuna", state.comuna.trim())
  if (state.modalidad) params.set("modalidad", state.modalidad)
  if (state.jornada) params.set("jornada", state.jornada)
  if (state.contrato) params.set("contrato", state.contrato)
  if (state.horas) params.set("horas", state.horas)
  if (state.inclusion) params.set("inclusion", "1")
  if (state.sinExperiencia) params.set("sinExperiencia", "1")
  if (state.primerEmpleo) params.set("primerEmpleo", "1")
  const qs = params.toString()
  return "/empleos" + (qs ? "?" + qs : "") + "#buscar"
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
  aggregation,
  sources,
  hasSourceError,
}: EmpleosHubStudioProps) {
  const router = useRouter()
  const queryInputId = useId()
  const comunaInputId = useId()
  const platform = usePlatformStore()

  const [tab, setTab] = useState<"chile" | "internacional">(initialTab)
  const [query, setQuery] = useState(initialQuery)
  const [region, setRegion] = useState(initialRegion)
  const [comuna, setComuna] = useState(initialComuna)
  const [modalidad, setModalidad] = useState<Modality | "">(initialModality)
  const [jornada, setJornada] = useState<CatalogSchedule | "">(initialSchedule)
  const [contrato, setContrato] = useState<ChileContractFilter>(
    CHILE_CONTRACTS.includes(initialContract as ChileContractFilter) ? (initialContract as ChileContractFilter) : "",
  )
  const [horas, setHoras] = useState<"" | "42" | "40">(initialWeeklyHours)
  const [inclusion, setInclusion] = useState(initialInclusion)
  const [sinExperiencia, setSinExperiencia] = useState(initialNoExperience)
  const [primerEmpleo, setPrimerEmpleo] = useState(initialFirstJob)
  const [visibleLimit, setVisibleLimit] = useState(12)

  const [tracker, setTracker] = useState<Record<string, JobStatus>>({})
  const [guestCv, setGuestCv] = useState<{ skills: string[]; years: number | null; roles: string[] } | null>(null)
  const [reportingOfferId, setReportingOfferId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState<"estafa" | "sueldo-falso" | "cerrado" | "discriminacion" | "otro">("estafa")
  const [reportDetails, setReportDetails] = useState("")
  const [reportStatus, setReportStatus] = useState<Record<string, string>>({})

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setTracker(readLocalTracker())
      setGuestCv(loadGuestCvProfile())
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const regionNames = useMemo(() => new Map(regions.map((r) => [r.slug, r.name])), [regions])
  const cargoNames = useMemo(() => new Map(cargosIndex.map((c) => [c.slug, c.name])), [cargosIndex])

  const chileOffers = useMemo(
    () => offers.filter((o) => !o.isInternationalRemote && o.source.id !== "jobicy"),
    [offers],
  )
  const internationalOffers = useMemo(
    () => offers.filter((o) => o.isInternationalRemote || o.source.id === "jobicy"),
    [offers],
  )

  const chileCount = chileOffers.length
  const chileSourceBreakdown = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>()
    for (const o of chileOffers) {
      const existing = counts.get(o.source.id)
      if (existing) existing.count += 1
      else counts.set(o.source.id, { id: o.source.id, name: o.source.name, count: 1 })
    }
    return [...counts.values()]
  }, [chileOffers])
  const chileSourceCount = chileSourceBreakdown.length

  const activePool = tab === "chile" ? chileOffers : internationalOffers

  const availableComunas = useMemo(() => {
    const set = new Set<string>()
    for (const o of chileOffers) {
      if (o.comuna && (!region || o.regionSlug === region)) set.add(o.comuna)
    }
    return [...set].sort((a, b) => a.localeCompare(b, "es"))
  }, [chileOffers, region])

  const filtered = Boolean(
    query.trim() ||
      region ||
      comuna.trim() ||
      modalidad ||
      jornada ||
      contrato ||
      horas ||
      inclusion ||
      sinExperiencia ||
      primerEmpleo,
  )

  const matchedCargos = useMemo(() => {
    const nq = normalizeText(query.trim())
    if (!nq) return []
    return cargosIndex.filter(
      (c) => directRoleMatch(c.name, c.slug, query) || c.synonyms.some((term) => normalizeText(term) === nq),
    )
  }, [cargosIndex, query])

  const results = useMemo(() => {
    const slugSet = new Set(matchedCargos.map((c) => c.slug))
    const qNorm = normalizeText(query.trim())
    const comunaNorm = normalizeText(comuna.trim())
    const maxHours = horas ? Number(horas) : null

    return activePool.filter((offer) => {
      if (offer.availability === "closed") return false
      if (tab === "chile") {
        if (region && offer.regionSlug !== region && offer.modality !== "remoto") return false
        if (comunaNorm && normalizeText(offer.comuna ?? "") !== comunaNorm) return false
        if (modalidad && offer.modality !== modalidad) return false
        if (jornada && offer.schedule !== jornada) return false
        if (contrato && offer.contract !== contrato) return false
        if (maxHours !== null && (offer.weeklyHours === undefined || offer.weeklyHours > maxHours)) return false
        if (inclusion && !offer.inclusionLaw21015) return false
        if (sinExperiencia && !offer.noExperience) return false
        if (primerEmpleo && !offer.firstJob) return false
      }
      if (!qNorm) return true
      if (offer.cargoSlug && slugSet.has(offer.cargoSlug)) return true
      return matchesOffer(offer as unknown as CatalogOffer, query.trim())
    })
  }, [activePool, tab, region, comuna, modalidad, jornada, contrato, horas, inclusion, sinExperiencia, primerEmpleo, query, matchedCargos])

  const liveCounts = useMemo(() => {
    return {
      inclusion: chileOffers.filter((o) => o.inclusionLaw21015).length,
      noExperience: chileOffers.filter((o) => o.noExperience).length,
      firstJob: chileOffers.filter((o) => o.firstJob).length,
      ley42: chileOffers.filter((o) => o.weeklyHours !== undefined && o.weeklyHours <= 42).length,
      ley40: chileOffers.filter((o) => o.weeklyHours !== undefined && o.weeklyHours <= 40).length,
    }
  }, [chileOffers])

  const browserProfile: SearchProfile | null = useMemo(() => {
    const skills = platform.resumeSummary.extractedSkills.length > 0
      ? platform.resumeSummary.extractedSkills
      : (guestCv?.skills ?? [])
    const years = platform.resumeSummary.extractedYears ?? guestCv?.years ?? null
    const roles = guestCv?.roles ?? []
    if (skills.length === 0 && roles.length === 0 && years === null) return null
    return {
      ...emptySearchProfile(),
      roles,
      skills,
      years,
      region,
    }
  }, [platform.resumeSummary, guestCv, region])

  function applyFilters(next: {
    tab?: "chile" | "internacional"
    q?: string
    region?: string
    comuna?: string
    modalidad?: Modality | ""
    jornada?: CatalogSchedule | ""
    contrato?: ChileContractFilter
    horas?: "" | "42" | "40"
    inclusion?: boolean
    sinExperiencia?: boolean
    primerEmpleo?: boolean
  }) {
    const nextState = {
      tab: next.tab ?? tab,
      q: next.q !== undefined ? next.q : query,
      region: next.region !== undefined ? next.region : region,
      comuna: next.comuna !== undefined ? next.comuna : comuna,
      modalidad: next.modalidad !== undefined ? next.modalidad : modalidad,
      jornada: next.jornada !== undefined ? next.jornada : jornada,
      contrato: next.contrato !== undefined ? next.contrato : contrato,
      horas: next.horas !== undefined ? next.horas : horas,
      inclusion: next.inclusion !== undefined ? next.inclusion : inclusion,
      sinExperiencia: next.sinExperiencia !== undefined ? next.sinExperiencia : sinExperiencia,
      primerEmpleo: next.primerEmpleo !== undefined ? next.primerEmpleo : primerEmpleo,
    }
    setTab(nextState.tab)
    setQuery(nextState.q)
    setRegion(nextState.region)
    setComuna(nextState.comuna)
    setModalidad(nextState.modalidad)
    setJornada(nextState.jornada)
    setContrato(nextState.contrato)
    setHoras(nextState.horas)
    setInclusion(nextState.inclusion)
    setSinExperiencia(nextState.sinExperiencia)
    setPrimerEmpleo(nextState.primerEmpleo)
    setVisibleLimit(12)
    router.push(buildSearchUrl(nextState), { scroll: false })
  }

  function handleWiden() {
    applyFilters({
      q: "",
      region: "",
      comuna: "",
      modalidad: "",
      jornada: "",
      contrato: "",
      horas: "",
      inclusion: false,
      sinExperiencia: false,
      primerEmpleo: false,
    })
  }

  function handleReset() {
    handleWiden()
  }

  function resolveSalaryReference(offer: JobCardOffer): JobSalaryReference | null {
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
  }

  function handleTrackStatus(offerId: string, status: JobStatus) {
    const next = { ...tracker, [offerId]: status }
    setTracker(next)
    writeLocalTracker(next)
    track("job_save", { status })
  }

  async function handleSubmitReport(offerId: string) {
    try {
      const res = await fetch("/api/empleos/reportar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId, reason: reportReason, details: reportDetails }),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      setReportStatus((prev) => ({
        ...prev,
        [offerId]: data.message ?? (res.ok ? "Reporte enviado." : "No pudimos enviar el reporte."),
      }))
      if (res.ok) {
        setReportingOfferId(null)
        setReportDetails("")
      }
    } catch {
      setReportStatus((prev) => ({ ...prev, [offerId]: "Error de conexión al enviar el reporte." }))
    }
  }

  const displayedResults = results.slice(0, visibleLimit)

  return (
    <div className="space-y-8">
      {/* Pestañas de cobertura + indicador honesto */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Cobertura de ofertas" className="inline-flex rounded-full border border-black/[0.1] bg-[#FAFAFA] p-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "chile"}
            onClick={() => applyFilters({ tab: "chile" })}
            className={cn(
              "min-h-10 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm",
              tab === "chile" ? "bg-[#121210] text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Empleos en Chile ({chileCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "internacional"}
            onClick={() => applyFilters({ tab: "internacional" })}
            className={cn(
              "min-h-10 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm",
              tab === "internacional" ? "bg-[#121210] text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Remoto internacional (inglés) ({internationalOffers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {chileCount < 200 && (
            <span className="inline-flex items-center rounded-full border border-black/[0.15] bg-[#121210] px-2.5 py-0.5 text-[0.6875rem] font-semibold text-white">
              Beta
            </span>
          )}
          <span className="font-medium text-foreground">
            {chileCount} avisos vigentes en Chile de {chileSourceCount} fuentes
          </span>
          {chileCount < 200 && chileSourceBreakdown.length > 0 && (
            <span>
              ({chileSourceBreakdown.map((s) => `${s.name}: ${s.count}`).join(" · ")})
            </span>
          )}
        </div>
      </div>

      {/* Barra de búsqueda editorial interactiva (oculta SearchDock cuando está visible) */}
      <form
        data-cta-anchor
        action="/empleos"
        method="get"
        role="search"
        aria-label="Buscar empleos"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters({})
        }}
        className="rounded-[1.5rem] border border-black/[0.09] bg-[#FAFAFA] p-4 shadow-[0_14px_38px_-24px_rgb(0_0_0/0.14)] sm:p-6"
      >
        <input type="hidden" name="tab" value={tab} />
        <input type="hidden" name="region" value={region || "todas"} />
        <input type="hidden" name="modalidad" value={modalidad} />
        <input type="hidden" name="jornada" value={jornada} />

        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-[2fr_1.15fr_0.95fr_0.95fr_auto] lg:items-end">
          <div className="grid gap-1.5">
            <label htmlFor={queryInputId} className="text-xs font-medium text-muted-foreground">
              Cargo, herramienta o palabra clave
            </label>
            <div className="relative flex h-11 items-center rounded-xl border border-black/[0.12] bg-background transition-all focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/15">
              <SearchIcon className="ml-3.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id={queryInputId}
                name="q"
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setVisibleLimit(12)
                }}
                placeholder="Ej. Analista de datos, React, Ejecutivo..."
                className="h-full w-full bg-transparent px-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => applyFilters({ q: "" })}
                  aria-label="Limpiar texto de búsqueda"
                  className="mr-2 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {tab === "chile" ? (
            <>
              <RegionPopoverPicker
                regions={regions}
                value={region}
                onChange={(nextRegion) => applyFilters({ region: nextRegion, comuna: "" })}
              />

              <OptionPopoverPicker
                label="Modalidad"
                value={modalidad}
                options={["", ...modalities] as const}
                labels={MODALITY_FILTER_LABELS}
                icon={LayersIcon}
                onChange={(nextModality) => applyFilters({ modalidad: nextModality })}
              />

              <OptionPopoverPicker
                label="Jornada"
                value={jornada}
                options={["", ...schedules] as const}
                labels={SCHEDULE_FILTER_LABELS}
                icon={ClockIcon}
                onChange={(nextSchedule) => applyFilters({ jornada: nextSchedule })}
              />
            </>
          ) : (
            <div className="flex items-center text-xs text-muted-foreground md:col-span-2 lg:col-span-3">
              <span>Avisos remotos internacionales en inglés de Jobicy con postulación directa desde Chile.</span>
            </div>
          )}

          <button
            type="submit"
            data-track="search_submit"
            data-section="empleos-hub"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#121210] px-5 text-sm font-medium text-white transition-colors hover:bg-[#121210]/85 md:col-span-2 lg:col-span-1"
          >
            <span>Buscar</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Filtros específicos de Chile: comuna, contrato, Ley 21.561, Ley 21.015, sin experiencia, primer empleo */}
        {tab === "chile" && (
          <div className="mt-4 grid gap-3 border-t border-black/[0.07] pt-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="grid gap-1.5">
              <label htmlFor={comunaInputId} className="text-xs font-medium text-muted-foreground">
                Comuna
              </label>
              <input
                id={comunaInputId}
                list="empleos-comunas-list"
                type="text"
                value={comuna}
                onChange={(e) => applyFilters({ comuna: e.target.value })}
                placeholder="Todas las comunas"
                className="h-11 w-full rounded-xl border border-black/[0.12] bg-background px-3 text-sm text-foreground outline-none focus:border-foreground"
              />
              <datalist id="empleos-comunas-list">
                {availableComunas.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <OptionPopoverPicker
              label="Contrato"
              value={contrato}
              options={CHILE_CONTRACTS}
              labels={CONTRACT_FILTER_LABELS}
              icon={FileTextIcon}
              onChange={(nextContract) => applyFilters({ contrato: nextContract })}
            />

            <OptionPopoverPicker
              label="Ley 21.561 (40 horas)"
              value={horas}
              options={LEY_21561_OPTIONS}
              labels={LEY_21561_LABELS}
              icon={ClockIcon}
              onChange={(nextHoras) => applyFilters({ horas: nextHoras })}
            />
          </div>
        )}

        {/* Píldoras rápidas + filtros booleanos con conteo en vivo */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-black/[0.07] pt-3.5">
          {tab === "chile" && (
            <>
              <button
                type="button"
                aria-pressed={inclusion}
                onClick={() => applyFilters({ inclusion: !inclusion })}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  inclusion
                    ? "border-[#121210] bg-[#121210] text-white"
                    : "border-black/[0.12] bg-background text-foreground hover:border-foreground/40",
                )}
              >
                Inclusión Ley 21.015 ({liveCounts.inclusion})
              </button>
              <button
                type="button"
                aria-pressed={sinExperiencia}
                onClick={() => applyFilters({ sinExperiencia: !sinExperiencia })}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  sinExperiencia
                    ? "border-[#121210] bg-[#121210] text-white"
                    : "border-black/[0.12] bg-background text-foreground hover:border-foreground/40",
                )}
              >
                Sin experiencia ({liveCounts.noExperience})
              </button>
              <button
                type="button"
                aria-pressed={primerEmpleo}
                onClick={() => applyFilters({ primerEmpleo: !primerEmpleo })}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  primerEmpleo
                    ? "border-[#121210] bg-[#121210] text-white"
                    : "border-black/[0.12] bg-background text-foreground hover:border-foreground/40",
                )}
              >
                Primer empleo ({liveCounts.firstJob})
              </button>
              <span className="mx-1 h-4 w-px bg-black/[0.1]" aria-hidden="true" />
            </>
          )}

          <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
            Cargos frecuentes:
          </span>
          {QUICK_ROLE_PILLS.map((pill) => {
            const active = normalizeText(query) === normalizeText(pill.query)
            return (
              <button
                key={pill.label}
                type="button"
                aria-pressed={active}
                onClick={() => applyFilters({ q: active ? "" : pill.query })}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  active
                    ? "border-[#121210] bg-[#121210] text-white"
                    : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                )}
              >
                {pill.label}
              </button>
            )
          })}
          {filtered && (
            <button
              type="button"
              onClick={handleReset}
              className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <RotateCcwIcon className="size-3" aria-hidden="true" />
              Limpiar filtros
            </button>
          )}
        </div>
      </form>

      {/* Avisos de estado de catálogo */}
      <div className="space-y-5" aria-live="polite">
        {hasSourceError && (
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-4 py-2.5 text-xs text-muted-foreground">
            Algunas fuentes externas no respondieron recién; intenta actualizar en unos minutos.
          </div>
        )}

        {results.length > 0 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                <strong className="font-semibold text-foreground tabular-nums">{results.length}</strong>{" "}
                {results.length === 1 ? "aviso disponible" : "avisos disponibles"}{" "}
                {filtered ? "con los filtros actuales" : tab === "chile" ? "en Chile" : "en remoto internacional"}
                {results.length > visibleLimit ? ` (mostrando ${visibleLimit}).` : "."}
              </p>
              <Link
                href="/curriculum"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline decoration-black/25 underline-offset-4 hover:decoration-foreground"
              >
                {browserProfile ? "Calce calculado con tu CV del navegador" : "Carga tu CV para ver calce en vivo"}
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <ul className="grid gap-4 lg:grid-cols-2">
              {displayedResults.map((offer) => {
                const salaryRef = resolveSalaryReference(offer)
                const locationText = [
                  offer.coverage,
                  offer.comuna,
                  offer.regionSlug ? regionNames.get(offer.regionSlug) : undefined,
                ]
                  .filter(Boolean)
                  .join(" · ")
                const hasDeclaredSalary = Boolean(offer.salary)
                const match = browserProfile
                  ? scoreJob(browserProfile, offer as unknown as CatalogOffer)
                  : null
                const gapCourses = match ? courseRecommendationsForMissing(match.missing) : []
                const savedStatus = tracker[offer.id]
                const isReporting = reportingOfferId === offer.id

                return (
                  <li
                    key={offer.id}
                    className="group flex min-w-0 flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/25"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base leading-snug font-semibold text-foreground wrap-anywhere">
                            {offer.fullDescriptionAllowed ? (
                              <Link
                                href={`/empleos/aviso/${encodeURIComponent(offer.id)}`}
                                className="hover:underline underline-offset-4"
                              >
                                {offer.title}
                              </Link>
                            ) : (
                              offer.title
                            )}
                          </h3>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            {offer.employerSlug ? (
                              <Link
                                href={`/empresas/${offer.employerSlug}`}
                                className="font-medium text-foreground/85 underline-offset-2 hover:underline"
                              >
                                {offer.company || "Empresa publicada en el aviso"}
                              </Link>
                            ) : (
                              <span className="font-medium text-foreground/85">
                                {offer.company || "Empresa publicada en el aviso"}
                              </span>
                            )}
                            {locationText && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{locationText}</span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {offer.verifiedEmployer && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#121210] px-2.5 py-0.5 text-[0.6875rem] font-medium text-white">
                              <ShieldCheckIcon className="size-3" aria-hidden="true" />
                              Empresa verificada
                            </span>
                          )}
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium",
                              offer.availability === "unknown"
                                ? "border-black/[0.09] bg-muted/50 text-muted-foreground"
                                : "border-emerald-800/15 bg-emerald-50 text-emerald-900",
                            )}
                          >
                            {offer.availability === "unknown" ? "Vigencia por confirmar" : "Aviso vigente"}
                          </span>
                        </div>
                      </div>

                      {/* Advertencia de riesgo medio si aplica */}
                      {offer.scamFlags && offer.scamFlags.length > 0 && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                          <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                          <span>{offer.scamFlags[0].message}</span>
                        </div>
                      )}

                      {/* Chips de modalidad, jornada, contrato, leyes y habilidades */}
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {offer.modality && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] font-medium text-foreground">
                            {modalityLabels[offer.modality]}
                          </span>
                        )}
                        {offer.schedule && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] font-medium text-muted-foreground">
                            {catalogScheduleLabels[offer.schedule]}
                          </span>
                        )}
                        {offer.contract && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] text-muted-foreground">
                            {contractLabels[offer.contract]}
                          </span>
                        )}
                        {offer.weeklyHours && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] text-muted-foreground">
                            {offer.weeklyHours}h sem.
                          </span>
                        )}
                        {offer.inclusionLaw21015 && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] text-foreground">
                            Ley 21.015
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-lg border border-black/[0.06] bg-background px-2 py-1 text-[0.6875rem] text-muted-foreground">
                          <GlobeIcon className="size-3" aria-hidden="true" />
                          {offer.language === "en" ? "Inglés" : "Español"}
                        </span>
                        {offer.skills.slice(0, 3).map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center rounded-lg border border-black/[0.06] bg-background px-2 py-1 text-[0.6875rem] text-muted-foreground"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>

                      {/* Bloque salarial: declarado por la empresa + sello referencia INE */}
                      <div className="mt-4 space-y-2 rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">Sueldo del aviso:</span>
                          <span
                            className={cn(
                              "font-medium tabular-nums",
                              hasDeclaredSalary ? "text-foreground" : "text-muted-foreground",
                            )}
                          >
                            {salaryLabel(offer.salary)}
                          </span>
                        </div>

                        {salaryRef && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#121210]/15 bg-[#121210] px-2.5 py-0.5 text-[0.6875rem] font-medium text-white tabular-nums">
                              <ShieldCheckIcon className="size-3 shrink-0" aria-hidden="true" />
                              Referencia grupo INE (no declarada por empresa): {formatCLP(salaryRef.p50)} líquidos
                            </span>
                            {salaryRef.cargoSlug ? (
                              <Link
                                href={`/sueldos/${salaryRef.cargoSlug}`}
                                className="text-[0.6875rem] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                              >
                                Ficha {salaryRef.regionLabel}
                              </Link>
                            ) : (
                              <span className="text-[0.6875rem] text-muted-foreground">{salaryRef.groupName}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Calce con CV del navegador + brecha ProgramBI */}
                      {match && (
                        <div className="mt-3 space-y-2 rounded-xl border border-black/[0.08] bg-background p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                              <SparklesIcon className="size-3.5" aria-hidden="true" />
                              {match.partial ? "Calce parcial con tu CV" : `Calce ${match.score}% con tu CV`}
                            </span>
                          </div>
                          {match.pros.length > 0 && (
                            <ul className="space-y-0.5 text-emerald-900">
                              {match.pros.slice(0, 3).map((pro) => (
                                <li key={pro}>+ {pro}</li>
                              ))}
                            </ul>
                          )}
                          {match.cons.length > 0 && (
                            <ul className="space-y-0.5 text-muted-foreground">
                              {match.cons.slice(0, 3).map((con) => (
                                <li key={con}>- {con}</li>
                              ))}
                            </ul>
                          )}
                          {gapCourses.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.06] pt-2">
                              <span className="text-muted-foreground">Cierra brecha:</span>
                              {gapCourses.map((course) => (
                                <a
                                  key={course.id}
                                  href={programbiUrl("empleos-brecha", course.path, course.id)}
                                  target="_blank"
                                  rel="noopener"
                                  onClick={() => track("job_course_click", { course: course.id })}
                                  className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2 hover:no-underline"
                                >
                                  <span>{course.title} en ProgramBI</span>
                                  <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Proveniencia visible */}
                      <div className="mt-3 space-y-1 text-[0.6875rem] text-muted-foreground">
                        <p>
                          Fuente:{" "}
                          <a
                            href={offer.source.terms}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-foreground underline underline-offset-2"
                          >
                            {offer.source.name}
                          </a>
                          {" · "}Publicado: {offer.datePosted}
                          {offer.lastVerifiedAt ? ` · Verificado: ${offer.lastVerifiedAt.slice(0, 10)}` : ""}
                        </p>
                        {offer.alsoPublishedOn && offer.alsoPublishedOn.length > 0 && (
                          <p>
                            También publicado en:{" "}
                            {offer.alsoPublishedOn.map((alt, i) => (
                              <span key={`${alt.id}-${alt.url}`}>
                                {i > 0 ? ", " : ""}
                                <a
                                  href={alt.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline underline-offset-2"
                                >
                                  {alt.name}
                                </a>
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Pie de acciones + tracker local + reportar */}
                    <div className="mt-4 space-y-2 border-t border-black/[0.07] pt-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href={offer.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => track("job_apply_click", { source: offer.source.id })}
                            className="inline-flex min-h-9 items-center gap-1 font-medium text-foreground underline decoration-black/25 underline-offset-4 hover:decoration-foreground"
                          >
                            <span>Postular en {offer.source.name}</span>
                            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                          </a>

                          {offer.fullDescriptionAllowed && (
                            <Link
                              href={`/empleos/aviso/${encodeURIComponent(offer.id)}`}
                              className="inline-flex min-h-9 items-center font-medium text-muted-foreground hover:text-foreground"
                            >
                              Ver ficha
                            </Link>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/asistente?modo=entrevista&cargo=${encodeURIComponent(offer.title)}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/[0.12] bg-background px-3 font-medium text-foreground hover:border-foreground"
                          >
                            <MessageSquareIcon className="size-3" aria-hidden="true" />
                            <span>Preparar entrevista</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleTrackStatus(offer.id, savedStatus === "guardada" ? "postule" : "guardada")}
                            className={cn(
                              "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 font-medium transition-colors",
                              savedStatus
                                ? "border-[#121210] bg-[#121210] text-white"
                                : "border-black/[0.12] bg-background text-foreground hover:border-foreground",
                            )}
                          >
                            <BookmarkIcon className="size-3" aria-hidden="true" />
                            <span>{savedStatus ? jobStatusLabels[savedStatus] : "Guardar"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setReportingOfferId(isReporting ? null : offer.id)}
                            aria-label={`Reportar aviso ${offer.title}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/[0.1] px-2.5 text-muted-foreground hover:border-foreground hover:text-foreground"
                          >
                            <FlagIcon className="size-3" aria-hidden="true" />
                            <span>Reportar aviso</span>
                          </button>
                        </div>
                      </div>

                      {reportStatus[offer.id] && (
                        <p className="text-xs font-medium text-foreground">{reportStatus[offer.id]}</p>
                      )}

                      {isReporting && (
                        <div className="mt-2 space-y-2 rounded-xl border border-black/[0.1] bg-[#FAFAFA] p-3">
                          <div className="flex flex-wrap gap-2">
                            <select
                              aria-label="Motivo del reporte"
                              value={reportReason}
                              onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
                              className="h-9 rounded-lg border border-black/[0.12] bg-background px-2 text-xs text-foreground"
                            >
                              <option value="estafa">Posible estafa o solicitud de pago</option>
                              <option value="sueldo-falso">Sueldo engañoso</option>
                              <option value="cerrado">Aviso cerrado o vencido</option>
                              <option value="discriminacion">Contenido discriminatorio</option>
                              <option value="otro">Otro motivo</option>
                            </select>
                            <input
                              type="text"
                              maxLength={300}
                              value={reportDetails}
                              onChange={(e) => setReportDetails(e.target.value)}
                              placeholder="Detalle breve (opcional)"
                              className="h-9 flex-1 rounded-lg border border-black/[0.12] bg-background px-2.5 text-xs text-foreground"
                            />
                            <button
                              type="button"
                              onClick={() => handleSubmitReport(offer.id)}
                              className="h-9 rounded-lg bg-[#121210] px-3 text-xs font-medium text-white"
                            >
                              Enviar reporte
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>

            {results.length > visibleLimit && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 12)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-black/[0.12] bg-background px-5 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-[#FAFAFA]"
                >
                  Mostrar más avisos ({results.length - visibleLimit} restantes)
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-[1.5rem] border border-dashed border-black/[0.16] bg-[#FAFAFA] px-6 py-10 text-center">
            <BriefcaseBusinessIcon className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-semibold text-foreground">
              {filtered
                ? "Sin avisos con esos filtros"
                : tab === "chile"
                  ? "Aún no hay avisos locales publicados para estos criterios"
                  : "No hay avisos internacionales disponibles en este momento"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
              Fuentes consultadas: {sources.map((s) => `${s.name} (${s.state === "ok" ? "activa" : "sin respuesta"})`).join(", ")}.
              Puedes ampliar región o modalidad, activar una alerta o publicar una vacante gratis.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {filtered && (
                <button
                  type="button"
                  onClick={handleWiden}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-black/[0.14] bg-background px-5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                >
                  Ampliar región y modalidad
                </button>
              )}
              <Link
                href="/alertas"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-xs font-medium text-white transition-colors hover:bg-[#121210]/85"
              >
                Crear alerta
              </Link>
              <Link
                href="/empleos/publicar"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
              >
                Publicar aviso gratis
              </Link>
              <Link
                href="/sueldos"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
              >
                Ver sueldos INE
              </Link>
            </div>
          </div>
        )}

        {/* Cruces publicados por cargo y región (aggregation) */}
        {!filtered && aggregation.length > 0 && (
          <div className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">Ofertas por cargo y región</h3>
              <span className="text-xs text-muted-foreground">Páginas activas del catálogo</span>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {aggregation.slice(0, 15).map((item) => {
                const cName = cargoNames.get(item.cargoSlug) ?? item.cargoSlug
                const rName = regionNames.get(item.regionSlug) ?? item.regionSlug
                return (
                  <li key={`${item.cargoSlug}/${item.regionSlug}`}>
                    <Link
                      href={`/empleos/${item.cargoSlug}/${item.regionSlug}`}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-black/[0.07] bg-[#FAFAFA] px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-background"
                    >
                      <span className="truncate">
                        {cName} en {rName}
                      </span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">{item.count}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {/* Bloque contextual del cargo buscado */}
        {filtered && (
          <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-6">
            <h3 className="text-sm font-semibold text-foreground">
              {query.trim() ? `Referencias oficiales para «${query.trim()}»` : "Referencias oficiales con estos filtros"}
            </h3>
            {matchedCargos.length > 0 ? (
              <ul className="mt-3 divide-y divide-black/[0.06]">
                {matchedCargos.slice(0, 4).map((c) => {
                  const ref = salaryMap.byCargoSlug[c.slug]
                  return (
                    <li key={c.slug} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-foreground">{c.name}</span>
                        {ref && (
                          <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                            Mediana grupo INE: {formatCLP(ref.p50)} líquidos ({ref.regionLabel})
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <Link
                          href={`/sueldos/${c.slug}`}
                          className="inline-flex min-h-9 items-center font-medium text-foreground underline underline-offset-4 hover:no-underline"
                        >
                          Ver ficha salarial
                        </Link>
                        <Link
                          href="/registro?seguir=%2Fapp%2Fempleos"
                          className="inline-flex min-h-9 items-center rounded-full border border-black/[0.12] bg-background px-3 font-medium text-foreground hover:border-foreground"
                        >
                          Activar radar
                        </Link>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                No encontramos ese término exacto en los 40 cargos base. Revisa el{" "}
                <Link href="/sueldos" className="font-medium text-foreground underline underline-offset-4">
                  explorador de sueldos INE
                </Link>{" "}
                o{" "}
                <Link
                  href="/registro?seguir=%2Fapp%2Fempleos"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  configura un radar personalizado en tu cuenta
                </Link>
                .
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

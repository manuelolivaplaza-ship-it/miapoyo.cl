"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseBusinessIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  LayersIcon,
  MapPinIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useId, useMemo, useRef, useState } from "react"
import { formatCLP } from "@/lib/format"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { modalities, schedules } from "@/lib/jobs/catalog-model"
import { directRoleMatch, salaryLabel } from "@/lib/jobs/catalog-normalize"
import { normalizeText } from "@/lib/jobs/match"
import { searchPublicOffers } from "@/lib/jobs/search-ranking"
import { modalityLabels, scheduleLabels, type Modality, type Schedule } from "@/lib/jobs/types"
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
  schedule?: Schedule
  contract?: "contrato" | "freelance" | "temporal"
  salary?: CatalogOffer["salary"]
  minYears?: number
  seniority?: "inicial" | "intermedia" | "avanzada"
  skills: string[]
  availability?: "active" | "closed" | "unknown"
  datePosted: string
  source: { id: string; name: string; terms: string; aggregates: boolean }
  url: string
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

interface EmpleosHubStudioProps {
  initialQuery: string
  initialRegion: string
  initialModality: Modality | ""
  initialSchedule: Schedule | ""
  regions: { slug: string; name: string }[]
  offers: JobCardOffer[]
  salaryMap: JobSalaryMap
  cargosIndex: JobCargoIndexItem[]
  aggregation: JobAggregateItem[]
  hasSourceError: boolean
  onlyRemote: boolean
}

const MODALITY_FILTER_LABELS: Record<Modality | "", string> = {
  "": "Todas",
  remoto: "Remoto",
  hibrido: "Híbrido",
  presencial: "Presencial",
}

const SCHEDULE_FILTER_LABELS: Record<Schedule | "", string> = {
  "": "Todas",
  completa: "Completa",
  parcial: "Parcial",
  turnos: "Turnos",
  practica: "Práctica",
}

const QUICK_ROLE_PILLS = [
  { label: "Analista de datos", query: "Analista de datos" },
  { label: "Desarrollador", query: "Desarrollador" },
  { label: "Ejecutivo comercial", query: "Ejecutivo comercial" },
  { label: "Contador", query: "Contador" },
  { label: "Soporte TI", query: "Soporte" },
  { label: "Enfermería", query: "Enfermero" },
]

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
            className="z-50 w-48 overflow-hidden rounded-2xl border border-black/[0.1] bg-popover p-1.5 text-popover-foreground shadow-[0_20px_48px_-14px_rgb(0_0_0/0.22)]"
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

function buildSearchUrl(q: string, region: string, modalidad: Modality | "", jornada: Schedule | "") {
  const params = new URLSearchParams()
  if (q.trim()) params.set("q", q.trim())
  if (region) params.set("region", region)
  if (modalidad) params.set("modalidad", modalidad)
  if (jornada) params.set("jornada", jornada)
  const qs = params.toString()
  return "/empleos" + (qs ? "?" + qs : "") + "#buscar"
}

export function EmpleosHubStudio({
  initialQuery,
  initialRegion,
  initialModality,
  initialSchedule,
  regions,
  offers,
  salaryMap,
  cargosIndex,
  aggregation,
  hasSourceError,
  onlyRemote,
}: EmpleosHubStudioProps) {
  const router = useRouter()
  const queryInputId = useId()

  const [query, setQuery] = useState(initialQuery)
  const [region, setRegion] = useState(initialRegion)
  const [modalidad, setModalidad] = useState<Modality | "">(initialModality)
  const [jornada, setJornada] = useState<Schedule | "">(initialSchedule)
  const [visibleLimit, setVisibleLimit] = useState(12)

  const regionNames = useMemo(() => new Map(regions.map((r) => [r.slug, r.name])), [regions])
  const cargoNames = useMemo(() => new Map(cargosIndex.map((c) => [c.slug, c.name])), [cargosIndex])

  const filtered = Boolean(query.trim() || region || modalidad || jornada)

  const matchedCargos = useMemo(() => {
    const nq = normalizeText(query.trim())
    if (!nq) return []
    return cargosIndex.filter(
      (c) => directRoleMatch(c.name, c.slug, query) || c.synonyms.some((term) => normalizeText(term) === nq),
    )
  }, [cargosIndex, query])

  const results = useMemo(() => {
    const slugSet = new Set(matchedCargos.map((c) => c.slug))
    return searchPublicOffers(
      offers as unknown as CatalogOffer[],
      query.trim(),
      region,
      modalidad || undefined,
      jornada || undefined,
      slugSet,
    ) as unknown as JobCardOffer[]
  }, [offers, query, region, modalidad, jornada, matchedCargos])

  function applyFilters(next: {
    q?: string
    region?: string
    modalidad?: Modality | ""
    jornada?: Schedule | ""
  }) {
    const nextQ = next.q !== undefined ? next.q : query
    const nextRegion = next.region !== undefined ? next.region : region
    const nextModality = next.modalidad !== undefined ? next.modalidad : modalidad
    const nextSchedule = next.jornada !== undefined ? next.jornada : jornada
    setQuery(nextQ)
    setRegion(nextRegion)
    setModalidad(nextModality)
    setJornada(nextSchedule)
    setVisibleLimit(12)
    router.push(buildSearchUrl(nextQ, nextRegion, nextModality, nextSchedule), { scroll: false })
  }

  function handleWiden() {
    const dropModality = Boolean(modalidad && modalidad !== "remoto")
    applyFilters({
      q: "",
      region: dropModality ? region : "",
      modalidad: dropModality ? "" : modalidad,
      jornada: "",
    })
  }

  function handleReset() {
    applyFilters({ q: "", region: "", modalidad: "", jornada: "" })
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

  const displayedResults = results.slice(0, visibleLimit)

  return (
    <div className="space-y-8">
      {/* Barra de búsqueda editorial interactiva */}
      <form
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

          <RegionPopoverPicker
            regions={regions}
            value={region}
            onChange={(nextRegion) => applyFilters({ region: nextRegion })}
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

        {/* Píldoras rápidas de cargos buscados */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-black/[0.07] pt-3.5">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
            Búsquedas frecuentes:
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
                  "inline-flex min-h-7 items-center rounded-full border px-3 text-xs font-medium transition-colors",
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
              className="ml-auto inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <RotateCcwIcon className="size-3" aria-hidden="true" />
              Limpiar filtros
            </button>
          )}
        </div>
      </form>

      {/* Avisos de estado de catálogo */}
      <div className="space-y-5" aria-live="polite">
        {(hasSourceError || onlyRemote) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-4 py-2.5 text-xs text-muted-foreground">
            {onlyRemote && (
              <span>
                La cobertura actual de este catálogo reúne avisos remotos disponibles para postular desde Chile.
              </span>
            )}
            {hasSourceError && (
              <span>Algunas fuentes externas no respondieron recién; intenta actualizar en unos minutos.</span>
            )}
          </div>
        )}

        {results.length > 0 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                <strong className="font-semibold text-foreground tabular-nums">{results.length}</strong>{" "}
                {results.length === 1 ? "aviso disponible" : "avisos disponibles"}{" "}
                {filtered ? "con los filtros actuales" : "en el catálogo"}
                {results.length > visibleLimit ? ` (mostrando ${visibleLimit}).` : "."}
              </p>
              <Link
                href="/registro?seguir=%2Fapp%2Fempleos"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline decoration-black/25 underline-offset-4 hover:decoration-foreground"
              >
                Ordenar automáticamente según mi CV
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

                return (
                  <li
                    key={offer.id}
                    className="group flex min-w-0 flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/25"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base leading-snug font-semibold text-foreground wrap-anywhere">
                            {offer.title}
                          </h3>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground/85">
                              {offer.company || "Empresa publicada en el aviso"}
                            </span>
                            {locationText && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{locationText}</span>
                              </>
                            )}
                          </p>
                        </div>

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

                      {/* Chips de modalidad, jornada y habilidades */}
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {offer.modality && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] font-medium text-foreground">
                            {modalityLabels[offer.modality]}
                          </span>
                        )}
                        {offer.schedule && (
                          <span className="inline-flex items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-[0.6875rem] font-medium text-muted-foreground">
                            {scheduleLabels[offer.schedule]}
                          </span>
                        )}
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
                              Referencia grupo INE: {formatCLP(salaryRef.p50)} líquidos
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
                    </div>

                    {/* Pie de acciones */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.07] pt-3.5 text-xs">
                      <a
                        href={offer.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 font-medium text-foreground underline decoration-black/25 underline-offset-4 hover:decoration-foreground"
                      >
                        <span>Ver aviso en {offer.source.name}</span>
                        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                      </a>

                      <Link
                        href="/registro?seguir=%2Fapp%2Fempleos"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-3 font-medium text-foreground transition-colors hover:border-foreground hover:bg-[#121210] hover:text-white"
                      >
                        <span>Evaluar calce en mi Radar</span>
                        <ArrowRightIcon className="size-3" aria-hidden="true" />
                      </Link>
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
        ) : filtered ? (
          <div className="rounded-[1.5rem] border border-dashed border-black/[0.16] bg-[#FAFAFA] px-6 py-12 text-center">
            <BriefcaseBusinessIcon className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-semibold text-foreground">
              {query.trim() ? "Sin coincidencias directas para esta búsqueda" : "Sin avisos con esos filtros"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
              {onlyRemote && (modalidad === "presencial" || modalidad === "hibrido")
                ? "El catálogo público actual reúne vacantes remotas disponibles desde Chile. Prueba quitando el filtro de modalidad o activa tu Radar para recibir nuevas fuentes."
                : "Prueba otro cargo, una palabra más corta o amplía la búsqueda para explorar todo el catálogo vigente."}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleWiden}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-black/[0.14] bg-background px-5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
              >
                Ampliar búsqueda
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-black/[0.1] bg-background px-4 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Ver todo el catálogo
              </button>
              <Link
                href="/registro?seguir=%2Fapp%2Fempleos"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-xs font-medium text-white transition-colors hover:bg-[#121210]/85"
              >
                Activar Radar automático
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 text-sm text-muted-foreground">
            Hoy mostramos avisos remotos disponibles para postular desde Chile. Para comparar cada oferta con tu
            experiencia y recibir alertas cuando aparezca un calce alto,{" "}
            <Link
              href="/registro?seguir=%2Fapp%2Fempleos"
              className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              activa tu radar automático gratis
            </Link>
            .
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

"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseBusinessIcon,
  CheckIcon,
  ChevronDownIcon,
  CompassIcon,
  GraduationCapIcon,
  LayersIcon,
  MapPinIcon,
  SearchIcon,
  UsersRoundIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useId, useMemo, useRef, useState } from "react"
import { formatCLPShort, formatNumber, formatRate } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import { cn } from "@/lib/utils"

export interface HubRegionOption {
  slug: string
  name: string
}

export interface HubGroupMetrics {
  employed: number | null
}

export interface HubGroupInfo {
  code: string
  name: string
  shortName: string
  tip: string | null
  sampleCargos: { slug: string; name: string; sueldoHref: string }[]
  careerNames: string[]
  byRegion: Record<string, HubGroupMetrics>
}

export interface HubCareerCargo {
  slug: string
  name: string
  synonyms: string[]
  groupCode: string
  groupShortName: string
  sueldoHref: string
}

export type HubCareerArea =
  | "administracion-y-comercio"
  | "tecnologia"
  | "salud"
  | "ciencias-sociales"
  | "derecho"
  | "arte-y-arquitectura"

export interface HubCareerItem {
  slug: string
  name: string
  area: HubCareerArea
  areaLabel: string
  indexable: boolean
  employability1yPct: number | null
  income4yClp: number | null
  tuitionMedian2026Clp: number | null
  activeJobsCount: number
  institutionTypes: ("cft" | "ip" | "universidad")[]
  programbiSlug?: string | null
  synonyms: string[]
  cargos: HubCareerCargo[]
  progression: {
    fromSlug: string
    fromName: string
    fromHref: string
    toSlug: string
    toName: string
    toHref: string
  } | null
}

const INSTITUTION_LABELS: Record<"cft" | "ip" | "universidad", string> = {
  universidad: "Univ.",
  ip: "IP",
  cft: "CFT",
}

const AREA_FILTERS = [
  { id: "todas", label: "Todas las áreas" },
  { id: "administracion-y-comercio", label: "Administración y Comercio" },
  { id: "tecnologia", label: "Tecnología" },
  { id: "salud", label: "Salud" },
  { id: "ciencias-sociales", label: "Ciencias Sociales" },
  { id: "derecho", label: "Derecho" },
  { id: "arte-y-arquitectura", label: "Arte y Arquitectura" },
] as const

/** Selector desplegable flotante con buscador para regiones (sin <select> nativo). */
function FloatingRegionPicker({
  regions,
  value,
  onChange,
  label,
}: {
  regions: HubRegionOption[]
  value: string
  onChange: (slug: string) => void
  label?: string
}) {
  const id = useId()
  const searchId = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const current = regions.find((r) => r.slug === value) ?? regions[0]
  const filtered = useMemo(() => {
    const q = normalizeText(search)
    if (!q) return regions
    return regions.filter((r) => normalizeText(r.name).includes(q))
  }, [regions, search])

  return (
    <div className="grid gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-foreground">
          {label}
        </label>
      )}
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
            className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.1] bg-background px-3.5 py-2 text-left text-sm transition-all outline-none hover:border-foreground/35 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">{current?.name ?? "Todo Chile"}</span>
            </span>
            <ChevronDownIcon
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180"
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
            className="z-50 w-(--radix-popover-trigger-width) min-w-60 overflow-hidden rounded-xl border border-black/[0.1] bg-popover text-popover-foreground shadow-[0_14px_34px_-8px_rgb(0_0_0/0.18)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <div className="flex items-center gap-2 border-b border-black/[0.07] bg-[#FAFAFA] px-3 py-2">
              <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <label htmlFor={searchId} className="sr-only">
                Buscar región
              </label>
              <input
                ref={inputRef}
                id={searchId}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar región…"
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div role="listbox" aria-label="Regiones" className="max-h-68 space-y-0.5 overflow-y-auto p-1.5">
              {filtered.map((reg) => {
                const active = reg.slug === value
                return (
                  <button
                    key={reg.slug}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(reg.slug)
                      setOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                      active ? "bg-[#F4F4F2] font-semibold text-foreground" : "hover:bg-[#FAFAFA]",
                    )}
                  >
                    <span className="truncate">{reg.name}</span>
                    {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  )
}

/** Selector desplegable flotante de carrera para el comparador cara a cara. */
function FloatingCareerPicker({
  careers,
  value,
  onChange,
  label,
}: {
  careers: HubCareerItem[]
  value: string
  onChange: (slug: string) => void
  label: string
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const current = careers.find((c) => c.slug === value) ?? careers[0]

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
            className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.1] bg-background px-3.5 py-2 text-left text-sm transition-all outline-none hover:border-foreground/35 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground"
          >
            <span className="flex min-w-0 items-center gap-2">
              <GraduationCapIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-semibold text-foreground">{current?.name}</span>
            </span>
            <ChevronDownIcon
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 w-(--radix-popover-trigger-width) min-w-64 overflow-hidden rounded-xl border border-black/[0.1] bg-popover p-1.5 text-popover-foreground shadow-[0_14px_34px_-8px_rgb(0_0_0/0.18)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <div role="listbox" aria-label={label} className="max-h-72 space-y-0.5 overflow-y-auto">
              {careers.map((car) => {
                const active = car.slug === value
                return (
                  <button
                    key={car.slug}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(car.slug)
                      setOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                      active ? "bg-[#F4F4F2] font-semibold" : "hover:bg-[#FAFAFA]",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-foreground">{car.name}</p>
                      <p className="text-[0.6875rem] text-muted-foreground">
                        {car.areaLabel} · {car.cargos.length} {car.cargos.length === 1 ? "cargo" : "cargos"}
                      </p>
                    </div>
                    {active && <CheckIcon className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  )
}

function summarizeCareerStats(
  career: HubCareerItem,
  groupsMap: Map<string, HubGroupInfo>,
  region: string,
) {
  const uniqueCodes = [...new Set(career.cargos.map((c) => c.groupCode))]
  let totalEmployed = 0
  let hasEmployed = false

  for (const code of uniqueCodes) {
    const grp = groupsMap.get(code)
    const regStats = grp?.byRegion[region]
    const fallbackStats = grp?.byRegion.nacional
    const emp = regStats?.employed ?? (region === "nacional" ? fallbackStats?.employed : null) ?? null
    if (emp !== null) {
      totalEmployed += emp
      hasEmployed = true
    }
  }

  return {
    uniqueCodes,
    totalEmployed: hasEmployed ? totalEmployed : null,
  }
}

export function CareersInteractiveCatalog({
  careers,
  groups,
  regions,
}: {
  careers: HubCareerItem[]
  groups: HubGroupInfo[]
  regions: HubRegionOption[]
}) {
  const searchId = useId()
  const [query, setQuery] = useState("")
  const [area, setArea] = useState<(typeof AREA_FILTERS)[number]["id"]>("todas")
  const [region, setRegion] = useState("nacional")
  const [selectedSlug, setSelectedSlug] = useState<string>(
    careers.find((c) => c.indexable)?.slug ?? careers[0]?.slug ?? "ingenieria-comercial",
  )

  const groupsMap = useMemo(() => new Map(groups.map((g) => [g.code, g])), [groups])
  const normalized = normalizeText(query)

  const filteredCareers = useMemo(() => {
    return careers.filter((car) => {
      if (area !== "todas" && car.area !== area) return false
      if (!normalized) return true
      const matchCareer = [car.name, ...car.synonyms].some((t) => normalizeText(t).includes(normalized))
      if (matchCareer) return true
      return car.cargos.some((cg) => [cg.name, ...cg.synonyms].some((t) => normalizeText(t).includes(normalized)))
    })
  }, [area, careers, normalized])

  const activeCareer =
    filteredCareers.find((c) => c.slug === selectedSlug) ??
    filteredCareers[0] ??
    careers[0]

  const regionName = regions.find((r) => r.slug === region)?.name ?? "Todo Chile"

  const activeSummary = useMemo(
    () => (activeCareer ? summarizeCareerStats(activeCareer, groupsMap, region) : null),
    [activeCareer, groupsMap, region],
  )

  const activeGroupTip = useMemo(() => {
    if (!activeCareer) return null
    for (const cg of activeCareer.cargos) {
      const tip = groupsMap.get(cg.groupCode)?.tip
      if (tip) return tip
    }
    return null
  }, [activeCareer, groupsMap])

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background shadow-[0_22px_50px_-34px_rgb(0_0_0/0.16)]">
      {/* Barra superior de exploración */}
      <div className="border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.85fr)]">
          <div className="grid gap-1.5">
            <label htmlFor={searchId} className="text-xs font-medium text-foreground">
              Carrera o cargo donde quieres trabajar
            </label>
            <div className="relative flex items-center">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ej. Ingeniería comercial, enfermería, analista de datos, contabilidad…"
                className="h-11 w-full rounded-xl border border-black/[0.1] bg-background pr-9 pl-9.5 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <FloatingRegionPicker
            regions={regions}
            value={region}
            onChange={setRegion}
            label="Región para consultar sueldos INE"
          />
        </div>

        {/* Filtros de área */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por área de estudio">
            {AREA_FILTERS.map((f) => {
              const active = area === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setArea(f.id)}
                  className={cn(
                    "inline-flex min-h-8.5 items-center rounded-full border px-3.5 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-black/[0.08] bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
          <span className="text-xs text-muted-foreground" role="status">
            {filteredCareers.length === 1 ? "1 carrera disponible" : `${filteredCareers.length} carreras disponibles`}
          </span>
        </div>
      </div>

      {/* Cuerpo Maestro-Detalle: Tarjetas ricas a la izquierda + Radiografía viva a la derecha */}
      {filteredCareers.length === 0 ? (
        <div className="px-4 py-12 text-center sm:px-6">
          <p className="text-base font-semibold text-foreground">No encontramos carreras con ese filtro</p>
          <p className="mt-1 text-sm text-muted-foreground">Prueba otro término o vuelve a mostrar todas las áreas.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setArea("todas")
            }}
            className="mt-4 inline-flex min-h-10 items-center rounded-full border border-black/[0.12] px-5 text-xs font-semibold hover:bg-muted"
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.95fr)] lg:divide-x lg:divide-black/[0.08]">
          {/* Lista de carreras seleccionables */}
          <ul aria-label="Listado de carreras" className="divide-y divide-black/[0.06]">
            {filteredCareers.map((car) => {
              const isSelected = activeCareer?.slug === car.slug
              const stats = summarizeCareerStats(car, groupsMap, region)
              return (
                <li
                  key={car.slug}
                  className={cn(
                    "transition-colors",
                    isSelected ? "bg-[#F5F5F3]" : "hover:bg-[#FAFAFA]",
                  )}
                >
                  <div className="flex flex-col gap-3 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 text-left">
                        <button
                          type="button"
                          onClick={() => setSelectedSlug(car.slug)}
                          className="w-full text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-black/[0.07] bg-background px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                              {car.areaLabel}
                            </span>
                            {car.institutionTypes.map((type) => (
                              <span
                                key={type}
                                className="rounded-md bg-black/[0.04] px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground"
                              >
                                {INSTITUTION_LABELS[type]}
                              </span>
                            ))}
                            <span className="text-[0.6875rem] text-muted-foreground">
                              {car.cargos.length} {car.cargos.length === 1 ? "salida" : "salidas"}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-base font-semibold tracking-tight text-foreground sm:text-lg">
                            {car.name}
                          </h3>
                        </button>
                      </div>

                      <div className="text-right tabular-nums">
                        {car.income4yClp != null ? (
                          <>
                            <p className="text-sm font-bold text-foreground sm:text-base">
                              {formatCLPShort(car.income4yClp)}
                            </p>
                            <p className="text-[0.6875rem] text-muted-foreground">
                              {car.employability1yPct != null
                                ? `${formatRate(car.employability1yPct)} emp. 1.er año`
                                : "Ingreso 4.º año SIES"}
                            </p>
                          </>
                        ) : stats.totalEmployed !== null ? (
                          <>
                            <p className="text-sm font-bold text-foreground sm:text-base">
                              {formatNumber(Math.round(stats.totalEmployed))}
                            </p>
                            <p className="text-[0.6875rem] text-muted-foreground">Ocupados en sus grupos</p>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sin dato SIES</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {car.cargos.slice(0, 3).map((cg) => (
                          <span
                            key={cg.slug}
                            className="rounded-md bg-black/[0.04] px-2 py-0.5 text-xs text-muted-foreground"
                          >
                            {cg.name}
                          </span>
                        ))}
                        {car.cargos.length > 3 && (
                          <span className="rounded-md bg-black/[0.04] px-2 py-0.5 text-xs text-muted-foreground">
                            +{car.cargos.length - 3} más
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSlug(car.slug)}
                          className={cn(
                            "inline-flex min-h-8 items-center rounded-lg px-2.5 text-xs font-medium transition-colors lg:hidden",
                            isSelected ? "bg-foreground text-background" : "border border-black/[0.09] bg-background",
                          )}
                        >
                          Ver radiografía
                        </button>
                        {car.indexable ? (
                          <Link
                            href={`/carreras/${car.slug}`}
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/[0.09] bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-black/25"
                          >
                            Abrir ficha
                            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="inline-flex min-h-8 items-center rounded-lg border border-dashed border-black/[0.1] px-2.5 text-[0.6875rem] text-muted-foreground">
                            Datos parciales
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Panel derecho: Radiografía viva de la carrera seleccionada */}
          {activeCareer && (
            <aside
              aria-label={`Radiografía laboral de ${activeCareer.name}`}
              className="flex flex-col justify-between bg-background p-5 sm:p-6 lg:sticky lg:top-20 lg:self-start"
            >
              <div className="space-y-5">
                <div className="border-b border-black/[0.07] pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Radiografía de salidas · {regionName}
                    </span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-foreground">
                      {activeCareer.areaLabel}
                    </span>
                  </div>
                  <h3 className="display mt-2 text-3xl leading-none text-foreground sm:text-4xl">
                    {activeCareer.name}
                  </h3>
                  {activeSummary?.totalEmployed != null && (
                    <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                      Personas ocupadas en sus grupos ({regionName}):{" "}
                      <strong className="font-semibold text-foreground">
                        {formatNumber(Math.round(activeSummary.totalEmployed))}
                      </strong>
                    </p>
                  )}
                  <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                      <dt className="text-[0.6875rem] text-muted-foreground">Empleabilidad 1.er año</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {activeCareer.employability1yPct != null ? formatRate(activeCareer.employability1yPct) : "Sin dato SIES"}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                      <dt className="text-[0.6875rem] text-muted-foreground">Ingreso bruto 4.º año</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {activeCareer.income4yClp != null ? formatCLPShort(activeCareer.income4yClp) : "Sin dato SIES"}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                      <dt className="text-[0.6875rem] text-muted-foreground">Arancel anual mediano</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {activeCareer.tuitionMedian2026Clp != null ? formatCLPShort(activeCareer.tuitionMedian2026Clp) : "Sin dato"}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                      <dt className="text-[0.6875rem] text-muted-foreground">Avisos activos Chile</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {formatNumber(activeCareer.activeJobsCount)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Cargos donde ejercen sus titulados */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    ¿En qué puestos se trabaja con esta carrera?
                  </p>
                  <ul className="space-y-2">
                    {activeCareer.cargos.map((cg) => (
                      <li key={cg.slug}>
                        <Link
                          href={cg.sueldoHref}
                          className="group flex items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3.5 py-2.5 transition-colors hover:border-foreground/35 hover:bg-background"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground group-hover:underline">
                              {cg.name}
                            </p>
                            <p className="truncate text-[0.6875rem] text-muted-foreground">
                              Grupo: {cg.groupShortName} (CIUO {cg.groupCode})
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground group-hover:text-foreground">
                            <span>Ver grupo</span>
                            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {activeCareer.programbiSlug && (
                    <p className="pt-1 text-xs text-muted-foreground">
                      <a
                        href={`https://www.programbi.com/datos/carreras/${activeCareer.programbiSlug}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        <span>Ver ingresos y empleabilidad de titulados en ProgramBI</span>
                        <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                      </a>
                    </p>
                  )}
                </div>

                {/* Ruta de progresión cuando existe */}
                {activeCareer.progression && (
                  <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5">
                    <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">
                      Progresión habitual de carrera
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
                      <Link href={activeCareer.progression.fromHref} className="rounded-lg border bg-background px-2.5 py-1 hover:border-black/25">
                        {activeCareer.progression.fromName}
                      </Link>
                      <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <Link href={activeCareer.progression.toHref} className="rounded-lg bg-foreground px-2.5 py-1 text-background hover:bg-foreground/85">
                        {activeCareer.progression.toName}
                      </Link>
                    </div>
                  </div>
                )}

                {/* Consejo práctico de postulación */}
                {activeGroupTip && (
                  <div className="rounded-xl border border-dashed border-black/15 p-3.5 text-xs leading-relaxed text-muted-foreground">
                    <strong className="font-semibold text-foreground">Clave al postular: </strong>
                    {activeGroupTip}
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-black/[0.07] pt-4">
                {activeCareer.indexable ? (
                  <Link
                    href={`/carreras/${activeCareer.slug}`}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/85"
                  >
                    Ver ficha completa de {activeCareer.name}
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full border border-dashed border-black/15 px-4 text-xs text-muted-foreground">
                    Ficha en revisión (SIES parcial)
                  </span>
                )}
                <Link
                  href="/empleos"
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-black/25"
                >
                  <BriefcaseBusinessIcon className="size-3.5" aria-hidden="true" />
                  Ver empleos
                </Link>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  )
}

/** Comparador interactivo cara a cara entre dos carreras. */
export function CareerHeadToHead({
  careers,
  groups,
  regions,
}: {
  careers: HubCareerItem[]
  groups: HubGroupInfo[]
  regions: HubRegionOption[]
}) {
  const [slugA, setSlugA] = useState(careers.find((c) => c.slug === "ingenieria-comercial")?.slug ?? careers[0]?.slug ?? "")
  const [slugB, setSlugB] = useState(careers.find((c) => c.slug === "ingenieria-civil-industrial")?.slug ?? careers[1]?.slug ?? "")
  const [region, setRegion] = useState("nacional")

  const groupsMap = useMemo(() => new Map(groups.map((g) => [g.code, g])), [groups])
  const careerA = careers.find((c) => c.slug === slugA) ?? careers[0]
  const careerB = careers.find((c) => c.slug === slugB) ?? careers[1] ?? careers[0]

  const statsA = useMemo(() => summarizeCareerStats(careerA, groupsMap, region), [careerA, groupsMap, region])
  const statsB = useMemo(() => summarizeCareerStats(careerB, groupsMap, region), [careerB, groupsMap, region])

  const sharedCargos = useMemo(() => {
    const setB = new Set(careerB.cargos.map((c) => c.slug))
    return careerA.cargos.filter((c) => setB.has(c.slug))
  }, [careerA, careerB])

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
      <div className="grid gap-4 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
        <FloatingCareerPicker careers={careers} value={careerA.slug} onChange={setSlugA} label="Carrera A" />
        <FloatingCareerPicker careers={careers} value={careerB.slug} onChange={setSlugB} label="Carrera B" />
        <FloatingRegionPicker regions={regions} value={region} onChange={setRegion} label="Región a comparar" />
      </div>

      <div className="grid divide-y divide-black/[0.08] md:grid-cols-2 md:divide-x md:divide-y-0">
        {[
          { car: careerA, st: statsA, tag: "A" },
          { car: careerB, st: statsB, tag: "B" },
        ].map(({ car, st, tag }) => (
          <div key={tag + car.slug} className="space-y-4 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[0.6875rem] font-semibold text-muted-foreground uppercase">
                  Opción {tag} · {car.areaLabel}
                </span>
                <h3 className="mt-0.5 text-xl font-bold tracking-tight text-foreground">{car.name}</h3>
              </div>
              {car.indexable ? (
                <Link
                  href={`/carreras/${car.slug}`}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/[0.09] px-2.5 text-xs font-medium hover:border-black/25"
                >
                  Ficha
                  <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                </Link>
              ) : (
                <span className="inline-flex min-h-8 items-center rounded-lg border border-dashed border-black/[0.1] px-2.5 text-[0.6875rem] text-muted-foreground">
                  SIES parcial
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3">
                <p className="text-muted-foreground">Empleabilidad 1.er año</p>
                <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                  {car.employability1yPct != null ? formatRate(car.employability1yPct) : "Sin dato"}
                </p>
              </div>
              <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3">
                <p className="text-muted-foreground">Ingreso bruto 4.º año</p>
                <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                  {car.income4yClp != null ? formatCLPShort(car.income4yClp) : "Sin dato"}
                </p>
              </div>
              <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3">
                <p className="text-muted-foreground">Cargos mapeados</p>
                <p className="mt-1 text-lg font-bold text-foreground tabular-nums">{car.cargos.length}</p>
              </div>
              <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3">
                <p className="text-muted-foreground">Ocupados en sus grupos</p>
                <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                  {st.totalEmployed !== null ? formatNumber(Math.round(st.totalEmployed)) : "Ver nacional"}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-foreground">Puestos asociados:</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {car.cargos.map((cg) => (
                  <Link
                    key={cg.slug}
                    href={cg.sueldoHref}
                    className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-black/25"
                  >
                    {cg.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {sharedCargos.length > 0 && careerA.slug !== careerB.slug && (
        <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.07] bg-[#FAFAFA] px-5 py-3 text-xs">
          <CompassIcon className="size-4 text-foreground" aria-hidden="true" />
          <span className="text-muted-foreground">
            Ambas carreras comparten salida laboral hacia:{" "}
            <strong className="font-semibold text-foreground">
              {sharedCargos.map((c) => c.name).join(", ")}
            </strong>
            .
          </span>
        </div>
      )}
    </div>
  )
}

/** Matriz interactiva de Demanda ocupacional por Región. */
export function RegionalDemandMatrix({
  groups,
  regions,
}: {
  groups: HubGroupInfo[]
  regions: HubRegionOption[]
}) {
  const [region, setRegion] = useState("nacional")

  const rows = useMemo(() => {
    return groups
      .map((grp) => {
        const st = grp.byRegion[region]
        return {
          ...grp,
          employed: st?.employed ?? null,
        }
      })
      .filter((r) => r.employed !== null)
      .sort((a, b) => (b.employed ?? -1) - (a.employed ?? -1))
  }, [groups, region])

  const maxEmp = Math.max(1, ...rows.map((r) => r.employed ?? 0))
  const totalRegionalEmp = rows.reduce((acc, r) => acc + (r.employed ?? 0), 0)

  const quickRegions = ["nacional", "metropolitana", "valparaiso", "biobio", "antofagasta", "los-lagos"]

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
      <div className="flex flex-col gap-4 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          <div className="w-full sm:max-w-72">
            <FloatingRegionPicker
              regions={regions}
              value={region}
              onChange={setRegion}
              label="Territorio analizado"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickRegions.map((slug) => {
              const r = regions.find((x) => x.slug === slug)
              if (!r) return null
              const active = region === slug
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setRegion(slug)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-black/[0.08] bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {r.name}
                </button>
              )
            })}
          </div>
        </div>

        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <UsersRoundIcon className="size-3.5" aria-hidden="true" />
          Ordenado por personas ocupadas (INE ENE)
        </p>
      </div>

      <div className="divide-y divide-black/[0.06]">
        <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-6 bg-[#FAFAFA]/60 px-6 py-2.5 text-[0.6875rem] font-semibold text-muted-foreground uppercase lg:grid">
          <span>Grupo ocupacional y cargos</span>
          <span>Personas trabajando (INE ENE)</span>
        </div>

        {rows.map((row) => {
          const sharePct =
            row.employed !== null && totalRegionalEmp > 0
              ? Math.round((row.employed / totalRegionalEmp) * 100)
              : null

          return (
            <div
              key={row.code}
              className="grid items-center gap-4 p-4 transition-colors hover:bg-[#FAFAFA] sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6"
            >
              {/* Columna 1: Grupo + cargos clicables */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <LayersIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <Link
                    href={`/sueldos/grupo/${row.code}`}
                    className="truncate text-sm font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                  >
                    {row.shortName}
                  </Link>
                </div>
                {row.sampleCargos.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {row.sampleCargos.map((cg) => (
                      <Link
                        key={cg.slug}
                        href={cg.sueldoHref}
                        className="rounded border border-black/[0.07] bg-[#F5F5F3] px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground transition-colors hover:border-black/25 hover:text-foreground"
                      >
                        {cg.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Columna 2: Volumen de personas ocupadas */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs tabular-nums">
                  <span className="text-muted-foreground lg:sr-only">Personas ocupadas</span>
                  <strong className="font-semibold text-foreground">
                    {row.employed !== null ? `${formatNumber(Math.round(row.employed))} ocupados` : "Muestra insuficiente"}
                  </strong>
                  {sharePct !== null && (
                    <span className="text-[0.6875rem] text-muted-foreground">{sharePct}% del empleo</span>
                  )}
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                  {row.employed !== null && (
                    <div
                      className="h-full rounded-full bg-foreground/70 transition-all duration-300"
                      style={{ width: `${Math.max(3, (row.employed / maxEmp) * 100)}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

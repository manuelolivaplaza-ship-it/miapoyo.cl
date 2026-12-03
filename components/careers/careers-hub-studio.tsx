"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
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
import { formatCLP, formatCLPShort, formatNumber } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import { cn } from "@/lib/utils"

export interface HubRegionOption {
  slug: string
  name: string
}

export interface HubGroupMetrics {
  p25: number | null
  p50: number | null
  p75: number | null
  employed: number | null
}

export interface HubGroupInfo {
  code: string
  name: string
  shortName: string
  tip: string | null
  sampleCargos: { slug: string; name: string }[]
  careerNames: string[]
  byRegion: Record<string, HubGroupMetrics>
}

export interface HubCareerCargo {
  slug: string
  name: string
  synonyms: string[]
  groupCode: string
  groupShortName: string
}

export interface HubCareerItem {
  slug: string
  name: string
  area: "salud" | "negocios" | "ingenieria" | "sociales"
  areaLabel: string
  synonyms: string[]
  cargos: HubCareerCargo[]
  progression: { fromSlug: string; fromName: string; toSlug: string; toName: string } | null
}

const AREA_FILTERS = [
  { id: "todas", label: "Todas las áreas" },
  { id: "ingenieria", label: "Ingeniería y datos" },
  { id: "negocios", label: "Negocios y finanzas" },
  { id: "salud", label: "Salud" },
  { id: "sociales", label: "Leyes y psicología" },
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
  const medians: number[] = []
  let minP25: number | null = null
  let maxP75: number | null = null
  let totalEmployed = 0
  let hasEmployed = false

  for (const code of uniqueCodes) {
    const grp = groupsMap.get(code)
    const regStats = grp?.byRegion[region]
    const fallbackStats = grp?.byRegion.nacional
    const stats = regStats?.p50 != null ? regStats : fallbackStats
    if (stats?.p50 != null) medians.push(stats.p50)
    if (stats?.p25 != null) minP25 = minP25 === null ? stats.p25 : Math.min(minP25, stats.p25)
    if (stats?.p75 != null) maxP75 = maxP75 === null ? stats.p75 : Math.max(maxP75, stats.p75)

    const emp = regStats?.employed ?? (region === "nacional" ? fallbackStats?.employed : null) ?? null
    if (emp !== null) {
      totalEmployed += emp
      hasEmployed = true
    }
  }

  medians.sort((a, b) => a - b)
  const topMedian = medians.at(-1) ?? null
  const lowMedian = medians[0] ?? null

  return {
    uniqueCodes,
    lowMedian,
    topMedian,
    minP25,
    maxP75,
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
  const [selectedSlug, setSelectedSlug] = useState<string>(careers[0]?.slug ?? "ingenieria-comercial")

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
                      <button
                        type="button"
                        onClick={() => setSelectedSlug(car.slug)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-black/[0.07] bg-background px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                            {car.areaLabel}
                          </span>
                          <span className="text-[0.6875rem] text-muted-foreground">
                            {car.cargos.length} {car.cargos.length === 1 ? "salida laboral" : "salidas laborales"}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold tracking-tight text-foreground sm:text-lg">
                          {car.name}
                        </h3>
                      </button>

                      <div className="text-right tabular-nums">
                        {stats.topMedian !== null ? (
                          <>
                            <p className="text-sm font-bold text-foreground sm:text-base">
                              {stats.lowMedian && stats.lowMedian !== stats.topMedian
                                ? `${formatCLPShort(stats.lowMedian)} a ${formatCLPShort(stats.topMedian)}`
                                : formatCLP(stats.topMedian)}
                            </p>
                            <p className="text-[0.6875rem] text-muted-foreground">Mediana grupo INE</p>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">Ver detalle</span>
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
                        <Link
                          href={`/carreras/${car.slug}`}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/[0.09] bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-foreground"
                        >
                          Abrir ficha
                          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                        </Link>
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
                  {activeSummary?.minP25 != null && activeSummary?.maxP75 != null && (
                    <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                      Rango central de sus grupos ocupacionales:{" "}
                      <strong className="font-semibold text-foreground">
                        {formatCLP(activeSummary.minP25)} a {formatCLP(activeSummary.maxP75)}
                      </strong>{" "}
                      líquidos al mes.
                    </p>
                  )}
                </div>

                {/* Cargos donde ejercen sus titulados con sueldos INE */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    ¿En qué puestos se trabaja y cuánto gana ese grupo?
                  </p>
                  <ul className="space-y-2">
                    {activeCareer.cargos.map((cg) => {
                      const grp = groupsMap.get(cg.groupCode)
                      const regSt = grp?.byRegion[region]
                      const st = regSt?.p50 != null ? regSt : grp?.byRegion.nacional
                      return (
                        <li key={cg.slug}>
                          <Link
                            href={`/sueldos/${cg.slug}`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3.5 py-2.5 transition-colors hover:border-foreground/35 hover:bg-background"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-foreground group-hover:underline">
                                {cg.name}
                              </p>
                              <p className="truncate text-[0.6875rem] text-muted-foreground">
                                Grupo: {cg.groupShortName}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 tabular-nums">
                              {st?.p50 != null ? (
                                <span className="text-xs font-bold text-foreground">{formatCLP(st.p50)}</span>
                              ) : (
                                <span className="text-xs text-muted-foreground">Sin muestra</span>
                              )}
                              <ArrowUpRightIcon className="size-3.5 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                            </div>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                {/* Ruta de progresión cuando existe */}
                {activeCareer.progression && (
                  <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5">
                    <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">
                      Progresión habitual de carrera
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
                      <Link href={`/sueldos/${activeCareer.progression.fromSlug}`} className="rounded-lg border bg-background px-2.5 py-1 hover:border-foreground">
                        {activeCareer.progression.fromName}
                      </Link>
                      <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <Link href={`/sueldos/${activeCareer.progression.toSlug}`} className="rounded-lg bg-foreground px-2.5 py-1 text-background hover:bg-foreground/85">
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
                <Link
                  href={`/carreras/${activeCareer.slug}`}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/85"
                >
                  Ver ficha completa de {activeCareer.name}
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/registro?seguir=%2Fapp%2Fempleos"
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-foreground"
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

  const scaleMax = Math.max(2_500_000, statsA.maxP75 ?? 0, statsB.maxP75 ?? 0, statsA.topMedian ?? 0, statsB.topMedian ?? 0) * 1.1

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
              <Link
                href={`/carreras/${car.slug}`}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/[0.09] px-2.5 text-xs font-medium hover:border-foreground"
              >
                Ficha
                <ArrowUpRightIcon className="size-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-4">
              <p className="text-xs text-muted-foreground">Mediana líquida de su grupo principal</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                {st.topMedian !== null ? formatCLP(st.topMedian) : "Sin muestra regional"}
              </p>

              {st.topMedian !== null && (
                <div className="mt-3 space-y-1.5">
                  <div className="relative h-2.5 rounded-full bg-black/8" aria-hidden="true">
                    {st.minP25 != null && st.maxP75 != null && st.maxP75 > st.minP25 && (
                      <span
                        className="absolute inset-y-0 rounded-full bg-foreground/22"
                        style={{
                          left: `${(st.minP25 / scaleMax) * 100}%`,
                          width: `${Math.max(4, ((st.maxP75 - st.minP25) / scaleMax) * 100)}%`,
                        }}
                      />
                    )}
                    <span
                      className="absolute -top-0.5 h-3.5 w-1.5 -translate-x-1/2 rounded-full bg-foreground"
                      style={{ left: `${Math.min(97, (st.topMedian / scaleMax) * 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                    <span>{st.minP25 != null ? `P25: ${formatCLPShort(st.minP25)}` : ""}</span>
                    <span>{st.maxP75 != null ? `P75: ${formatCLPShort(st.maxP75)}` : ""}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-black/[0.07] p-3">
                <p className="text-muted-foreground">Cargos mapeados</p>
                <p className="mt-1 text-lg font-bold text-foreground tabular-nums">{car.cargos.length}</p>
              </div>
              <div className="rounded-xl border border-black/[0.07] p-3">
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
                    href={`/sueldos/${cg.slug}`}
                    className="rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground"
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

/** Matriz interactiva de Demanda vs. Sueldo por Región (reemplaza las 2 listas estáticas antiguas). */
export function RegionalDemandMatrix({
  groups,
  regions,
}: {
  groups: HubGroupInfo[]
  regions: HubRegionOption[]
}) {
  const [region, setRegion] = useState("nacional")
  const [orderBy, setOrderBy] = useState<"empleo" | "sueldo">("empleo")

  const rows = useMemo(() => {
    return groups
      .map((grp) => {
        const st = grp.byRegion[region]
        return {
          ...grp,
          employed: st?.employed ?? null,
          p50: st?.p50 ?? null,
          p25: st?.p25 ?? null,
          p75: st?.p75 ?? null,
        }
      })
      .filter((r) => r.employed !== null || r.p50 !== null)
      .sort((a, b) =>
        orderBy === "empleo"
          ? (b.employed ?? -1) - (a.employed ?? -1)
          : (b.p50 ?? -1) - (a.p50 ?? -1),
      )
  }, [groups, orderBy, region])

  const maxEmp = Math.max(1, ...rows.map((r) => r.employed ?? 0))
  const maxPay = Math.max(1, ...rows.map((r) => r.p50 ?? 0))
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

        <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-black/[0.09] bg-background p-1" role="group" aria-label="Ordenar grupos por">
          <button
            type="button"
            aria-pressed={orderBy === "empleo"}
            onClick={() => setOrderBy("empleo")}
            className={cn(
              "inline-flex min-h-8.5 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors",
              orderBy === "empleo" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <UsersRoundIcon className="size-3.5" aria-hidden="true" />
            Más puestos de trabajo
          </button>
          <button
            type="button"
            aria-pressed={orderBy === "sueldo"}
            onClick={() => setOrderBy("sueldo")}
            className={cn(
              "inline-flex min-h-8.5 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors",
              orderBy === "sueldo" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <BanknoteIcon className="size-3.5" aria-hidden="true" />
            Mayor sueldo mediano
          </button>
        </div>
      </div>

      {/* Tabla / Matriz visual de doble eje: Volumen de ocupados vs. Mediana líquida */}
      <div className="divide-y divide-black/[0.06]">
        <div className="hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] gap-6 bg-[#FAFAFA]/60 px-6 py-2.5 text-[0.6875rem] font-semibold text-muted-foreground uppercase lg:grid">
          <span>Grupo ocupacional y cargos</span>
          <span>Personas trabajando (INE ENE)</span>
          <span>Ingreso líquido mediano (INE ESI)</span>
        </div>

        {rows.map((row) => {
          const sharePct =
            row.employed !== null && totalRegionalEmp > 0
              ? Math.round((row.employed / totalRegionalEmp) * 100)
              : null

          return (
            <div
              key={row.code}
              className="grid items-center gap-4 p-4 transition-colors hover:bg-[#FAFAFA] sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-6"
            >
              {/* Columna 1: Grupo + cargos clicables */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <LayersIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <h3 className="truncate text-sm font-semibold text-foreground">{row.shortName}</h3>
                </div>
                {row.sampleCargos.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {row.sampleCargos.map((cg) => (
                      <Link
                        key={cg.slug}
                        href={`/sueldos/${cg.slug}`}
                        className="rounded border border-black/[0.07] bg-[#F5F5F3] px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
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

              {/* Columna 3: Mediana líquida mensual */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs tabular-nums">
                  <span className="text-muted-foreground lg:sr-only">Sueldo líquido mediano</span>
                  <strong className="text-sm font-bold text-foreground">
                    {row.p50 !== null ? formatCLP(row.p50) : "Muestra insuficiente"}
                  </strong>
                  {row.p25 !== null && row.p75 !== null && (
                    <span className="text-[0.6875rem] text-muted-foreground">
                      {formatCLPShort(row.p25)} a {formatCLPShort(row.p75)}
                    </span>
                  )}
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                  {row.p50 !== null && (
                    <div
                      className="h-full rounded-full bg-foreground transition-all duration-300"
                      style={{ width: `${Math.max(4, (row.p50 / maxPay) * 100)}%` }}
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

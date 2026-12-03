"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  MapPinIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useId, useMemo, useState } from "react"
import { formatCLP, formatCLPShort } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import { salaryMatchRank, type SearchCareer, type SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"
import { DataLevelBadge } from "./data-level-badge"
import type { SalaryGroup, SalaryStats } from "./explorer-filters"

export interface HeroCargoItem {
  slug: string
  name: string
  synonyms: string[]
  groupCode: string
}

interface SueldosHeroStudioProps {
  monthLabel: string
  seriesLabel: string
  cargos: HeroCargoItem[]
  careers: SearchCareer[]
  groups: SalaryGroup[]
  regions: SearchRegion[]
  totals: Record<string, SalaryStats>
  featuredSlugs: string[]
}

const PRESET_AMOUNTS = [650_000, 1_000_000, 1_500_000, 2_200_000]

function formatDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8)
  if (!digits) return ""
  return Number(digits).toLocaleString("es-CL")
}

export function SueldosHeroStudio({
  monthLabel,
  seriesLabel,
  cargos,
  careers,
  groups,
  regions,
  totals,
  featuredSlugs,
}: SueldosHeroStudioProps) {
  const searchInputId = useId()
  const salaryInputId = useId()

  // Búsqueda instantánea en el Hero
  const [query, setQuery] = useState("")
  const [searchFocused, setSearchFocused] = useState(false)

  // Estado del Termómetro Salarial en Vivo (derecha)
  // null = Total nacional de ocupados; string = slug de cargo seleccionado
  const [selectedCargoSlug, setSelectedCargoSlug] = useState<string | null>("analista-de-datos")
  const [selectedRegion, setSelectedRegion] = useState<string>("nacional")
  const [regionMenuOpen, setRegionMenuOpen] = useState(false)
  const [testSalaryInput, setTestSalaryInput] = useState<string>("1.350.000")

  const groupsByCode = useMemo(() => new Map(groups.map((g) => [g.code, g])), [groups])

  const selectedCargo = useMemo(
    () => (selectedCargoSlug ? (cargos.find((c) => c.slug === selectedCargoSlug) ?? null) : null),
    [cargos, selectedCargoSlug],
  )

  const activeGroup = selectedCargo ? (groupsByCode.get(selectedCargo.groupCode) ?? null) : null

  const activeStats: SalaryStats | null = useMemo(() => {
    if (activeGroup) {
      const reg = activeGroup.byRegion[selectedRegion]
      if (reg && reg.p50 !== null) return reg
      return activeGroup.byRegion.nacional ?? null
    }
    const regTotal = totals[selectedRegion]
    if (regTotal && regTotal.p50 !== null) return regTotal
    return totals.nacional ?? null
  }, [activeGroup, selectedRegion, totals])

  const effectiveRegionLabel = useMemo(() => {
    const regObj = regions.find((r) => r.slug === selectedRegion)
    if (!regObj || selectedRegion === "nacional") return "Todo Chile"
    if (activeGroup) {
      const hasReg = activeGroup.byRegion[selectedRegion]?.p50 !== null && activeGroup.byRegion[selectedRegion]?.p50 !== undefined
      return hasReg ? regObj.name : "Chile (sin muestra regional)"
    }
    return totals[selectedRegion]?.p50 != null ? regObj.name : "Todo Chile"
  }, [activeGroup, regions, selectedRegion, totals])

  // Resultados en vivo del buscador del Hero
  const normalizedQuery = normalizeText(query)
  const quickSearchResults = useMemo(() => {
    if (normalizedQuery.length < 2) return { cargos: [], careers: [] }
    const matchedCargos = cargos
      .map((c) => ({ cargo: c, rank: salaryMatchRank(normalizedQuery, c) }))
      .filter((x) => Number.isFinite(x.rank))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 5)
      .map((x) => x.cargo)
    const matchedCareers = careers
      .map((c) => ({ career: c, rank: salaryMatchRank(normalizedQuery, c) }))
      .filter((x) => Number.isFinite(x.rank))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((x) => x.career)
    return { cargos: matchedCargos, careers: matchedCareers }
  }, [careers, cargos, normalizedQuery])

  const featuredCargos = useMemo(
    () =>
      featuredSlugs
        .map((s) => cargos.find((c) => c.slug === s))
        .filter((c): c is HeroCargoItem => Boolean(c))
        .slice(0, 5),
    [cargos, featuredSlugs],
  )

  // Posicionamiento del sueldo ingresado frente a P10..P90
  const parsedTestSalary = useMemo(() => {
    const clean = testSalaryInput.replace(/\D/g, "")
    if (!clean) return null
    const val = Number(clean)
    return val >= 100_000 ? val : null
  }, [testSalaryInput])

  const gaugeModel = useMemo(() => {
    if (!activeStats || activeStats.p50 === null) return null
    const p50 = activeStats.p50
    const p25 = activeStats.p25 ?? Math.round(p50 * 0.7)
    const p75 = activeStats.p75 ?? Math.round(p50 * 1.4)
    const minScale = activeStats.p10 ?? Math.round(p25 * 0.72)
    const maxScale = activeStats.p90 ?? Math.round(p75 * 1.38)
    const span = Math.max(1, maxScale - minScale)
    const pos = (v: number) => Math.max(2, Math.min(98, ((v - minScale) / span) * 100))

    let verdict = ""
    let deltaPct: number | null = null
    if (parsedTestSalary !== null) {
      deltaPct = Math.round(((parsedTestSalary - p50) / p50) * 100)
      if (activeStats.p25 !== null && parsedTestSalary < activeStats.p25) {
        verdict = `Bajo el percentil 25 (${formatCLPShort(activeStats.p25)}) de este grupo ocupacional.`
      } else if (parsedTestSalary < p50) {
        verdict = `En la mitad central, bajo la mediana líquida de ${formatCLP(p50)}.`
      } else if (activeStats.p75 !== null && parsedTestSalary <= activeStats.p75) {
        verdict = `Sobre la mediana (${deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`}), dentro del tramo medio-alto rumbo al P75.`
      } else {
        verdict = `En el tramo alto del grupo (${deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`} frente a la mediana).`
      }
    }

    return {
      minScale,
      maxScale,
      p25Pos: pos(p25),
      p50Pos: pos(p50),
      p75Pos: pos(p75),
      userPos: parsedTestSalary !== null ? pos(parsedTestSalary) : null,
      verdict,
      deltaPct,
    }
  }, [activeStats, parsedTestSalary])

  const showDropdown =
    searchFocused &&
    normalizedQuery.length >= 2 &&
    (quickSearchResults.cargos.length > 0 || quickSearchResults.careers.length > 0)

  return (
    <section
      aria-labelledby="sueldos-titulo"
      className="relative overflow-x-clip border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-12 pb-12 sm:pt-18 sm:pb-16 lg:pt-22 lg:pb-20"
    >
      <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12">
          {/* COLUMNA IZQUIERDA: AUTORIDAD EDITORIAL + BUSCADOR INSTANTÁNEO */}
          <div className="lg:pt-2">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
              <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
              <span>{seriesLabel} · Pesos líquidos de {monthLabel}</span>
            </div>

            <h1
              id="sueldos-titulo"
              className="display mt-5 text-[clamp(2.85rem,7.8vw,5.25rem)] leading-[0.95] tracking-[-0.025em] text-foreground"
            >
              ¿Cuánto se gana realmente
              <span className="block">
                en tu cargo <em className="italic">en Chile</em>?
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Sin encuestas anónimas ni rumores de redes sociales. Consulta la mediana líquida mensual, los tramos del percentil 10 al 90 y las diferencias regionales medidas por el INE.
            </p>

            {/* Buscador instantáneo conectado al Termómetro y a las fichas */}
            <div className="relative mt-7 max-w-xl">
              <label htmlFor={searchInputId} className="sr-only">
                Buscar sueldo por cargo o carrera
              </label>
              <div className="relative flex items-center rounded-2xl border border-black/[0.14] bg-background shadow-[0_12px_30px_-18px_rgb(0_0_0/0.18)] transition-all focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/10">
                <SearchIcon className="ml-4 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  id={searchInputId}
                  type="search"
                  autoComplete="off"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Busca un cargo o carrera (ej. Enfermería, Contador, Datos)…"
                  className="h-13 w-full bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground sm:text-[0.9375rem]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Limpiar búsqueda"
                    className="mr-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {showDropdown && (
                <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-2xl border border-black/[0.1] bg-popover p-2 shadow-[0_20px_48px_-14px_rgb(0_0_0/0.22)]">
                  {quickSearchResults.cargos.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[0.6875rem] font-semibold text-muted-foreground uppercase">
                        Cargos encontrados
                      </p>
                      <ul className="divide-y divide-black/[0.05]">
                        {quickSearchResults.cargos.map((c) => {
                          const grp = groupsByCode.get(c.groupCode)
                          const med = grp?.byRegion[selectedRegion]?.p50 ?? grp?.byRegion.nacional?.p50 ?? null
                          return (
                            <li key={c.slug} className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-[#FAFAFA]">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCargoSlug(c.slug)
                                  setQuery("")
                                  setSearchFocused(false)
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <p className="truncate text-xs font-semibold text-foreground sm:text-sm">{c.name}</p>
                                <p className="truncate text-[0.6875rem] text-muted-foreground">
                                  {grp?.shortName} {med ? `· Mediana ${formatCLP(med)}` : ""}
                                </p>
                              </button>
                              <Link
                                href={`/sueldos/${c.slug}`}
                                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-black/[0.08] bg-background px-2.5 text-xs font-medium text-foreground hover:border-foreground"
                              >
                                Ficha
                                <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}

                  {quickSearchResults.careers.length > 0 && (
                    <div className="mt-1 border-t border-black/[0.06] pt-1.5">
                      <p className="px-2.5 py-1 text-[0.6875rem] font-semibold text-muted-foreground uppercase">
                        Carreras relacionadas
                      </p>
                      <ul className="space-y-0.5">
                        {quickSearchResults.careers.map((car) => (
                          <li key={car.slug}>
                            <Link
                              href={`/carreras/${car.slug}`}
                              className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-[#FAFAFA]"
                            >
                              <span>{car.name}</span>
                              <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Píldoras rápidas para cargar en el Termómetro en vivo */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-muted-foreground">Cargar en el termómetro:</span>
              <button
                type="button"
                aria-pressed={selectedCargoSlug === null}
                onClick={() => setSelectedCargoSlug(null)}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  selectedCargoSlug === null
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                )}
              >
                Total Chile
              </button>
              {featuredCargos.map((c) => {
                const active = selectedCargoSlug === c.slug
                return (
                  <button
                    key={c.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedCargoSlug(c.slug)}
                    className={cn(
                      "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                    )}
                  >
                    {c.name.replace(" (TENS)", "")}
                  </button>
                )
              })}
            </div>
          </div>

          {/* COLUMNA DERECHA: TERMÓMETRO SALARIAL INTERACTIVO (INSTRUMENTO DE PRECISIÓN) */}
          <div className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.6)]">
            {/* Cabecera del instrumento con selector flotante de región */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[0.6875rem] font-medium tracking-wide text-neutral-400 uppercase">
                    Termómetro salarial · Dato del grupo INE ESI
                  </p>
                  <DataLevelBadge level="grupo-ciuo1" dark />
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-white sm:text-base">
                  {selectedCargo
                    ? `${selectedCargo.name}${activeGroup ? ` (Grupo ${activeGroup.shortName})` : ""}`
                    : "Total de personas ocupadas"}
                </p>
              </div>

              <PopoverPrimitive.Root open={regionMenuOpen} onOpenChange={setRegionMenuOpen}>
                <PopoverPrimitive.Trigger asChild>
                  <button
                    type="button"
                    className="group inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-medium text-white transition-colors hover:border-white/30 hover:bg-white/12"
                  >
                    <MapPinIcon className="size-3.5 text-neutral-300" aria-hidden="true" />
                    <span>{effectiveRegionLabel}</span>
                    <ChevronDownIcon
                      className="size-3.5 text-neutral-400 transition-transform group-data-[state=open]:rotate-180"
                      aria-hidden="true"
                    />
                  </button>
                </PopoverPrimitive.Trigger>
                <PopoverPrimitive.Portal>
                  <PopoverPrimitive.Content
                    align="end"
                    sideOffset={6}
                    collisionPadding={12}
                    className="z-50 max-h-72 w-56 overflow-y-auto rounded-xl border border-neutral-800 bg-[#1A1A18] p-1.5 text-white shadow-2xl"
                  >
                    {regions.map((r) => {
                      const active = r.slug === selectedRegion
                      return (
                        <button
                          key={r.slug}
                          type="button"
                          onClick={() => {
                            setSelectedRegion(r.slug)
                            setRegionMenuOpen(false)
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                            active ? "bg-white/15 font-semibold text-white" : "text-neutral-300 hover:bg-white/8 hover:text-white",
                          )}
                        >
                          <span className="truncate">{r.name}</span>
                          {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                        </button>
                      )
                    })}
                  </PopoverPrimitive.Content>
                </PopoverPrimitive.Portal>
              </PopoverPrimitive.Root>
            </div>

            {/* Cifras principales Mediana vs Promedio */}
            <div className="p-5 sm:p-6">
              {activeStats && activeStats.p50 !== null ? (
                <>
                  <dl className="grid grid-cols-2 gap-4">
                    <div>
                      <dt className="text-xs text-neutral-400">Mediana líquida (P50)</dt>
                      <dd className="mt-1 text-[clamp(1.5rem,5vw,2.35rem)] leading-none font-semibold tracking-tight text-white tabular-nums">
                        {formatCLP(activeStats.p50)}
                      </dd>
                      <dd className="mt-1 text-[0.6875rem] text-neutral-400">Divide al grupo en dos mitades</dd>
                    </div>
                    <div className="border-l border-white/12 pl-4 sm:pl-5">
                      <dt className="text-xs text-neutral-400">Promedio líquido</dt>
                      <dd className="mt-1 text-[clamp(1.35rem,4.5vw,2rem)] leading-none font-medium tracking-tight text-neutral-200 tabular-nums">
                        {activeStats.media !== null ? formatCLP(activeStats.media) : "Sin muestra"}
                      </dd>
                      {activeStats.media !== null && activeStats.media > activeStats.p50 && (
                        <dd className="mt-1 text-[0.6875rem] text-neutral-400 tabular-nums">
                          +{Math.round(((activeStats.media - activeStats.p50) / activeStats.p50) * 100)}% por sueldos altos
                        </dd>
                      )}
                    </div>
                  </dl>

                  {/* Simulador interactivo de posicionamiento salarial */}
                  {gaugeModel && (
                    <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor={salaryInputId} className="text-xs font-medium text-neutral-200">
                          Compara un sueldo u oferta mensual:
                        </label>
                        <div className="flex flex-wrap gap-1">
                          {PRESET_AMOUNTS.map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setTestSalaryInput(formatDigits(String(amt)))}
                              className={cn(
                                "rounded-md px-2 py-0.5 text-[0.6875rem] font-medium transition-colors tabular-nums",
                                parsedTestSalary === amt
                                  ? "bg-white text-neutral-950"
                                  : "bg-white/8 text-neutral-300 hover:bg-white/15 hover:text-white",
                              )}
                            >
                              {formatCLPShort(amt)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-neutral-400">
                            $
                          </span>
                          <input
                            id={salaryInputId}
                            inputMode="numeric"
                            value={testSalaryInput}
                            onChange={(e) => setTestSalaryInput(formatDigits(e.target.value))}
                            placeholder="Ej. 1.200.000"
                            className="h-9.5 w-full rounded-xl border border-white/15 bg-neutral-950 pr-3 pl-7 text-sm font-semibold text-white tabular-nums outline-none focus:border-white"
                          />
                        </div>
                        {gaugeModel.deltaPct !== null && (
                          <span className="shrink-0 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white tabular-nums">
                            {gaugeModel.deltaPct >= 0 ? `+${gaugeModel.deltaPct}%` : `${gaugeModel.deltaPct}%`} vs mediana
                          </span>
                        )}
                      </div>

                      {/* Curva / Barra de distribución P10 - P25 - P50 - P75 - P90 */}
                      <div className="mt-5">
                        <div className="relative h-3 rounded-full bg-white/10" aria-hidden="true">
                          {/* Mitad central P25 - P75 */}
                          <span
                            className="absolute inset-y-0 rounded-full bg-white/30"
                            style={{
                              left: `${gaugeModel.p25Pos}%`,
                              width: `${Math.max(4, gaugeModel.p75Pos - gaugeModel.p25Pos)}%`,
                            }}
                          />
                          {/* Marca de mediana P50 */}
                          <span
                            className="absolute -top-1 h-5 w-0.5 -translate-x-1/2 bg-neutral-300"
                            style={{ left: `${gaugeModel.p50Pos}%` }}
                          />
                          {/* Pin del sueldo ingresado por la persona */}
                          {gaugeModel.userPos !== null && (
                            <span
                              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#121210] bg-white shadow-[0_0_0_3px_rgb(255_255_255/0.28)] transition-[left] duration-200"
                              style={{ left: `${gaugeModel.userPos}%` }}
                            />
                          )}
                        </div>

                        <div className="mt-2 flex justify-between text-[0.6875rem] text-neutral-400 tabular-nums">
                          <span>{activeStats.p25 != null ? `P25: ${formatCLPShort(activeStats.p25)}` : formatCLPShort(gaugeModel.minScale)}</span>
                          <span className="font-medium text-neutral-200">Mediana: {formatCLPShort(activeStats.p50)}</span>
                          <span>{activeStats.p75 != null ? `P75: ${formatCLPShort(activeStats.p75)}` : formatCLPShort(gaugeModel.maxScale)}</span>
                        </div>
                      </div>

                      {gaugeModel.verdict && (
                        <p className="mt-3 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-neutral-300" aria-live="polite">
                          {gaugeModel.verdict}
                        </p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="py-6 text-sm text-neutral-300">
                  Sin muestra suficiente para publicar este cruce según el estándar de calidad del INE.
                </p>
              )}
            </div>

            {/* Pie de acción del instrumento */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 bg-white/[0.03] px-5 py-3.5 text-xs sm:px-6">
              {selectedCargo ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/sueldos/${selectedCargo.slug}`}
                    className="inline-flex items-center gap-1 font-medium text-neutral-200 underline-offset-4 hover:text-white hover:underline"
                  >
                    Abrir ficha de {selectedCargo.name}
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                  {activeGroup && (
                    <Link
                      href={`/sueldos/grupo/${activeGroup.code}`}
                      className="text-neutral-400 underline-offset-4 hover:text-white hover:underline"
                    >
                      Ver grupo {activeGroup.shortName}
                    </Link>
                  )}
                </div>
              ) : (
                <span className="text-neutral-400">Gran grupo CIUO · Datos oficiales INE</span>
              )}

              <Link
                href="/empleos"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-950 transition-colors hover:bg-neutral-200"
              >
                Explorar ofertas de empleo
                <ArrowRightIcon className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

"use client"

import { ArrowRightIcon, GraduationCapIcon, SearchIcon, XIcon } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useId, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatCLP, formatCLPShort } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import { salaryMatchRank, type SearchCareer, type SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"
import {
  SalaryCategoryFilter,
  salaryMetricLabels,
  SalaryMetricPicker,
  SalaryRegionFilter,
  type SalaryGroup,
  type SalaryMetric,
  type SalaryStats,
} from "./explorer-filters"

export interface SalaryCargo {
  slug: string
  name: string
  synonyms: string[]
  groupCode: string
  regions: string[]
}

const EXAMPLES = ["Analista de datos", "Ingeniería comercial", "Enfermería", "Desarrollador", "Contabilidad"]
const PAGE_SIZE = 8

export function SalaryExplorer({
  cargos,
  careers,
  groups,
  regions,
  totals,
  noData,
}: {
  cargos: SalaryCargo[]
  careers: SearchCareer[]
  groups: SalaryGroup[]
  regions: SearchRegion[]
  totals?: Record<string, SalaryStats>
  noData: ReactNode
}) {
  const id = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [region, setRegion] = useState("nacional")
  const [category, setCategory] = useState("")
  const [metric, setMetric] = useState<SalaryMetric>("p50")
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const normalized = normalizeText(query)
  const currentRegion = regions.find(({ slug }) => slug === region) ?? regions[0]
  const groupsByCode = useMemo(() => new Map(groups.map((group) => [group.code, group])), [groups])

  const activeCategories = useMemo(() => {
    const codes = new Set(cargos.map(({ groupCode }) => groupCode))
    return groups.filter((g) => codes.has(g.code))
  }, [cargos, groups])

  const eligible = cargos.filter(({ groupCode }) => !category || category === groupCode)
  const eligibleSlugs = new Set(eligible.map(({ slug }) => slug))

  const careerMatches = normalized
    ? careers
        .map((career) => ({ career, rank: salaryMatchRank(normalized, career) }))
        .filter(({ career, rank }) => Number.isFinite(rank) && career.cargoSlugs.some((slug) => eligibleSlugs.has(slug)))
        .sort((a, b) => a.rank - b.rank || a.career.name.localeCompare(b.career.name, "es-CL"))
    : []

  const careerCargos = new Set(careerMatches.flatMap(({ career }) => career.cargoSlugs))
  const matches = normalized
    ? eligible
        .map((cargo) => ({ cargo, rank: salaryMatchRank(normalized, cargo) }))
        .filter(({ cargo, rank }) => Number.isFinite(rank) || careerCargos.has(cargo.slug))
        .sort((a, b) => (a.rank === b.rank ? 0 : a.rank - b.rank))
        .map(({ cargo }) => cargo)
    : eligible

  const hasMore = matches.length > visibleCount

  // Escala común para las micro-barras de distribución P25 - P50 - P75
  const maxAxisValue = useMemo(() => {
    let maxVal = 2_500_000
    for (const grp of groups) {
      const st = grp.byRegion[region] ?? grp.byRegion.nacional
      if (st?.p75 && st.p75 > maxVal) maxVal = st.p75
      if (st?.media && st.media > maxVal) maxVal = st.media
    }
    return Math.ceil(maxVal * 1.08)
  }, [groups, region])

  function updateQuery(value: string) {
    setQuery(value)
    setVisibleCount(PAGE_SIZE)
  }

  function clearSearch() {
    updateQuery("")
    setCategory("")
    searchRef.current?.focus()
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background shadow-[0_20px_48px_-34px_rgb(0_0_0/0.16)]">
      {/* Cabecera de filtros con menús flotantes a medida */}
      <div className="border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid gap-1.5 sm:col-span-2 lg:col-span-1">
            <label htmlFor={`${id}-search`} className="text-xs font-medium text-foreground">
              Cargo, oficio o carrera
            </label>
            <div className="relative flex items-center">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={searchRef}
                id={`${id}-search`}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(event) => updateQuery(event.target.value)}
                placeholder="Ej. analista, enfermería, logística, ventas…"
                className="h-11 w-full rounded-xl border border-black/[0.1] bg-background pr-9 pl-9.5 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => updateQuery("")}
                  aria-label="Borrar búsqueda"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <SalaryRegionFilter
            regions={regions}
            value={region}
            onChange={setRegion}
            totalsByRegion={totals}
          />

          <SalaryCategoryFilter
            groups={activeCategories}
            value={category}
            region={region}
            onChange={(code) => {
              setCategory(code)
              setVisibleCount(PAGE_SIZE)
            }}
          />
        </div>

        {/* Barra rápida de categorías y búsquedas frecuentes */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="no-scrollbar flex flex-wrap items-center gap-1.5 max-md:relative max-md:max-w-full max-md:flex-nowrap max-md:overflow-x-auto" role="group" aria-label="Atajos de categoría">
            <button
              type="button"
              aria-pressed={category === ""}
              onClick={() => {
                setCategory("")
                setVisibleCount(PAGE_SIZE)
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors max-md:inline-flex max-md:min-h-11 max-md:shrink-0 max-md:items-center max-md:whitespace-nowrap",
                category === ""
                  ? "border-foreground bg-foreground text-background"
                  : "border-black/[0.08] bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              Todos ({cargos.length})
            </button>
            {activeCategories.slice(0, 5).map((grp) => {
              const active = category === grp.code
              return (
                <button
                  key={grp.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCategory(active ? "" : grp.code)
                    setVisibleCount(PAGE_SIZE)
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors max-md:inline-flex max-md:min-h-11 max-md:shrink-0 max-md:items-center max-md:whitespace-nowrap",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-black/[0.08] bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {grp.shortName}
                </button>
              )
            })}
          </div>

          {!normalized && !category && (
            <div className="hidden flex-wrap items-center gap-1.5 xl:flex">
              <span className="text-xs text-muted-foreground">Búsquedas rápidas:</span>
              {EXAMPLES.slice(0, 3).map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => updateQuery(ex)}
                  className="rounded-lg border border-dashed border-black/15 bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-foreground hover:text-foreground"
                >
                  {ex}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sub-barra de estado y selector Mediana / Promedio */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground" role="status">
            {matches.length === 1 ? "1 cargo encontrado" : `${matches.length} cargos disponibles`}
          </p>
          <p className="text-xs text-muted-foreground">
            {currentRegion.name} · Dato del grupo INE ESI (sueldo líquido mensual y rango P25 a P75)
          </p>
        </div>
        <SalaryMetricPicker metric={metric} onChange={setMetric} />
      </div>

      {/* Puente cuando la persona escribe el nombre de una carrera */}
      {careerMatches.length > 0 && (
        <div className="border-b border-black/[0.07] bg-[#FAFAFA] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <GraduationCapIcon className="size-4" aria-hidden="true" />
              Fichas de carreras relacionadas:
            </span>
            {careerMatches.map(({ career }) => (
              <Link
                key={career.slug}
                href={`/carreras/${career.slug}`}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/[0.08] bg-background px-2.5 font-medium text-foreground transition-colors hover:border-foreground"
              >
                {career.name}
                <ArrowRightIcon className="size-3" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Lista visual de cargos con micro-gráfico de rango P25 - P50 - P75 */}
      {matches.length > 0 ? (
        <>
          <ul id={`${id}-results`} className="divide-y divide-black/[0.06]">
            {matches.slice(0, visibleCount).map((cargo) => {
              const group = groupsByCode.get(cargo.groupCode)!
              const regStats = group.byRegion[region]
              const natStats = group.byRegion.nacional
              const value = regStats?.[metric] ?? null
              const natValue = natStats?.[metric] ?? null
              const p25 = regStats?.p25 ?? null
              const p75 = regStats?.p75 ?? null
              const regional = cargo.regions.includes(region)
              const href = `/sueldos/${cargo.slug}${regional ? `/${region}` : ""}`

              const deltaVsNat =
                region !== "nacional" && value !== null && natValue !== null && natValue > 0
                  ? Math.round(((value - natValue) / natValue) * 100)
                  : null

              return (
                <li key={cargo.slug}>
                  <Link
                    href={href}
                    prefetch={false}
                    className="group grid items-center gap-3 px-4 py-4 transition-colors hover:bg-[#FAFAFA] sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]"
                  >
                    {/* Identidad del cargo */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[0.9375rem] font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">
                          {cargo.name}
                        </p>
                        <span className="rounded-md border border-black/[0.07] bg-[#F5F5F3] px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                          {group.shortName}
                        </span>
                      </div>
                      {cargo.synonyms.length > 0 && (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          También: {cargo.synonyms.slice(0, 3).join(", ")}
                        </p>
                      )}
                    </div>

                    {/* Micro-barra de rango P25 - [Métrica] - P75 */}
                    <div className="hidden lg:block" aria-hidden="true">
                      {value !== null ? (
                        <div className="space-y-1">
                          <div className="relative h-2.5 rounded-full bg-[#EFEFED]">
                            {p25 !== null && p75 !== null && p75 > p25 && (
                              <span
                                className="absolute inset-y-0 rounded-full bg-foreground/22"
                                style={{
                                  left: `${(p25 / maxAxisValue) * 100}%`,
                                  width: `${Math.max(3, ((p75 - p25) / maxAxisValue) * 100)}%`,
                                }}
                              />
                            )}
                            <span
                              className="absolute -top-0.5 h-3.5 w-1 -translate-x-1/2 rounded-full bg-foreground"
                              style={{ left: `${Math.min(97, (value / maxAxisValue) * 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                            <span>{p25 !== null ? `P25 ${formatCLPShort(p25)}` : "Grupo CIUO"}</span>
                            <span>{p75 !== null ? `P75 ${formatCLPShort(p75)}` : ""}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Muestra regional insuficiente</span>
                      )}
                    </div>

                    {/* Monto principal + variación frente a Chile */}
                    <div className="flex items-center justify-between gap-4 lg:justify-end">
                      <div className="text-left tabular-nums lg:text-right">
                        <div className="flex items-center gap-2 lg:justify-end">
                          {deltaVsNat !== null && deltaVsNat !== 0 && (
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold",
                                deltaVsNat > 0
                                  ? "bg-foreground text-background"
                                  : "bg-muted text-muted-foreground",
                              )}
                            >
                              {deltaVsNat > 0 ? `+${deltaVsNat}%` : `${deltaVsNat}%`} vs Chile
                            </span>
                          )}
                          {value !== null ? (
                            <p className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                              {formatCLP(value)}
                            </p>
                          ) : (
                            <div className="text-sm">{noData}</div>
                          )}
                        </div>
                        <p className="text-[0.6875rem] text-muted-foreground">
                          {salaryMetricLabels[metric]} del grupo INE ESI
                          {region !== "nacional" && !regional ? " · Ficha nacional" : ""}
                        </p>
                      </div>

                      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-black/[0.09] bg-background transition-transform group-hover:translate-x-0.5 group-hover:border-foreground/30">
                        <ArrowRightIcon aria-hidden="true" className="size-4 text-foreground" />
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>

          {matches.length > PAGE_SIZE && (
            <div className="border-t border-black/[0.07] bg-[#FAFAFA] p-4 text-center sm:px-6">
              <Button
                type="button"
                variant="outline"
                className="min-h-10 rounded-full bg-background px-5 text-xs font-semibold"
                aria-controls={`${id}-results`}
                onClick={() => setVisibleCount(hasMore ? matches.length : PAGE_SIZE)}
              >
                {hasMore ? `Mostrar los ${matches.length} cargos` : "Mostrar menos cargos"}
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="px-4 py-12 text-center sm:px-6">
          <p className="text-base font-semibold">No encontramos cargos con esos filtros</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Prueba otro término, un sinónimo o limpia el filtro de grupo ocupacional.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={clearSearch}
            className="mt-4 min-h-10 rounded-full px-5 text-xs"
          >
            Restablecer búsqueda
          </Button>
        </div>
      )}
    </div>
  )
}

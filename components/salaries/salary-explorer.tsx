"use client"

import { ArrowRightIcon, SearchIcon } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatCLP } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import { salaryMatchRank, type SearchCareer, type SearchRegion } from "@/lib/salary-search"
import { salaryMetricLabels, SalaryMetricPicker, SalaryRegionFilter, type SalaryGroup, type SalaryMetric } from "./explorer-filters"

export interface SalaryCargo {
  slug: string
  name: string
  synonyms: string[]
  groupCode: string
  regions: string[]
}

const examples = ["Analista de datos", "Ingeniería comercial", "Enfermería"]
const pageSize = 6

export function SalaryExplorer({ cargos, careers, groups, regions, noData }: {
  cargos: SalaryCargo[]
  careers: SearchCareer[]
  groups: SalaryGroup[]
  regions: SearchRegion[]
  noData: ReactNode
}) {
  const id = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const resultsRef = useRef<HTMLParagraphElement>(null)
  const [query, setQuery] = useState("")
  const [region, setRegion] = useState("nacional")
  const [category, setCategory] = useState("")
  const [metric, setMetric] = useState<SalaryMetric>("p50")
  const [visibleCount, setVisibleCount] = useState(pageSize)

  const normalized = normalizeText(query)
  const currentRegion = regions.find(({ slug }) => slug === region)!
  const groupsByCode = new Map(groups.map((group) => [group.code, group]))
  const categories = new Set(cargos.map(({ groupCode }) => groupCode))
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
      .sort((a, b) => a.rank === b.rank ? 0 : a.rank - b.rank)
      .map(({ cargo }) => cargo)
    : eligible
  const hasMore = matches.length > visibleCount

  function updateQuery(value: string) {
    setQuery(value)
    setVisibleCount(pageSize)
  }

  function clearSearch() {
    updateQuery("")
    setCategory("")
    searchRef.current?.focus()
  }

  return (
    <div className="overflow-hidden rounded-2xl border bg-background shadow-[0_18px_36px_-32px_#0005] sm:rounded-[1.5rem]">
      <div className="border-b bg-muted/45 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-3">
          <div className="grid gap-2 sm:col-span-2 lg:col-span-1">
            <Label htmlFor={`${id}-search`}>Cargo o carrera</Label>
            <div className="relative">
              <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                id={`${id}-search`}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(event) => updateQuery(event.target.value)}
                placeholder="Ej. analista de datos"
                className="h-11 bg-background pl-9"
              />
            </div>
          </div>
          <SalaryRegionFilter regions={regions} value={region} onChange={setRegion} />
          <div className="grid gap-2">
            <Label htmlFor={`${id}-group`}>Categoría</Label>
            <NativeSelect
              id={`${id}-group`}
              value={category}
              onChange={(event) => {
                setCategory(event.target.value)
                setVisibleCount(pageSize)
              }}
              className="w-full [&_select]:h-11 [&_select]:bg-background"
            >
              <NativeSelectOption value="">Todas las categorías</NativeSelectOption>
              {groups.filter(({ code }) => categories.has(code)).map(({ code, shortName }) => (
                <NativeSelectOption key={code} value={code}>{shortName}</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>
        {!normalized && !category && (
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="mr-1 text-sm text-muted-foreground">Prueba con</span>
            {examples.map((example) => (
              <Button key={example} type="button" variant="outline" size="sm" onClick={() => {
                updateQuery(example)
                resultsRef.current?.focus({ preventScroll: true })
              }} className="h-10 rounded-full shadow-none">
                {example}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p ref={resultsRef} tabIndex={-1} className="font-medium" role="status">{matches.length === 1 ? "1 cargo encontrado" : `${matches.length} cargos encontrados`}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{currentRegion.name} · Sueldo líquido mensual</p>
        </div>
        <SalaryMetricPicker metric={metric} onChange={setMetric} />
      </div>

      {careerMatches.length > 0 && (
        <div className="border-b bg-muted/40 px-4 py-3 text-sm sm:px-6">
          <p className="text-muted-foreground">Guías de las carreras encontradas</p>
          <ul className="mt-0.5 flex flex-wrap gap-x-5">
            {careerMatches.map(({ career }) => (
              <li key={career.slug}>
                <Link href={`/carreras/${career.slug}`} className="inline-flex min-h-10 items-center gap-1.5 font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
                  {career.name} <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {matches.length > 0 ? (
        <>
          <ul id={`${id}-results`} className="divide-y">
            {matches.slice(0, visibleCount).map((cargo) => {
              const group = groupsByCode.get(cargo.groupCode)!
              const value = group.byRegion[region]?.[metric]
              const regional = cargo.regions.includes(region)
              const href = `/sueldos/${cargo.slug}${regional ? `/${region}` : ""}`
              return (
                <li key={cargo.slug}>
                  <Link
                    href={href}
                    prefetch={false}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 outline-offset-[-3px] transition-colors hover:bg-muted/65 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-5 sm:px-6"
                  >
                    <div className="min-w-0">
                      <p className="text-[0.9375rem] font-semibold group-hover:underline group-hover:underline-offset-4 sm:text-base">{cargo.name}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground"><span className="sr-only">Grupo ocupacional: </span>{group.shortName}</p>
                    </div>
                    <div className="row-span-2 flex size-8 items-center justify-center rounded-full border transition-colors group-hover:border-foreground/20 group-hover:bg-background sm:row-span-1 sm:size-9">
                      <ArrowRightIcon aria-hidden="true" className="size-4" />
                      {region !== "nacional" && !regional && <span className="sr-only">Abrir ficha nacional</span>}
                    </div>
                    <div className="text-sm tabular-nums sm:col-start-2 sm:row-start-1 sm:text-right">
                      {value != null ? <p className="font-semibold">{formatCLP(value)}</p> : noData}
                      <p className="mt-0.5 text-xs text-muted-foreground">{salaryMetricLabels[metric]} del grupo</p>
                      {region !== "nacional" && !regional && <p aria-hidden="true" className="mt-0.5 text-xs text-muted-foreground">Ver ficha nacional</p>}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
          {matches.length > pageSize && (
            <div className="border-t p-4 text-center sm:px-6">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                aria-controls={`${id}-results`}
                onClick={() => setVisibleCount(hasMore ? matches.length : pageSize)}
              >
                {hasMore ? `Ver los ${matches.length} cargos` : "Ver menos cargos"}
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="px-4 py-9 text-center sm:px-6">
          <p className="font-semibold">No encontramos cargos con esos filtros</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Prueba otro nombre de cargo o selecciona todas las categorías.</p>
          <Button type="button" variant="outline" onClick={clearSearch} className="mt-4 h-11">Limpiar búsqueda y categoría</Button>
        </div>
      )}
    </div>
  )
}

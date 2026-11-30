"use client"

import { ArrowUpRightIcon, MapPinIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState, type ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatPp, formatRate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { DataBar } from "./data-bar"
import { RegionOccupationChanges, type ChangeRow } from "./region-occupation-changes"

export interface LabourRegion {
  slug: string
  name: string
  unemployment: number | null
  informality: number | null
  annual: number | null
  changes: ChangeRow[]
}

const metrics = {
  unemployment: {
    label: "Desempleo",
    title: "Desempleo por región",
    description: "Proporción de la fuerza de trabajo que está desocupada.",
  },
  informality: {
    label: "Informalidad",
    title: "Informalidad por región",
    description: "Proporción de las personas ocupadas que tienen un empleo informal.",
  },
  annual: {
    label: "Cambio anual",
    title: "Variación del desempleo en 12 meses",
    description: "Diferencia en puntos porcentuales frente al mismo trimestre del año anterior, calculada a partir de los microdatos de la ENE.",
  },
} as const
const metricKeys = ["unemployment", "informality", "annual"] as const
type Metric = (typeof metricKeys)[number]
type Order = "geographic" | "highest" | "lowest"

const info = "text-sm leading-relaxed text-muted-foreground"
const selectStyle = "w-full [&>select]:h-11 [&>select]:rounded-xl [&>select]:bg-background"

function RegionPicker({ regions, selected, onChange, label }: {
  regions: LabourRegion[]
  selected: string
  onChange: (slug: string) => void
  label: string
}) {
  const id = useId()
  return (
    <div className="w-full sm:w-52">
      <Label htmlFor={id} className="mb-2">{label}</Label>
      <NativeSelect id={id} className={selectStyle} value={selected} onChange={(event) => onChange(event.target.value)}>
        {regions.map(({ slug, name }) => <NativeSelectOption key={slug} value={slug}>{name}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  )
}

function RegionalSummary({ current, national }: { current: LabourRegion; national: LabourRegion }) {
  const isNational = current.slug === national.slug
  const gap = !isNational && current.unemployment !== null && national.unemployment !== null
    ? Math.round((current.unemployment - national.unemployment) * 10) / 10
    : null

  return (
    <aside id="resumen-regional" className="scroll-mt-3 rounded-2xl border bg-background p-4 sm:p-5" aria-label="Resumen de la región seleccionada" aria-live="polite">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <MapPinIcon className="size-4" aria-hidden="true" />
        {isNational ? "Referencia nacional" : "Región seleccionada"}
      </div>
      <h3 className="display mt-2 text-3xl sm:text-4xl">{current.name}</h3>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:mt-5 lg:grid-cols-1 lg:divide-y lg:gap-y-0">
        {metricKeys.map((key) => {
          const value = current[key]
          const label = key === "annual" ? "Cambio anual del desempleo" : key === "informality" ? "Ocupación informal" : "Desempleo"
          return (
            <div key={key} className="lg:py-3 first:lg:pt-0 last:lg:pb-0">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-2xl leading-none font-semibold tabular-nums">
                {value === null ? <span className="text-base text-muted-foreground">Sin dato</span> : key === "annual" ? formatPp(value) : formatRate(value)}
              </dd>
              {key === "unemployment" && gap !== null && (
                <dd className="mt-1 text-xs text-muted-foreground tabular-nums">{formatPp(gap)} respecto de Chile</dd>
              )}
            </div>
          )
        })}
      </dl>
      <Link href={isNational ? "/sueldos" : `/sueldos/region/${current.slug}`} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:no-underline">
        {isNational ? "Ver sueldos en Chile" : "Ver sueldos de la región"} <ArrowUpRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </aside>
  )
}

export function RegionExplorer({ regions, defaultRegion, totalGroups, regionSources, regionalTable, occupationSource }: {
  regions: LabourRegion[]
  defaultRegion: string
  totalGroups: number
  regionSources: ReactNode
  regionalTable: ReactNode
  occupationSource: ReactNode
}) {
  const orderId = useId()
  const [slug, setSlug] = useState(defaultRegion)
  const [metric, setMetric] = useState<Metric>("unemployment")
  const [order, setOrder] = useState<Order>("geographic")
  const national = regions.find((region) => region.slug === "nacional")
  if (!national) return null
  const current = regions.find((region) => region.slug === slug) ?? national
  const config = metrics[metric]
  const signed = metric === "annual"
  const regional = regions.filter((region) => region.slug !== national.slug)
  const maxValue = Math.max(0, ...(signed ? [] : [national[metric] ?? 0]), ...regional.map((region) => Math.abs(region[metric] ?? 0)))
  const step = signed ? 1 : metric === "informality" ? 10 : 2
  const max = Math.max(step, Math.ceil(maxValue / step) * step)
  const format = signed ? formatPp : formatRate
  const ranked = order === "geographic" ? regional : [...regional].sort((a, b) => {
    const left = a[metric]
    const right = b[metric]
    if (left === null || right === null) return Number(left === null) - Number(right === null)
    return order === "highest" ? right - left : left - right
  })
  const row = "grid w-full grid-cols-[minmax(4.8rem,0.95fr)_minmax(0,1.7fr)_3.7rem] items-center gap-2 sm:grid-cols-[minmax(7rem,0.85fr)_minmax(0,2fr)_4.5rem] sm:gap-3"

  return (
    <>
      <section id="regiones" aria-labelledby="regiones-titulo" className="scroll-mt-3 border-b bg-muted/45" data-cta-anchor>
        <div className="container-page py-12 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 id="regiones-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Compara las regiones</h2>
              <p className={cn(info, "mt-3")}>Selecciona una región en el menú o en el gráfico para ver sus indicadores.</p>
            </div>
            <RegionPicker label="Región para consultar" regions={regions} selected={current.slug} onChange={setSlug} />
          </div>
          <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:gap-6">
            <div className="order-2 min-w-0 rounded-2xl border bg-background p-3 sm:p-5 lg:order-1">
              <div role="group" aria-label="Indicador" className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:flex sm:w-fit">
                {metricKeys.map((key) => (
                  <button key={key} type="button" aria-pressed={key === metric} onClick={() => setMetric(key)}
                    className={cn("min-h-10 rounded-lg px-2 text-xs font-medium transition-colors sm:px-4 sm:text-sm",
                      key === metric ? "bg-foreground text-background" : "text-muted-foreground hover:bg-background hover:text-foreground")}>
                    {metrics[key].label}
                  </button>
                ))}
              </div>
              <figure aria-label={config.title}>
                <figcaption className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div className="max-w-md">
                    <h3 className="text-lg font-semibold">{config.title}</h3>
                    <p className={cn(info, "mt-1")}>{config.description}</p>
                  </div>
                  <div className="min-w-36">
                    <Label htmlFor={orderId} className="mb-1.5 text-xs">Orden</Label>
                    <NativeSelect id={orderId} value={order} className={selectStyle} onChange={(event) => setOrder(event.target.value as Order)}>
                      <NativeSelectOption value="geographic">Norte a sur</NativeSelectOption>
                      <NativeSelectOption value="highest">Mayor a menor</NativeSelectOption>
                      <NativeSelectOption value="lowest">Menor a mayor</NativeSelectOption>
                    </NativeSelect>
                  </div>
                </figcaption>
                {!signed && national[metric] !== null && (
                  <p className="mb-2 inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <span aria-hidden="true" className="h-3 border-l border-dashed border-foreground" />
                    Chile {format(national[metric])}
                  </p>
                )}
                <div className={cn(row, "px-1.5 pb-1 text-[0.6875rem] text-muted-foreground tabular-nums sm:px-2")} aria-hidden="true">
                  <span />
                  <span className="relative flex justify-between">
                    <span>{signed ? format(-max) : "0%"}</span>
                    {signed && <span className="absolute left-1/2 -translate-x-1/2">0</span>}
                    <span>{format(max)}</span>
                  </span>
                </div>
                <ol aria-label="Regiones comparadas" className="space-y-0.5">
                  {ranked.map((region) => {
                    const active = current.slug === region.slug
                    const value = region[metric]
                    return (
                      <li key={region.slug}>
                        <button type="button" aria-pressed={active} onClick={() => setSlug(region.slug)}
                          className={cn(row, "min-h-10 rounded-lg border border-transparent px-1.5 text-left hover:bg-muted/60 sm:px-2",
                            active && "border-border bg-muted/70")}>
                          <span className={cn("wrap-anywhere text-xs leading-tight sm:text-sm", active && "font-semibold")}>{region.name}</span>
                          <DataBar value={value} max={max} signed={signed} reference={signed ? null : national[metric]} highlighted={active} />
                          <span className={cn("text-right text-xs font-medium tabular-nums", value === null && "text-muted-foreground")}>{value === null ? "Sin dato" : format(value)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
                <a href="#resumen-regional" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:no-underline lg:hidden">
                  Ver resumen de {current.name}
                </a>
              </figure>
              <div className="mt-4 space-y-2 border-t pt-4">{regionSources}</div>
            </div>
            <div className="order-1 lg:sticky lg:top-24 lg:order-2">
              <RegionalSummary current={current} national={national} />
              <a href="#cambios" className="mt-2 inline-flex min-h-11 items-center px-1 text-sm font-medium underline underline-offset-4 hover:no-underline">
                Ver cambios por ocupación
              </a>
            </div>
          </div>
          <div className="mt-5">{regionalTable}</div>
        </div>
      </section>

      <section id="cambios" aria-labelledby="cambios-titulo" className="container-page scroll-mt-3 py-12 sm:py-16" data-cta-anchor>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h2 id="cambios-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Qué ocupaciones ganan o pierden empleo</h2>
            <p className={cn(info, "mt-3 max-w-xl")}>Compara cuántas personas trabajan en cada grupo con el mismo trimestre del año anterior.</p>
          </div>
          <RegionPicker label="Región para los cambios" regions={regions} selected={current.slug} onChange={setSlug} />
        </div>
        <div className="mt-6">
          <RegionOccupationChanges name={current.name} rows={current.changes} totalGroups={totalGroups} />
        </div>
        <div className="mt-4">{occupationSource}</div>
      </section>
    </>
  )
}

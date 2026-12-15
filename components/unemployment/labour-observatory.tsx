"use client"

import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CompassIcon,
  DownloadIcon,
  MapPinIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  TableIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { Popover as PopoverPrimitive } from "radix-ui"
import { createContext, type ReactNode, useContext, useId, useMemo, useState } from "react"
import {
  formatCLP,
  formatCLPShort,
  formatNumber,
  formatPp,
  formatRate,
  formatSignedNumber,
  formatSignedPct,
} from "@/lib/format"
import { cn } from "@/lib/utils"

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9+#. ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export type Macrozone = "norte" | "centro" | "sur"

export interface CargoSampleItem {
  slug: string
  name: string
}

export interface OccupationChangeDetail {
  code: string
  name: string
  shortName: string
  employed: number
  change: number
  changePct: number
  informality: number | null
  medianSalary: number | null
  cargoSamples: CargoSampleItem[]
}

export interface ObservatoryTerritory {
  slug: string
  name: string
  officialName: string
  macrozone: Macrozone | "nacional"
  unemploymentRate: number | null
  unemploymentSe: number | null
  unemploymentN: number | null
  unemploymentQualityLabel: string | null
  unemploymentYearChangePp: number | null
  informalityRate: number | null
  informalitySe: number | null
  informalityYearChangePp: number | null
  medianSalary: number | null
  changes: OccupationChangeDetail[]
}

export interface NationalOccupationRow {
  code: string
  name: string
  shortName: string
  employed: number | null
  sharePct: number | null
  annualChange: number | null
  annualChangePct: number | null
  informality: number | null
  formality: number | null
  medianSalary: number | null
  p25Salary: number | null
  p75Salary: number | null
  cargoSamples: CargoSampleItem[]
}

const MACROZONE_NAMES: Record<Macrozone | "nacional", string> = {
  nacional: "Referencia país",
  norte: "Macrozona Norte",
  centro: "Zona Central",
  sur: "Sur y Austral",
}

const decimalFmt = new Intl.NumberFormat("es-CL", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

// Contexto liviano para sincronizar el territorio inspeccionado entre secciones.
interface ObservatoryContextValue {
  territories: ObservatoryTerritory[]
  heroSlug: string
  setHeroSlug: (slug: string) => void
  regionalSlug: string
  setRegionalSlug: (slug: string) => void
  changesSlug: string
  setChangesSlug: (slug: string) => void
  focusTerritory: (slug: string) => void
}

const ObservatoryContext = createContext<ObservatoryContextValue | null>(null)

export function ObservatoryProvider({
  territories,
  defaultRegionalSlug = "metropolitana",
  children,
}: {
  territories: ObservatoryTerritory[]
  defaultRegionalSlug?: string
  children: ReactNode
}) {
  const [heroSlug, setHeroSlug] = useState<string>("nacional")
  const [regionalSlug, setRegionalSlug] = useState<string>(defaultRegionalSlug)
  const [changesSlug, setChangesSlug] = useState<string>("nacional")

  const value = useMemo<ObservatoryContextValue>(
    () => ({
      territories,
      heroSlug,
      setHeroSlug,
      regionalSlug,
      setRegionalSlug,
      changesSlug,
      setChangesSlug,
      focusTerritory: (slug: string) => {
        setHeroSlug(slug)
        setChangesSlug(slug)
        if (slug !== "nacional") {
          setRegionalSlug(slug)
        }
      },
    }),
    [changesSlug, heroSlug, regionalSlug, territories],
  )

  return <ObservatoryContext.Provider value={value}>{children}</ObservatoryContext.Provider>
}

function useObservatory() {
  const ctx = useContext(ObservatoryContext)
  if (!ctx) {
    throw new Error("useObservatory debe usarse dentro de ObservatoryProvider")
  }
  return ctx
}

// Selector flotante de territorio con buscador integrado y vista previa de tasa INE.
function TerritoryPopoverPicker({
  territories,
  selectedSlug,
  onSelect,
  variant = "light",
  ariaLabel = "Seleccionar territorio",
}: {
  territories: ObservatoryTerritory[]
  selectedSlug: string
  onSelect: (slug: string) => void
  variant?: "light" | "dark"
  ariaLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const searchId = useId()

  const selected = territories.find((t) => t.slug === selectedSlug) ?? territories[0]
  const normalized = normalizeText(search)

  const filtered = useMemo(() => {
    if (!normalized) return territories
    return territories.filter(
      (t) =>
        normalizeText(t.name).includes(normalized) ||
        normalizeText(t.officialName).includes(normalized) ||
        normalizeText(MACROZONE_NAMES[t.macrozone]).includes(normalized),
    )
  }, [normalized, territories])

  const isDark = variant === "dark"

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "group inline-flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm",
            isDark
              ? "border-white/18 bg-white/8 text-white hover:border-white/35 hover:bg-white/14 focus-visible:outline-white"
              : "border-black/[0.12] bg-background text-foreground shadow-2xs hover:border-foreground/40 focus-visible:outline-ring",
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <MapPinIcon
              className={cn("size-3.5 shrink-0", isDark ? "text-neutral-300" : "text-muted-foreground")}
              aria-hidden="true"
            />
            <span className="truncate font-semibold">{selected?.name ?? "Seleccionar"}</span>
          </span>
          <ChevronDownIcon
            className={cn(
              "size-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180",
              isDark ? "text-neutral-300" : "text-muted-foreground",
            )}
            aria-hidden="true"
          />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            "z-50 w-72 overflow-hidden rounded-2xl border p-2 shadow-2xl",
            isDark
              ? "border-neutral-800 bg-[#181816] text-white"
              : "border-black/[0.12] bg-popover text-popover-foreground",
          )}
        >
          <div className="pb-2">
            <label htmlFor={searchId} className="sr-only">
              Filtrar región por nombre
            </label>
            <div
              className={cn(
                "flex items-center rounded-xl border px-2.5",
                isDark ? "border-white/15 bg-neutral-950" : "border-black/[0.1] bg-[#FAFAFA]",
              )}
            >
              <SearchIcon
                className={cn("size-3.5 shrink-0", isDark ? "text-neutral-400" : "text-muted-foreground")}
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar región o zona..."
                className={cn(
                  "h-9 w-full bg-transparent px-2 text-xs outline-none",
                  isDark
                    ? "text-white placeholder:text-neutral-400"
                    : "text-foreground placeholder:text-muted-foreground",
                )}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpiar filtro"
                  className={cn(
                    "cursor-pointer rounded p-1",
                    isDark ? "text-neutral-400 hover:text-white" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-72 space-y-0.5 overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <p
                className={cn(
                  "px-3 py-4 text-center text-xs",
                  isDark ? "text-neutral-300" : "text-muted-foreground",
                )}
              >
                No encontramos regiones con ese nombre.
              </p>
            ) : (
              filtered.map((item) => {
                const active = item.slug === selectedSlug
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => {
                      onSelect(item.slug)
                      setOpen(false)
                      setSearch("")
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                      isDark
                        ? active
                          ? "bg-white/16 font-semibold text-white"
                          : "text-neutral-200 hover:bg-white/8 hover:text-white"
                        : active
                          ? "bg-[#F2F2EF] font-semibold text-foreground"
                          : "text-foreground hover:bg-[#FAFAFA]",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{item.name}</span>
                      <span
                        className={cn(
                          "block truncate text-[0.6875rem] font-normal",
                          isDark ? "text-neutral-400" : "text-muted-foreground",
                        )}
                      >
                        {MACROZONE_NAMES[item.macrozone]}
                      </span>
                    </span>

                    <span className="inline-flex shrink-0 items-center gap-2">
                      {item.unemploymentRate !== null && (
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 text-[0.6875rem] font-medium tabular-nums",
                            isDark ? "bg-white/10 text-neutral-200" : "bg-[#EFEFED] text-foreground",
                          )}
                        >
                          {formatRate(item.unemploymentRate)}
                        </span>
                      )}
                      {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

type SortOrder = "geographic" | "lowest" | "highest"

const SORT_OPTIONS: { value: SortOrder; label: string; detail: string }[] = [
  { value: "geographic", label: "Norte a Sur", detail: "Orden geográfico oficial de Arica a Magallanes" },
  { value: "lowest", label: "Menor a mayor", detail: "Primero las regiones con la cifra más baja" },
  { value: "highest", label: "Mayor a menor", detail: "Primero las regiones con la cifra más alta" },
]

function SortPopoverPicker({
  value,
  onChange,
}: {
  value: SortOrder
  onChange: (next: SortOrder) => void
}) {
  const [open, setOpen] = useState(false)
  const current = SORT_OPTIONS.find((o) => o.value === value) ?? SORT_OPTIONS[0]

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Ordenar regiones"
          className="group inline-flex min-h-9.5 cursor-pointer items-center gap-2 rounded-xl border border-black/[0.1] bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <SlidersHorizontalIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span>Orden: {current.label}</span>
          <ChevronDownIcon
            className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-64 rounded-2xl border border-black/[0.12] bg-popover p-1.5 text-popover-foreground shadow-xl"
        >
          {SORT_OPTIONS.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={cn(
                  "flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors",
                  active ? "bg-[#F2F2EF]" : "hover:bg-[#FAFAFA]",
                )}
              >
                <span>
                  <span className="block text-xs font-semibold text-foreground">{opt.label}</span>
                  <span className="mt-0.5 block text-[0.6875rem] leading-snug text-muted-foreground">
                    {opt.detail}
                  </span>
                </span>
                {active && <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden="true" />}
              </button>
            )
          })}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

// ============================================================================
// ACTO 1: HERO EDITORIAL + CONSOLA INTERACTIVA DE PULSO LABORAL
// ============================================================================

const HERO_QUICK_SLUGS = [
  "nacional",
  "metropolitana",
  "antofagasta",
  "valparaiso",
  "biobio",
  "los-lagos",
  "magallanes",
]

export function LabourHeroStudio({
  quarterLabel,
  sourceUrl,
  territories: territoriesProp,
}: {
  quarterLabel: string
  sourceUrl: string
  territories?: ObservatoryTerritory[]
}) {
  const { heroSlug, focusTerritory, territories: ctxTerritories } = useObservatory()
  const territories = territoriesProp ?? ctxTerritories

  const national = territories.find((t) => t.slug === "nacional") ?? territories[0]
  const active = territories.find((t) => t.slug === heroSlug) ?? national
  const isNational = active.slug === "nacional"

  const quickItems = useMemo(
    () =>
      HERO_QUICK_SLUGS.map((slug) => territories.find((t) => t.slug === slug)).filter(
        (t): t is ObservatoryTerritory => Boolean(t),
      ),
    [territories],
  )

  const gapVsNational =
    !isNational && active.unemploymentRate !== null && national.unemploymentRate !== null
      ? Math.round((active.unemploymentRate - national.unemploymentRate) * 10) / 10
      : null

  const formalityRate =
    active.informalityRate !== null ? Math.max(0, Math.round((100 - active.informalityRate) * 10) / 10) : null

  const topGain = useMemo(() => {
    const positives = active.changes.filter((c) => c.change > 0).sort((a, b) => b.change - a.change)
    return positives[0] ?? null
  }, [active.changes])

  return (
    <section
      aria-labelledby="desempleo-titulo"
      data-cta-anchor
      data-hero-wash className="relative overflow-x-clip border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-12 pb-12 sm:pt-18 sm:pb-16 lg:pt-22 lg:pb-20"
    >
      <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-12">
          {/* Columna izquierda: autoridad editorial y navegación territorial rápida */}
          <div className="lg:pt-2">
            <p className="text-xs font-medium tracking-wide text-muted-foreground">
              INE · Encuesta Nacional de Empleo · Trimestre móvil{" "}
              <strong className="font-semibold text-foreground">{quarterLabel}</strong>
              {national.unemploymentN !== null && (
                <span className="hidden sm:inline"> · n = {formatNumber(national.unemploymentN)} registros</span>
              )}
            </p>

            <h1
              id="desempleo-titulo"
              className="display mt-4 text-[clamp(2.85rem,7.6vw,5.15rem)] leading-[0.95] tracking-[-0.025em] text-foreground"
            >
              Pulso del empleo
              <span className="block">
                y desocupación <em className="italic">en Chile</em>.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Compara desempleo e informalidad en las 16 regiones, revisa qué grupos ocupacionales sumaron o perdieron puestos en doce meses y cruza cada sector con su mediana salarial líquida.
            </p>

            {/* Selector rápido conectado a la consola y a las secciones inferiores */}
            <div className="mt-6">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Cargar territorio en la consola en vivo:
              </p>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Territorios rápidos">
                {quickItems.map((item) => {
                  const isCurrent = item.slug === active.slug
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      aria-pressed={isCurrent}
                      onClick={() => focusTerritory(item.slug)}
                      className={cn(
                        "inline-flex min-h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        isCurrent
                          ? "border-foreground bg-foreground text-background"
                          : "border-black/[0.1] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                      )}
                    >
                      <span>{item.slug === "nacional" ? "Todo Chile" : item.name}</span>
                      {item.unemploymentRate !== null && (
                        <span
                          className={cn(
                            "tabular-nums",
                            isCurrent ? "text-background/80" : "text-foreground/75",
                          )}
                        >
                          {formatRate(item.unemploymentRate)}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3 sm:gap-4">
              <a
                href="#regiones"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Comparar las 16 regiones
                <ArrowDownIcon className="size-4" aria-hidden="true" />
              </a>
              <a
                href="#cambios"
                className="inline-flex h-11 items-center rounded-full border border-black/[0.12] bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Cambios por ocupación
              </a>
              <Link
                href="/datos/descargas"
                className="inline-flex min-h-10 items-center gap-1.5 px-1 text-xs font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground sm:text-sm"
              >
                <DownloadIcon className="size-3.5" aria-hidden="true" />
                Descargar CSV abiertos
              </Link>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
              Cálculos propios a partir de los microdatos trimestrales de la{" "}
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener"
                className="underline underline-offset-3 hover:text-foreground"
              >
                Encuesta Nacional de Empleo del INE
                <span className="sr-only"> (abre en una pestaña nueva)</span>
              </a>
              . Solo se publican cruces que cumplen el estándar muestral del INE.
            </p>
          </div>

          {/* Columna derecha: Consola de precisión oscura */}
          <div
            aria-live="polite"
            className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.6)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-[0.6875rem] font-medium tracking-wide text-neutral-300 uppercase">
                  {MACROZONE_NAMES[active.macrozone]} · Trimestre {quarterLabel}
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-white sm:text-base">
                  {active.officialName}
                </p>
              </div>

              <TerritoryPopoverPicker
                territories={territories}
                selectedSlug={active.slug}
                onSelect={focusTerritory}
                variant="dark"
                ariaLabel="Cambiar territorio en la consola de pulso laboral"
              />
            </div>

            <div className="p-5 sm:p-6">
              <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
                {/* Indicador 1: Desocupación */}
                <div>
                  <dt className="text-xs font-medium text-neutral-300">Tasa de desocupación</dt>
                  <dd className="mt-1.5 flex items-baseline gap-2.5">
                    <span className="text-[clamp(2.5rem,6vw,3.35rem)] leading-none font-semibold tracking-tight text-white tabular-nums">
                      {active.unemploymentRate !== null ? formatRate(active.unemploymentRate) : "Sin muestra"}
                    </span>
                    {gapVsNational !== null && (
                      <span className="rounded-md bg-white/12 px-2 py-0.5 text-xs font-semibold text-neutral-100 tabular-nums">
                        {formatPp(gapVsNational)} vs país
                      </span>
                    )}
                  </dd>
                  <dd className="mt-2 space-y-0.5 text-xs text-neutral-300 tabular-nums">
                    {active.unemploymentYearChangePp !== null ? (
                      <p>
                        <strong className="font-semibold text-white">
                          {formatPp(active.unemploymentYearChangePp)}
                        </strong>{" "}
                        frente al mismo trimestre del año anterior
                      </p>
                    ) : (
                      <p>Variación anual no disponible para este cruce</p>
                    )}
                    {active.unemploymentSe !== null && (
                      <p className="text-[0.6875rem] text-neutral-400">
                        Error estándar ±{decimalFmt.format(active.unemploymentSe)} pp
                        {active.unemploymentN !== null ? ` · muestra n = ${formatNumber(active.unemploymentN)}` : ""}
                      </p>
                    )}
                  </dd>
                </div>

                {/* Indicador 2: Ocupación informal */}
                <div className="border-t border-white/12 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                  <dt className="text-xs font-medium text-neutral-300">Ocupación informal</dt>
                  <dd className="mt-1.5 text-[clamp(2.5rem,6vw,3.35rem)] leading-none font-semibold tracking-tight text-neutral-100 tabular-nums">
                    {active.informalityRate !== null ? formatRate(active.informalityRate) : "Sin muestra"}
                  </dd>
                  <dd className="mt-2 space-y-0.5 text-xs text-neutral-300 tabular-nums">
                    {active.informalityYearChangePp !== null ? (
                      <p>
                        <strong className="font-semibold text-white">
                          {formatPp(active.informalityYearChangePp)}
                        </strong>{" "}
                        en 12 meses
                      </p>
                    ) : (
                      <p>Proporción de ocupados sin cobertura previsional o de salud</p>
                    )}
                    {active.informalitySe !== null && (
                      <p className="text-[0.6875rem] text-neutral-400">
                        Error estándar ±{decimalFmt.format(active.informalitySe)} pp
                      </p>
                    )}
                  </dd>
                </div>
              </dl>

              {/* Barra estructural de Empleo Formal vs Informal */}
              {formalityRate !== null && active.informalityRate !== null && (
                <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-neutral-200">
                      Calidad contractual de quienes trabajan en {isNational ? "Chile" : active.name}
                    </span>
                    <span className="font-semibold text-white tabular-nums">
                      {formatRate(formalityRate)} formal
                    </span>
                  </div>
                  <div
                    className="mt-2.5 flex h-3 overflow-hidden rounded-full bg-white/12"
                    aria-hidden="true"
                  >
                    <span
                      className="h-full bg-white transition-[width] duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, formalityRate))}%` }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-[0.6875rem] text-neutral-300 tabular-nums">
                    <span>Empleo formal: {formatRate(formalityRate)}</span>
                    <span>Empleo informal: {formatRate(active.informalityRate)}</span>
                  </div>
                </div>
              )}

              {/* Cruce inmediato: Mediana salarial ESI + Grupo en mayor expansión */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="text-[0.6875rem] font-medium text-neutral-300">
                    Mediana líquida mensual (INE ESI)
                  </p>
                  <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                    {active.medianSalary !== null ? formatCLP(active.medianSalary) : "Sin muestra"}
                  </p>
                  <Link
                    href={isNational ? "/sueldos" : `/sueldos/region/${active.slug}`}
                    className="mt-1.5 inline-flex items-center gap-1 text-[0.6875rem] font-medium text-neutral-200 underline decoration-white/30 underline-offset-3 hover:text-white hover:decoration-white"
                  >
                    {isNational ? "Explorar sueldos en Chile" : `Ver sueldos en ${active.name}`}
                    <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                  </Link>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="text-[0.6875rem] font-medium text-neutral-300">
                    Mayor creación anual en {isNational ? "Chile" : active.name}
                  </p>
                  {topGain ? (
                    <>
                      <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                        {formatSignedNumber(topGain.change)}{" "}
                        <span className="text-xs font-normal text-neutral-300">
                          ({formatSignedPct(topGain.changePct)})
                        </span>
                      </p>
                      <p className="mt-1 truncate text-[0.6875rem] text-neutral-300" title={topGain.name}>
                        {topGain.shortName}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 text-sm font-medium text-neutral-200">Sin alza fiable desagregada</p>
                      <a
                        href="#cambios"
                        className="mt-1.5 inline-flex items-center gap-1 text-[0.6875rem] text-neutral-300 underline underline-offset-3 hover:text-white"
                      >
                        Revisar detalle ocupacional
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 bg-white/[0.03] px-5 py-3.5 text-xs sm:px-6">
              <a
                href="#cambios"
                className="inline-flex items-center gap-1 font-medium text-neutral-200 underline-offset-4 hover:text-white hover:underline"
              >
                Ver los {active.changes.length} grupos medibles en {isNational ? "Chile" : active.name}
                <ArrowDownIcon className="size-3.5" aria-hidden="true" />
              </a>

              <Link
                href="/registro?seguir=%2Fapp%2Fempleos"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-950 transition-colors hover:bg-neutral-200"
              >
                Buscar ofertas abiertas
                <ArrowRightIcon className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ============================================================================
// ACTO 2: TABLERO TERRITORIAL DE 3 DIMENSIONES (DESEMPLEO · INFORMALIDAD · 12M)
// ============================================================================

type RegionalMetric = "unemploymentRate" | "informalityRate" | "unemploymentYearChangePp"

const REGIONAL_METRICS: {
  id: RegionalMetric
  label: string
  shortLabel: string
  question: string
  description: string
}[] = [
  {
    id: "unemploymentRate",
    label: "Desocupación (%)",
    shortLabel: "Desocupación",
    question: "¿Qué proporción de la fuerza laboral busca trabajo en cada región?",
    description: "Porcentaje de personas en la fuerza de trabajo que no tenían empleo y buscaron uno activamente.",
  },
  {
    id: "informalityRate",
    label: "Ocupación informal (%)",
    shortLabel: "Informalidad",
    question: "¿Dónde pesa más el empleo sin cobertura previsional ni de salud?",
    description: "Porcentaje de personas ocupadas cuyo vínculo laboral carece de cotizaciones de salud o pensión.",
  },
  {
    id: "unemploymentYearChangePp",
    label: "Cambio en 12 meses (pp)",
    shortLabel: "Cambio 12m",
    question: "¿En qué regiones subió o bajó el desempleo frente al año pasado?",
    description: "Diferencia en puntos porcentuales respecto del mismo trimestre móvil del año anterior.",
  },
]

export function RegionalPulseBoard({
  territories: territoriesProp,
  sources,
}: {
  territories?: ObservatoryTerritory[]
  sources: ReactNode
}) {
  const { regionalSlug, setRegionalSlug, setChangesSlug, territories: ctxTerritories } = useObservatory()
  const territories = territoriesProp ?? ctxTerritories
  const [metric, setMetric] = useState<RegionalMetric>("unemploymentRate")
  const [zone, setZone] = useState<"todas" | Macrozone>("todas")
  const [order, setOrder] = useState<SortOrder>("geographic")
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart")

  const national = territories.find((t) => t.slug === "nacional") ?? territories[0]
  const onlyRegions = useMemo(() => territories.filter((t) => t.slug !== "nacional"), [territories])
  const selectedRegion =
    onlyRegions.find((t) => t.slug === regionalSlug) ?? onlyRegions[0] ?? national

  const metricMeta = REGIONAL_METRICS.find((m) => m.id === metric) ?? REGIONAL_METRICS[0]
  const isSigned = metric === "unemploymentYearChangePp"

  const filteredRegions = useMemo(() => {
    const byZone = zone === "todas" ? onlyRegions : onlyRegions.filter((r) => r.macrozone === zone)
    if (order === "geographic") return byZone
    return [...byZone].sort((a, b) => {
      const av = a[metric]
      const bv = b[metric]
      if (av === null || bv === null) return Number(av === null) - Number(bv === null)
      return order === "lowest" ? av - bv : bv - av
    })
  }, [metric, onlyRegions, order, zone])

  const maxScale = useMemo(() => {
    const rawValues = onlyRegions
      .map((r) => r[metric])
      .filter((v): v is number => v !== null)
      .map((v) => Math.abs(v))
    const natRef = !isSigned && national[metric] !== null ? Math.abs(national[metric]) : 0
    const peak = Math.max(1, natRef, ...rawValues)
    if (isSigned) return Math.max(1, Math.ceil(peak * 1.15 * 2) / 2)
    return metric === "informalityRate"
      ? Math.min(100, Math.ceil((peak * 1.12) / 5) * 5)
      : Math.min(100, Math.ceil((peak * 1.15) / 2) * 2)
  }, [isSigned, metric, national, onlyRegions])

  // Posición relativa de la región activa en desocupación (menor a mayor)
  const unemploymentRankInfo = useMemo(() => {
    const valid = onlyRegions
      .filter((r) => r.unemploymentRate !== null)
      .sort((a, b) => (a.unemploymentRate ?? 0) - (b.unemploymentRate ?? 0))
    const idx = valid.findIndex((r) => r.slug === selectedRegion.slug)
    return idx >= 0 ? { rank: idx + 1, total: valid.length } : null
  }, [onlyRegions, selectedRegion.slug])

  const selectedGapVsChile =
    selectedRegion.unemploymentRate !== null && national.unemploymentRate !== null
      ? Math.round((selectedRegion.unemploymentRate - national.unemploymentRate) * 10) / 10
      : null

  const selectedFormality =
    selectedRegion.informalityRate !== null
      ? Math.round((100 - selectedRegion.informalityRate) * 10) / 10
      : null

  const selectedGains = selectedRegion.changes.filter((c) => c.change > 0).sort((a, b) => b.change - a.change)
  const selectedLosses = selectedRegion.changes.filter((c) => c.change < 0).sort((a, b) => a.change - b.change)

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
      {/* Barra de controles principales */}
      <div className="flex flex-col gap-3 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Seleccionar indicador regional"
          className="grid grid-cols-1 gap-1 rounded-xl border border-black/[0.09] bg-background p-1 sm:inline-flex sm:w-fit"
        >
          {REGIONAL_METRICS.map((m) => {
            const active = metric === m.id
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMetric(m.id)}
                className={cn(
                  "min-h-9 cursor-pointer rounded-lg px-3.5 py-1.5 text-left text-xs font-medium transition-colors sm:text-center",
                  active
                    ? "bg-foreground font-semibold text-background"
                    : "text-muted-foreground hover:bg-[#F5F5F3] hover:text-foreground",
                )}
              >
                {m.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "chart" && <SortPopoverPicker value={order} onChange={setOrder} />}

          <div
            role="group"
            aria-label="Cambiar modo de visualización"
            className="inline-flex items-center gap-0.5 rounded-xl border border-black/[0.09] bg-background p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === "chart"}
              onClick={() => setViewMode("chart")}
              className={cn(
                "inline-flex min-h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors",
                viewMode === "chart"
                  ? "bg-[#F2F2EF] font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Gráfico
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "table"}
              onClick={() => setViewMode("table")}
              className={cn(
                "inline-flex min-h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors",
                viewMode === "table"
                  ? "bg-[#F2F2EF] font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <TableIcon className="size-3.5" aria-hidden="true" />
              Tabla INE
            </button>
          </div>
        </div>
      </div>

      {/* Filtro por macrozona + pregunta analítica */}
      <div className="flex flex-col gap-3 border-b border-black/[0.06] px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground sm:text-base">{metricMeta.question}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{metricMeta.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por macrozona">
          {(
            [
              ["todas", "Todo el país (16)"],
              ["norte", "Norte (5)"],
              ["centro", "Centro (5)"],
              ["sur", "Sur y Austral (6)"],
            ] as const
          ).map(([id, label]) => {
            const active = zone === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setZone(id)}
                className={cn(
                  "inline-flex min-h-8 cursor-pointer items-center rounded-full border px-3 text-xs font-medium transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {viewMode === "chart" ? (
        <div className="grid divide-y divide-black/[0.08] lg:grid-cols-[minmax(0,1.42fr)_minmax(0,0.92fr)] lg:divide-x lg:divide-y-0">
          {/* Panel izquierdo: barras longitudinales / divergentes por región */}
          <div className="p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              {!isSigned && national[metric] !== null ? (
                <span className="inline-flex items-center gap-1.5">
                  <CompassIcon className="size-3.5 text-foreground" aria-hidden="true" />
                  Línea punteada: promedio de Chile (
                  <strong className="font-semibold text-foreground tabular-nums">
                    {formatRate(national[metric])}
                  </strong>
                  )
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <CompassIcon className="size-3.5 text-foreground" aria-hidden="true" />
                  Eje central <strong className="font-semibold text-foreground">0,0 pp</strong>: a la izquierda bajó el desempleo; a la derecha subió
                </span>
              )}
              <span>Haz clic en una región para inspeccionar su ficha</span>
            </div>

            {/* Cabecera de escala */}
            <div
              aria-hidden="true"
              className="mb-1.5 grid grid-cols-[minmax(6rem,0.95fr)_minmax(0,1.8fr)_4.5rem] items-center gap-2.5 px-2.5 text-[0.6875rem] text-muted-foreground tabular-nums sm:grid-cols-[minmax(8.5rem,0.9fr)_minmax(0,2.1fr)_5rem]"
            >
              <span>Región</span>
              {isSigned ? (
                <span className="flex justify-between">
                  <span>{formatPp(-maxScale)}</span>
                  <span>0 pp</span>
                  <span>{formatPp(maxScale)}</span>
                </span>
              ) : (
                <span className="flex justify-between">
                  <span>0%</span>
                  <span>{formatRate(maxScale / 2)}</span>
                  <span>{formatRate(maxScale)}</span>
                </span>
              )}
              <span className="text-right">Valor</span>
            </div>

            <ol aria-label={`Comparación regional de ${metricMeta.shortLabel}`} className="space-y-1">
              {filteredRegions.map((reg) => {
                const active = reg.slug === selectedRegion.slug
                const val = reg[metric]
                const natRef = !isSigned ? national[metric] : null

                return (
                  <li key={reg.slug}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setRegionalSlug(reg.slug)
                        setChangesSlug(reg.slug)
                      }}
                      className={cn(
                        "group grid min-h-11 w-full cursor-pointer grid-cols-[minmax(6rem,0.95fr)_minmax(0,1.8fr)_4.5rem] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors sm:grid-cols-[minmax(8.5rem,0.9fr)_minmax(0,2.1fr)_5rem]",
                        active
                          ? "border-foreground/30 bg-[#F5F5F2]"
                          : "border-transparent hover:border-black/[0.07] hover:bg-[#FAFAFA]",
                      )}
                    >
                      <span className="min-w-0">
                        <span
                          className={cn(
                            "block truncate text-xs sm:text-sm",
                            active ? "font-semibold text-foreground" : "font-medium text-foreground",
                          )}
                        >
                          {reg.name}
                        </span>
                        <span className="block truncate text-[0.6875rem] text-muted-foreground">
                          {reg.macrozone === "norte"
                            ? "Norte"
                            : reg.macrozone === "centro"
                              ? "Centro"
                              : "Sur y Austral"}
                        </span>
                      </span>

                      {/* Barra de precisión */}
                      <span className="relative block h-3 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                        {isSigned ? (
                          <>
                            <span className="absolute inset-y-0 left-1/2 z-10 w-px bg-foreground/45" />
                            {val !== null && val !== 0 && (
                              <span
                                className={cn(
                                  "absolute inset-y-0 transition-all duration-200",
                                  val < 0
                                    ? "rounded-l-full bg-foreground/45"
                                    : "rounded-r-full bg-foreground",
                                )}
                                style={
                                  val < 0
                                    ? {
                                        right: "50%",
                                        width: `${Math.min(50, (Math.abs(val) / maxScale) * 50)}%`,
                                      }
                                    : {
                                        left: "50%",
                                        width: `${Math.min(50, (Math.abs(val) / maxScale) * 50)}%`,
                                      }
                                }
                              />
                            )}
                          </>
                        ) : (
                          <>
                            {val !== null && (
                              <span
                                className={cn(
                                  "absolute inset-y-0 left-0 rounded-full transition-all duration-200",
                                  active ? "bg-foreground" : "bg-foreground/75 group-hover:bg-foreground",
                                )}
                                style={{ width: `${Math.min(100, (val / maxScale) * 100)}%` }}
                              />
                            )}
                            {natRef !== null && (
                              <span
                                className="absolute inset-y-0 z-10 border-l-2 border-dashed border-background mix-blend-difference"
                                style={{ left: `${Math.min(99, (natRef / maxScale) * 100)}%` }}
                              />
                            )}
                          </>
                        )}
                      </span>

                      <span
                        className={cn(
                          "text-right text-xs font-semibold tabular-nums sm:text-sm",
                          val === null ? "font-normal text-muted-foreground" : "text-foreground",
                        )}
                      >
                        {val === null ? "Sin dato" : isSigned ? formatPp(val) : formatRate(val)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>

            <div className="mt-5 space-y-1.5 border-t border-black/[0.07] pt-4">{sources}</div>
          </div>

          {/* Panel derecho: Ficha de Diagnóstico Territorial */}
          <aside
            id="resumen-regional"
            aria-label={`Diagnóstico laboral de ${selectedRegion.name}`}
            aria-live="polite"
            className="bg-[#FAFAFA]/70 p-4 sm:p-6"
          >
            <div className="lg:sticky lg:top-24">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">
                  Ficha regional activa
                </span>
                <TerritoryPopoverPicker
                  territories={onlyRegions}
                  selectedSlug={selectedRegion.slug}
                  onSelect={(slug) => {
                    setRegionalSlug(slug)
                    setChangesSlug(slug)
                  }}
                  variant="light"
                  ariaLabel="Cambiar región en la ficha de diagnóstico"
                />
              </div>

              <div className="mt-4">
                <p className="text-xs text-muted-foreground">{MACROZONE_NAMES[selectedRegion.macrozone]}</p>
                <h3 className="display mt-0.5 text-3xl leading-tight text-foreground sm:text-4xl">
                  {selectedRegion.name}
                </h3>
                {unemploymentRankInfo && (
                  <p className="mt-1 text-xs font-medium text-muted-foreground tabular-nums">
                    Posición #{unemploymentRankInfo.rank} de {unemploymentRankInfo.total} regiones ordenadas de menor a mayor desocupación
                  </p>
                )}
              </div>

              {/* Tarjetas diagnósticas internas */}
              <div className="mt-5 space-y-3">
                <div className="rounded-xl border border-black/[0.08] bg-background p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Tasa de desocupación</span>
                    {selectedGapVsChile !== null && (
                      <span className="rounded-md bg-[#F2F2EF] px-2 py-0.5 text-[0.6875rem] font-semibold text-foreground tabular-nums">
                        {formatPp(selectedGapVsChile)} vs Chile
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {selectedRegion.unemploymentRate !== null
                      ? formatRate(selectedRegion.unemploymentRate)
                      : "Sin muestra suficiente"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    {selectedRegion.unemploymentYearChangePp !== null && (
                      <span>12 meses: {formatPp(selectedRegion.unemploymentYearChangePp)}</span>
                    )}
                    {selectedRegion.unemploymentSe !== null && (
                      <span>EE ±{decimalFmt.format(selectedRegion.unemploymentSe)} pp</span>
                    )}
                    {selectedRegion.unemploymentN !== null && (
                      <span>n = {formatNumber(selectedRegion.unemploymentN)}</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-black/[0.08] bg-background p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Formalidad e informalidad</span>
                    {selectedRegion.informalityYearChangePp !== null && (
                      <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                        {formatPp(selectedRegion.informalityYearChangePp)} en 12m
                      </span>
                    )}
                  </div>
                  {selectedRegion.informalityRate !== null && selectedFormality !== null ? (
                    <>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2 tabular-nums">
                        <p className="text-2xl font-semibold text-foreground">
                          {formatRate(selectedRegion.informalityRate)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">informal</span>
                        </p>
                        <span className="text-xs font-semibold text-foreground">
                          {formatRate(selectedFormality)} formal
                        </span>
                      </div>
                      <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                        <span
                          className="h-full bg-foreground"
                          style={{ width: `${Math.min(100, selectedFormality)}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Sin muestra suficiente</p>
                  )}
                </div>

                <div className="rounded-xl border border-black/[0.08] bg-background p-4">
                  <span className="text-xs font-medium text-muted-foreground">
                    Mediana salarial líquida regional (ESI)
                  </span>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <p className="text-2xl font-semibold text-foreground tabular-nums">
                      {selectedRegion.medianSalary !== null
                        ? formatCLP(selectedRegion.medianSalary)
                        : "Sin muestra"}
                    </p>
                    <Link
                      href={`/sueldos/region/${selectedRegion.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      Ficha salarial
                      <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>

              {/* Resumen de movimiento ocupacional de la región */}
              <div className="mt-4 rounded-xl border border-black/[0.08] bg-background p-4">
                <p className="text-xs font-semibold text-foreground">
                  Dinamismo ocupacional en {selectedRegion.name}
                </p>
                {selectedRegion.changes.length > 0 ? (
                  <div className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                    {selectedGains[0] && (
                      <p className="flex items-center justify-between gap-2">
                        <span className="truncate">Alza: {selectedGains[0].shortName}</span>
                        <strong className="shrink-0 font-semibold text-foreground tabular-nums">
                          {formatSignedNumber(selectedGains[0].change)}
                        </strong>
                      </p>
                    )}
                    {selectedLosses[0] && (
                      <p className="flex items-center justify-between gap-2">
                        <span className="truncate">Baja: {selectedLosses[0].shortName}</span>
                        <strong className="shrink-0 font-semibold text-foreground tabular-nums">
                          {formatSignedNumber(selectedLosses[0].change)}
                        </strong>
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Muestra regional insuficiente para desagregar cambios por grupo CIUO.
                  </p>
                )}

                <a
                  href="#cambios"
                  onClick={() => setChangesSlug(selectedRegion.slug)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  Inspeccionar cambios ocupacionales
                  <ArrowDownIcon className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* Vista Tabla Estadística Completa */
        <div className="p-4 sm:p-6">
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabla estadística de desempleo, informalidad y sueldos por región"
            className="overflow-x-auto rounded-xl border border-black/[0.09]"
          >
            <table className="w-full min-w-[48rem] text-sm">
              <caption className="sr-only">
                Desocupación, error estándar, muestra, variación anual, informalidad y mediana salarial por región
              </caption>
              <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="sticky left-0 bg-[#FAFAFA] px-4 py-3 text-left font-semibold text-foreground">
                    Territorio
                  </th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Desocupación</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Error estándar</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Muestra (n)</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Cambio 12 meses</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Informalidad</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Mediana líquida</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Calidad INE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] tabular-nums">
                {[national, ...filteredRegions].map((row) => {
                  const isNat = row.slug === "nacional"
                  return (
                    <tr
                      key={row.slug}
                      className={cn(
                        "transition-colors hover:bg-[#FAFAFA]",
                        isNat && "bg-[#F5F5F2]/80 font-medium",
                      )}
                    >
                      <th
                        scope="row"
                        className={cn(
                          "sticky left-0 px-4 py-3 text-left font-semibold text-foreground",
                          isNat ? "bg-[#F5F5F2]" : "bg-background",
                        )}
                      >
                        {isNat ? "Chile (Total nacional)" : row.name}
                      </th>
                      <td className="px-3 py-3 text-right font-medium">
                        {row.unemploymentRate !== null ? formatRate(row.unemploymentRate) : "Sin dato"}
                      </td>
                      <td className="px-3 py-3 text-right text-muted-foreground">
                        {row.unemploymentSe !== null ? `±${decimalFmt.format(row.unemploymentSe)} pp` : "Sin dato"}
                      </td>
                      <td className="px-3 py-3 text-right text-muted-foreground">
                        {row.unemploymentN !== null ? formatNumber(row.unemploymentN) : "Sin dato"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {row.unemploymentYearChangePp !== null ? formatPp(row.unemploymentYearChangePp) : "Sin dato"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {row.informalityRate !== null ? formatRate(row.informalityRate) : "Sin dato"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {row.medianSalary !== null ? formatCLP(row.medianSalary) : "Sin dato"}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                        {row.unemploymentQualityLabel ?? "Sin dato"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 space-y-1.5">{sources}</div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// ACTO 3: RADAR DE DINAMISMO OCUPACIONAL (VARIACIÓN DE PUESTOS EN 12 MESES)
// ============================================================================

export function OccupationDynamismRadar({
  territories: territoriesProp,
  totalGroups,
  source,
}: {
  territories?: ObservatoryTerritory[]
  totalGroups: number
  source: ReactNode
}) {
  const { changesSlug, setChangesSlug, territories: ctxTerritories } = useObservatory()
  const territories = territoriesProp ?? ctxTerritories
  const [expandedCode, setExpandedCode] = useState<string | null>("2")

  const current = territories.find((t) => t.slug === changesSlug) ?? territories[0]
  const sortedChanges = useMemo(
    () => [...current.changes].sort((a, b) => b.change - a.change),
    [current.changes],
  )

  const maxAbsChange = useMemo(
    () => Math.max(1, ...sortedChanges.map((c) => Math.abs(c.change))),
    [sortedChanges],
  )

  const gains = sortedChanges.filter((c) => c.change > 0)
  const losses = sortedChanges.filter((c) => c.change < 0)
  const topGain = gains[0] ?? null
  const topLoss = losses.at(-1) ?? null

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
      {/* Cabecera con selector de territorio + accesos rápidos */}
      <div className="flex flex-col gap-3 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Territorios destacados para cambios de empleo">
          {["nacional", "metropolitana", "valparaiso", "biobio", "antofagasta"].map((slug) => {
            const item = territories.find((t) => t.slug === slug)
            if (!item) return null
            const active = item.slug === current.slug
            return (
              <button
                key={item.slug}
                type="button"
                aria-pressed={active}
                onClick={() => setChangesSlug(item.slug)}
                className={cn(
                  "inline-flex min-h-8.5 cursor-pointer items-center rounded-full border px-3.5 text-xs font-medium transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                )}
              >
                {item.slug === "nacional" ? "Todo Chile" : item.name}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span role="status" className="text-xs text-muted-foreground tabular-nums">
            <strong className="font-semibold text-foreground">{sortedChanges.length}</strong> de {totalGroups} grupos con muestra fiable
          </span>
          <TerritoryPopoverPicker
            territories={territories}
            selectedSlug={current.slug}
            onSelect={setChangesSlug}
            variant="light"
            ariaLabel="Seleccionar región para ver cambios por grupo ocupacional"
          />
        </div>
      </div>

      {sortedChanges.length > 0 ? (
        <div className="p-4 sm:p-6">
          {/* Franja de síntesis del dinamismo */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <TrendingUpIcon className="size-3.5 text-foreground" aria-hidden="true" />
                Mayor creación neta en 12 meses
              </p>
              {topGain ? (
                <>
                  <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                    {formatSignedNumber(topGain.change)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({formatSignedPct(topGain.changePct)})
                    </span>
                  </p>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{topGain.name}</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Ningún grupo medible anotó alza neta.</p>
              )}
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <TrendingDownIcon className="size-3.5 text-foreground" aria-hidden="true" />
                Mayor contracción en 12 meses
              </p>
              {topLoss ? (
                <>
                  <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                    {formatSignedNumber(topLoss.change)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({formatSignedPct(topLoss.changePct)})
                    </span>
                  </p>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{topLoss.name}</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Ningún grupo medible anotó baja neta.</p>
              )}
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Balance de grupos ocupacionales en {current.slug === "nacional" ? "Chile" : current.name}
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {gains.length} al alza · {losses.length} a la baja
              </p>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">
                Haz clic en cualquier grupo para ver sus cargos concretos y su mediana salarial.
              </p>
            </div>
          </div>

          {/* Cabecera del gráfico divergente */}
          <div
            aria-hidden="true"
            className="mt-6 hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1.25fr)_9rem_2rem] items-center gap-4 border-b border-black/[0.07] px-3 pb-2 text-xs font-medium text-muted-foreground md:grid"
          >
            <span>Gran grupo ocupacional (CIUO)</span>
            <span className="grid grid-cols-3 text-center">
              <span className="text-left">Contracción (-)</span>
              <span>0</span>
              <span className="text-right">Expansión (+)</span>
            </span>
            <span className="text-right">Variación anual</span>
            <span />
          </div>

          <ol className="divide-y divide-black/[0.07]">
            {sortedChanges.map((item) => {
              const isExpanded = expandedCode === item.code
              const widthPct = Math.min(50, (Math.abs(item.change) / maxAbsChange) * 50)
              const formality =
                item.informality !== null ? Math.round((100 - item.informality) * 10) / 10 : null

              return (
                <li key={item.code} className="transition-colors hover:bg-[#FAFAFA]/70">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedCode(isExpanded ? null : item.code)}
                    className="grid w-full cursor-pointer grid-cols-1 items-center gap-3 px-2 py-3.5 text-left sm:px-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1.25fr)_9rem_2rem] md:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm leading-snug font-semibold text-foreground">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {formatNumber(item.employed)} personas ocupadas
                        {item.medianSalary !== null ? ` · Mediana ${formatCLPShort(item.medianSalary)}` : ""}
                      </p>
                    </div>

                    {/* Barra divergente desde el centro (0) */}
                    <div className="relative h-3.5 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                      <span className="absolute inset-y-0 left-1/2 z-10 w-px bg-foreground/45" />
                      {item.change !== 0 && (
                        <span
                          className={cn(
                            "absolute inset-y-0 transition-all duration-200",
                            item.change > 0
                              ? "rounded-r-full bg-foreground"
                              : "rounded-l-full border border-foreground/30 bg-foreground/35",
                          )}
                          style={
                            item.change > 0
                              ? { left: "50%", width: `${widthPct}%` }
                              : { right: "50%", width: `${widthPct}%` }
                          }
                        />
                      )}
                    </div>

                    <div className="flex items-baseline justify-between md:block md:text-right">
                      <span className="text-xs text-muted-foreground md:hidden">Cambio 12m:</span>
                      <p className="text-xs font-semibold text-foreground tabular-nums sm:text-sm">
                        {formatSignedNumber(item.change)}
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          ({formatSignedPct(item.changePct)})
                        </span>
                      </p>
                    </div>

                    <span className="hidden justify-end md:flex">
                      <ChevronDownIcon
                        className={cn(
                          "size-4 text-muted-foreground transition-transform",
                          isExpanded && "rotate-180 text-foreground",
                        )}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="mx-2 mb-3.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:mx-3">
                      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-lg border border-black/[0.07] bg-background p-3">
                            <p className="text-[0.6875rem] text-muted-foreground">Mediana líquida (ESI)</p>
                            <p className="mt-0.5 text-base font-semibold text-foreground tabular-nums">
                              {item.medianSalary !== null ? formatCLP(item.medianSalary) : "Sin muestra"}
                            </p>
                          </div>
                          <div className="rounded-lg border border-black/[0.07] bg-background p-3">
                            <p className="text-[0.6875rem] text-muted-foreground">Empleo formal</p>
                            <p className="mt-0.5 text-base font-semibold text-foreground tabular-nums">
                              {formality !== null ? formatRate(formality) : "Sin muestra"}
                            </p>
                          </div>
                        </div>

                        {item.cargoSamples.length > 0 && (
                          <div>
                            <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">
                              Cargos habituales dentro de este grupo (ver ficha salarial):
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.cargoSamples.map((cargo) => (
                                <Link
                                  key={cargo.slug}
                                  href={`/sueldos/${cargo.slug}`}
                                  className="inline-flex min-h-7.5 items-center gap-1 rounded-lg border border-black/[0.09] bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-black/25"
                                >
                                  <span>{cargo.name}</span>
                                  <ArrowUpRightIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>

          <div className="mt-4 border-t border-black/[0.07] pt-4">{source}</div>
        </div>
      ) : (
        /* Estado vacío honesto cuando la muestra regional del INE no alcanza umbral de publicación */
        <div className="p-6 sm:p-8">
          <div className="max-w-xl rounded-2xl border border-dashed border-black/[0.15] bg-[#FAFAFA] p-5">
            <h3 className="text-base font-semibold text-foreground">
              Muestra regional insuficiente para desagregar por ocupación en {current.name}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Al dividir la encuesta en 9 grupos ocupacionales dentro de una región de menor tamaño muestral, el error estándar supera el límite de fiabilidad del INE. Preferimos no mostrar cifras inestables.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setChangesSlug("nacional")}
                className="inline-flex min-h-9 cursor-pointer items-center rounded-full bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground/85"
              >
                Ver variación en Todo Chile
              </button>
              <button
                type="button"
                onClick={() => setChangesSlug("metropolitana")}
                className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground hover:border-foreground/40"
              >
                Ver Región Metropolitana
              </button>
            </div>
          </div>
          <div className="mt-4">{source}</div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// ACTO 4: MATRIZ DE ESTRUCTURA Y CALIDAD DEL EMPLEO EN CHILE
// ============================================================================

type StructureSort = "employed" | "formality" | "salary" | "informality"

export function EmploymentStructureMatrix({
  rows,
  nationalInformality,
  source,
}: {
  rows: NationalOccupationRow[]
  nationalInformality: number | null
  source: ReactNode
}) {
  const [sortBy, setSortBy] = useState<StructureSort>("employed")
  const [viewMode, setViewMode] = useState<"matrix" | "table">("matrix")

  const nationalFormality =
    nationalInformality !== null ? Math.round((100 - nationalInformality) * 10) / 10 : null

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      if (sortBy === "employed") return (b.employed ?? -1) - (a.employed ?? -1)
      if (sortBy === "formality") return (b.formality ?? -1) - (a.formality ?? -1)
      if (sortBy === "salary") return (b.medianSalary ?? -1) - (a.medianSalary ?? -1)
      return (b.informality ?? -1) - (a.informality ?? -1)
    })
  }, [rows, sortBy])

  const maxEmployed = useMemo(
    () => Math.max(1, ...rows.map((r) => r.employed ?? 0)),
    [rows],
  )

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
      {/* Barra de ordenamiento y vista */}
      <div className="flex flex-col gap-3 border-b border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Ordenar grupos ocupacionales">
          {(
            [
              ["employed", "Más personas trabajando"],
              ["formality", "Mayor empleo formal"],
              ["salary", "Mayor sueldo mediano"],
              ["informality", "Mayor informalidad"],
            ] as const
          ).map(([id, label]) => {
            const active = sortBy === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setSortBy(id)}
                className={cn(
                  "inline-flex min-h-8.5 cursor-pointer items-center rounded-full border px-3.5 text-xs font-medium transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.09] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                )}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div
          role="group"
          aria-label="Cambiar vista de estructura ocupacional"
          className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-black/[0.09] bg-background p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === "matrix"}
            onClick={() => setViewMode("matrix")}
            className={cn(
              "min-h-7.5 cursor-pointer rounded-lg px-3 text-xs font-medium transition-colors",
              viewMode === "matrix"
                ? "bg-[#F2F2EF] font-semibold text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Radiografía visual
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
            className={cn(
              "inline-flex min-h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors",
              viewMode === "table"
                ? "bg-[#F2F2EF] font-semibold text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <TableIcon className="size-3.5" aria-hidden="true" />
            Tabla completa
          </button>
        </div>
      </div>

      {nationalFormality !== null && nationalInformality !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
          <span className="inline-flex items-center gap-1.5">
            <CompassIcon className="size-3.5 text-foreground" aria-hidden="true" />
            Referencia nacional de calidad contractual:{" "}
            <strong className="font-semibold text-foreground tabular-nums">
              {formatRate(nationalFormality)} formal
            </strong>{" "}
            ({formatRate(nationalInformality)} informal)
          </span>
          <span>Datos cruzados de ENE (empleo) y ESI (sueldo líquido) del INE</span>
        </div>
      )}

      {viewMode === "matrix" ? (
        <div className="divide-y divide-black/[0.07]">
          {sortedRows.map((row, idx) => (
            <article
              key={row.code}
              className="grid gap-4 p-4 transition-colors hover:bg-[#FAFAFA]/70 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.15fr)_minmax(0,1.15fr)_10.5rem] lg:items-center lg:gap-6"
            >
              {/* Identidad del grupo y ejemplos concretos */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[0.6875rem] font-semibold text-muted-foreground tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  {row.sharePct !== null && (
                    <span className="rounded-md bg-[#F2F2EF] px-2 py-0.5 text-[0.6875rem] font-semibold text-foreground tabular-nums">
                      {formatRate(row.sharePct)} del empleo
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-sm leading-snug font-semibold text-foreground sm:text-base">
                  {row.name}
                </h3>
                {row.cargoSamples.length > 0 && (
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    Ej:{" "}
                    {row.cargoSamples.slice(0, 3).map((c, i) => (
                      <span key={c.slug}>
                        {i > 0 && " · "}
                        <Link
                          href={`/sueldos/${c.slug}`}
                          className="underline decoration-border underline-offset-3 hover:text-foreground hover:decoration-foreground"
                        >
                          {c.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
              </div>

              {/* Medidor A: Volumen de personas ocupadas */}
              <div>
                <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span className="text-muted-foreground">Personas ocupadas</span>
                  <strong className="font-semibold text-foreground">
                    {row.employed !== null ? formatNumber(row.employed) : "Sin muestra"}
                  </strong>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EFEFED]" aria-hidden="true">
                  {row.employed !== null && (
                    <div
                      className="h-full rounded-full bg-foreground transition-[width] duration-300"
                      style={{ width: `${Math.min(100, (row.employed / maxEmployed) * 100)}%` }}
                    />
                  )}
                </div>
                {row.annualChangePct !== null && (
                  <p className="mt-1 text-[0.6875rem] text-muted-foreground tabular-nums">
                    Variación anual: {formatSignedPct(row.annualChangePct)}
                  </p>
                )}
              </div>

              {/* Medidor B: Formalidad vs Informalidad */}
              <div>
                <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span className="text-muted-foreground">Empleo formal</span>
                  <strong className="font-semibold text-foreground">
                    {row.formality !== null ? formatRate(row.formality) : "Sin muestra"}
                  </strong>
                </div>
                <div className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#E6E6E3]" aria-hidden="true">
                  {row.formality !== null && (
                    <span
                      className="absolute inset-y-0 left-0 rounded-l-full bg-foreground/85 transition-[width] duration-300"
                      style={{ width: `${Math.min(100, row.formality)}%` }}
                    />
                  )}
                  {nationalFormality !== null && (
                    <span
                      className="absolute inset-y-0 z-10 border-l-2 border-dashed border-background mix-blend-difference"
                      style={{ left: `${nationalFormality}%` }}
                    />
                  )}
                </div>
                {row.informality !== null && (
                  <p className="mt-1 text-[0.6875rem] text-muted-foreground tabular-nums">
                    Informalidad: {formatRate(row.informality)}
                  </p>
                )}
              </div>

              {/* Columna C: Mediana salarial líquida */}
              <div className="flex items-baseline justify-between border-t border-black/[0.06] pt-2.5 lg:block lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
                <span className="text-xs text-muted-foreground lg:block lg:text-[0.6875rem]">
                  Mediana líquida
                </span>
                <div className="text-right lg:mt-0.5 lg:text-left">
                  <p className="text-base font-bold text-foreground tabular-nums">
                    {row.medianSalary !== null ? formatCLP(row.medianSalary) : "Sin muestra"}
                  </p>
                  {row.p25Salary !== null && row.p75Salary !== null && (
                    <p className="text-[0.6875rem] text-muted-foreground tabular-nums">
                      {formatCLPShort(row.p25Salary)} a {formatCLPShort(row.p75Salary)}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="p-4 sm:p-6">
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabla de ocupados, formalidad y sueldos por gran grupo ocupacional"
            className="overflow-x-auto rounded-xl border border-black/[0.09]"
          >
            <table className="w-full min-w-[46rem] text-sm">
              <caption className="sr-only">
                Personas ocupadas, participación, cambio en 12 meses, formalidad, informalidad y mediana líquida por grupo
              </caption>
              <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="sticky left-0 bg-[#FAFAFA] px-4 py-3 text-left font-semibold text-foreground">
                    Gran grupo ocupacional
                  </th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Ocupados</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">% del empleo</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Cambio 12m</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Empleo formal</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Informalidad</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Mediana líquida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] tabular-nums">
                {sortedRows.map((row) => (
                  <tr key={row.code} className="hover:bg-[#FAFAFA]">
                    <th scope="row" className="sticky left-0 bg-background px-4 py-3 text-left font-medium text-foreground">
                      {row.name}
                    </th>
                    <td className="px-3 py-3 text-right font-medium">
                      {row.employed !== null ? formatNumber(row.employed) : "Sin dato"}
                    </td>
                    <td className="px-3 py-3 text-right text-muted-foreground">
                      {row.sharePct !== null ? formatRate(row.sharePct) : "Sin dato"}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {row.annualChange !== null && row.annualChangePct !== null
                        ? `${formatSignedNumber(row.annualChange)} (${formatSignedPct(row.annualChangePct)})`
                        : "Sin dato"}
                    </td>
                    <td className="px-3 py-3 text-right font-medium">
                      {row.formality !== null ? formatRate(row.formality) : "Sin dato"}
                    </td>
                    <td className="px-3 py-3 text-right text-muted-foreground">
                      {row.informality !== null ? formatRate(row.informality) : "Sin dato"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {row.medianSalary !== null ? formatCLP(row.medianSalary) : "Sin dato"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="border-t border-black/[0.07] bg-[#FAFAFA]/60 px-4 py-3.5 sm:px-5">{source}</div>
    </div>
  )
}

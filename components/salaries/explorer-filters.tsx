"use client"

import { CheckIcon, ChevronDownIcon, LayersIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useId, useMemo, useRef, useState } from "react"
import { formatCLPShort } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import type { SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

export interface SalaryStats {
  p10: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  p90: number | null
  media: number | null
}

export type SalaryMetric = "p50" | "media"

export interface SalaryGroup {
  code: string
  name: string
  shortName: string
  employedCount: number | null
  cargoSamples: { slug: string; name: string }[]
  byRegion: Record<string, SalaryStats>
}

export const salaryMetricLabels = { p50: "Sueldo típico", media: "Promedio" } as const

/**
 * Selector desplegable flotante de región con buscador instantáneo (sin <select> nativo).
 */
export function SalaryRegionFilter({
  regions,
  value,
  onChange,
  totalsByRegion,
  label = "Región",
}: {
  regions: SearchRegion[]
  value: string
  onChange: (region: string) => void
  totalsByRegion?: Record<string, SalaryStats>
  label?: string
}) {
  const id = useId()
  const searchId = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = regions.find((r) => r.slug === value) ?? regions[0]
  const filtered = useMemo(() => {
    const q = normalizeText(search)
    if (!q) return regions
    return regions.filter((r) => normalizeText(r.name).includes(q) || normalizeText(r.slug).includes(q))
  }, [regions, search])

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-foreground">
        {label}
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
            className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.1] bg-background px-3.5 py-2 text-left text-sm transition-all outline-none hover:border-foreground/35 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">{selected?.name ?? "Todo Chile"}</span>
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
            className="z-50 w-(--radix-popover-trigger-width) min-w-64 overflow-hidden rounded-xl border border-black/[0.1] bg-popover text-popover-foreground shadow-[0_14px_34px_-8px_rgb(0_0_0/0.18)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
          >
            <div className="flex items-center gap-2 border-b border-black/[0.07] bg-[#FAFAFA] px-3 py-2">
              <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <label htmlFor={searchId} className="sr-only">
                Filtrar región
              </label>
              <input
                ref={inputRef}
                id={searchId}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar región…"
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpiar filtro"
                  className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              )}
            </div>

            <div role="listbox" aria-label="Regiones" className="max-h-72 space-y-0.5 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">Sin coincidencias</p>
              ) : (
                filtered.map((reg) => {
                  const isSelected = reg.slug === value
                  const med = totalsByRegion?.[reg.slug]?.p50 ?? null
                  return (
                    <button
                      key={reg.slug}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(reg.slug)
                        setOpen(false)
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                        isSelected ? "bg-[#F4F4F2] font-semibold text-foreground" : "text-foreground hover:bg-[#FAFAFA]",
                      )}
                    >
                      <span className="truncate">{reg.name}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {med != null && (
                          <span className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[0.6875rem] font-normal text-muted-foreground tabular-nums">
                            {formatCLPShort(med)}
                          </span>
                        )}
                        {isSelected && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  )
}

/**
 * Selector desplegable flotante de gran grupo ocupacional CIUO.
 */
export function SalaryCategoryFilter({
  groups,
  value,
  onChange,
  region = "nacional",
}: {
  groups: SalaryGroup[]
  value: string
  onChange: (code: string) => void
  region?: string
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const selected = groups.find((g) => g.code === value) ?? null

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-foreground">
        Grupo ocupacional
      </label>
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild>
          <button
            id={id}
            type="button"
            className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.1] bg-background px-3.5 py-2 text-left text-sm transition-all outline-none hover:border-foreground/35 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <LayersIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">
                {selected ? selected.shortName : "Todos los grupos"}
              </span>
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
            className="z-50 w-(--radix-popover-trigger-width) min-w-68 overflow-hidden rounded-xl border border-black/[0.1] bg-popover p-1.5 text-popover-foreground shadow-[0_14px_34px_-8px_rgb(0_0_0/0.18)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
          >
            <div role="listbox" aria-label="Grupos ocupacionales" className="max-h-76 space-y-0.5 overflow-y-auto">
              <button
                type="button"
                role="option"
                aria-selected={value === ""}
                onClick={() => {
                  onChange("")
                  setOpen(false)
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                  value === "" ? "bg-[#F4F4F2] font-semibold" : "hover:bg-[#FAFAFA]",
                )}
              >
                <span>Todos los grupos ocupacionales</span>
                {value === "" && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
              </button>
              <div className="my-1 h-px bg-black/[0.06]" aria-hidden="true" />
              {groups.map((grp) => {
                const isSelected = grp.code === value
                const med = grp.byRegion[region]?.p50 ?? grp.byRegion.nacional?.p50 ?? null
                return (
                  <button
                    key={grp.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(grp.code)
                      setOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                      isSelected ? "bg-[#F4F4F2] font-semibold" : "hover:bg-[#FAFAFA]",
                    )}
                  >
                    <span className="truncate">{grp.shortName}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {med != null && (
                        <span className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[0.6875rem] font-normal text-muted-foreground tabular-nums">
                          {formatCLPShort(med)}
                        </span>
                      )}
                      {isSelected && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
                    </span>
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

export function SalaryMetricPicker({
  metric,
  onChange,
}: {
  metric: SalaryMetric
  onChange: (value: SalaryMetric) => void
}) {
  return (
    <div role="group" aria-label="Estadística de sueldo" className="inline-flex w-fit max-w-full gap-0.5 rounded-xl border border-black/[0.09] bg-[#F4F4F2] p-1">
      {(["p50", "media"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={metric === value}
          onClick={() => onChange(value)}
          className={cn(
            "min-h-8.5 rounded-lg px-3 text-xs font-medium transition-all sm:text-[0.8125rem]",
            metric === value
              ? "bg-background font-semibold text-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {salaryMetricLabels[value]}
        </button>
      ))}
    </div>
  )
}

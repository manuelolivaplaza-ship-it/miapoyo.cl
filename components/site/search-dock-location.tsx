"use client"

import { CheckIcon, ChevronUpIcon, MapPinIcon } from "lucide-react"
import { Popover } from "radix-ui"
import { useEffect, useId, useRef, useState } from "react"
import comunas from "@/data/official/comunas-por-region.json"
import type { SearchRegion } from "@/lib/salary-search"

interface SearchLocation {
  region: string
  comuna: string
}

const comunasPorRegion: Readonly<Record<string, readonly string[]>> = comunas.regions

export function SearchDockLocation({
  regions,
  location,
  onChange,
}: {
  regions: SearchRegion[]
  location: SearchLocation
  onChange: (location: SearchLocation) => void
}) {
  const [open, setOpen] = useState(false)
  const [choosingRegion, setChoosingRegion] = useState(true)
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const region = regions.find(({ slug }) => slug === location.region)
  const selectRegion = choosingRegion || !region
  const label = location.comuna || region?.name || "Todo Chile"

  useEffect(() => {
    if (open) titleRef.current?.focus()
  }, [open, selectRegion])

  const options = selectRegion
    ? [{ value: "", label: "Todo Chile" }, ...regions.map(({ slug, name }) => ({ value: slug, label: name }))]
    : [
        { value: "", label: "Toda la región" },
        ...(comunasPorRegion[region.slug] ?? []).map((name) => ({ value: name, label: name })),
      ]

  function choose(value: string) {
    if (selectRegion) {
      if (value !== location.region) onChange({ region: value, comuna: "" })
      if (value) setChoosingRegion(false)
      else setOpen(false)
      return
    }

    onChange({ region: location.region, comuna: value })
    setOpen(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen)
      if (nextOpen) setChoosingRegion(!region)
    }}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`Ubicación: ${label}`}
          className="flex min-h-10 min-w-0 items-center gap-1.5 rounded-r-full border-l border-black/10 pr-1 pl-2.5 text-left text-xs text-foreground hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-12 max-md:rounded-full max-md:border-l-0 max-md:bg-muted/60 max-md:px-4 max-md:text-sm sm:text-sm"
        >
          <MapPinIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <ChevronUpIcon className="size-3.5 shrink-0 text-muted-foreground max-[360px]:hidden" aria-hidden="true" />
        </button>
      </Popover.Trigger>

      <Popover.Content
        side="top"
        sideOffset={12}
        collisionPadding={12}
        aria-labelledby={titleId}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="flex max-h-[min(22rem,var(--radix-popover-content-available-height))] w-[min(19rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-sm font-semibold outline-none">
            {selectRegion ? "Selecciona una región" : `Comuna en ${region.name} (opcional)`}
          </h2>
          {!selectRegion && (
            <button type="button" onClick={() => setChoosingRegion(true)} className="shrink-0 py-1 text-xs font-medium underline underline-offset-4">
              Cambiar región
            </button>
          )}
        </div>
        <ul key={selectRegion ? "regions" : region.slug} className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
          {options.map((option) => {
            const selected = option.value === (selectRegion ? location.region : location.comuna)
            return (
              <li key={option.value}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => choose(option.value)}
                  className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted aria-pressed:font-medium"
                >
                  {option.label}
                  {selected && <CheckIcon className="size-4 shrink-0" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      </Popover.Content>
    </Popover.Root>
  )
}

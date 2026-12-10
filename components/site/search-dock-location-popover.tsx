"use client"

import { CheckIcon } from "lucide-react"
import { Popover } from "radix-ui"
import { useEffect, useRef, type RefObject } from "react"
import comunas from "@/data/official/comunas-por-region.json"
import type { SearchRegion } from "@/lib/salary-search"

interface SearchLocation {
  region: string
  comuna: string
}

const comunasPorRegion: Readonly<Record<string, readonly string[]>> = comunas.regions

// Parte interactiva del selector de ubicación. Se carga al primer uso (ver search-dock-location.tsx)
// para que Popper, FocusScope y DismissableLayer no viajen en el bundle de todas las páginas.
export default function SearchDockLocationPopover({
  regions,
  location,
  onChange,
  open,
  onOpenChange,
  choosingRegion,
  onChoosingRegionChange,
  triggerRef,
  contentId,
  titleId,
}: {
  regions: SearchRegion[]
  location: SearchLocation
  onChange: (location: SearchLocation) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  choosingRegion: boolean
  onChoosingRegionChange: (choosing: boolean) => void
  triggerRef: RefObject<HTMLButtonElement | null>
  contentId: string
  titleId: string
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const closedByOutside = useRef(false)
  const region = regions.find(({ slug }) => slug === location.region)
  const selectRegion = choosingRegion || !region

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
      if (value) onChoosingRegionChange(false)
      else onOpenChange(false)
      return
    }

    onChange({ region: location.region, comuna: value })
    onOpenChange(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Anchor virtualRef={triggerRef as RefObject<HTMLButtonElement>} />
      <Popover.Content
        id={contentId}
        side="top"
        sideOffset={12}
        collisionPadding={12}
        aria-labelledby={titleId}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          // Un clic en el botón lo gestiona el propio botón (alterna); aquí no debe cerrar y reabrir.
          if (triggerRef.current?.contains(event.target as Node)) event.preventDefault()
          else closedByOutside.current = true
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (!closedByOutside.current) triggerRef.current?.focus()
          closedByOutside.current = false
        }}
        className="flex max-h-[min(22rem,var(--radix-popover-content-available-height))] w-[min(19rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-sm font-semibold outline-none">
            {selectRegion ? "Selecciona una región" : `Comuna en ${region.name} (opcional)`}
          </h2>
          {!selectRegion && (
            <button type="button" onClick={() => onChoosingRegionChange(true)} className="shrink-0 py-1 text-xs font-medium underline underline-offset-4">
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

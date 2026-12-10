"use client"

import { ChevronUpIcon, MapPinIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { useId, useRef, useState } from "react"
import type { SearchRegion } from "@/lib/salary-search"

interface SearchLocation {
  region: string
  comuna: string
}

const loadPopover = () => import("./search-dock-location-popover")
const LocationPopover = dynamic(loadPopover, { ssr: false })

export function SearchDockLocation({
  regions,
  location,
  onChange,
}: {
  regions: SearchRegion[]
  location: SearchLocation
  onChange: (location: SearchLocation) => void
}) {
  const [loaded, setLoaded] = useState(false)
  const [open, setOpen] = useState(false)
  const [choosingRegion, setChoosingRegion] = useState(true)
  const contentId = useId()
  const titleId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const region = regions.find(({ slug }) => slug === location.region)
  const label = location.comuna || region?.name || "Todo Chile"

  function toggle() {
    const next = !open
    setLoaded(true)
    setOpen(next)
    if (next) setChoosingRegion(!region)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Ubicación: ${label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={loaded ? contentId : undefined}
        data-state={open ? "open" : "closed"}
        onClick={toggle}
        onPointerEnter={loadPopover}
        onFocus={loadPopover}
        className="flex min-h-10 min-w-0 items-center gap-1.5 rounded-r-full border-l border-black/10 pr-1 pl-2.5 text-left text-xs text-foreground hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-12 max-md:rounded-full max-md:border-l-0 max-md:bg-muted/60 max-md:px-4 max-md:text-sm sm:text-sm"
      >
        <MapPinIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronUpIcon className="size-3.5 shrink-0 text-muted-foreground max-[360px]:hidden" aria-hidden="true" />
      </button>
      {loaded && (
        <LocationPopover
          regions={regions}
          location={location}
          onChange={onChange}
          open={open}
          onOpenChange={setOpen}
          choosingRegion={choosingRegion}
          onChoosingRegionChange={setChoosingRegion}
          triggerRef={triggerRef}
          contentId={contentId}
          titleId={titleId}
        />
      )}
    </>
  )
}

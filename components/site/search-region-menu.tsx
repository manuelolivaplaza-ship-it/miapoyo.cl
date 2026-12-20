"use client"

import { ChevronDownIcon, MapPinIcon } from "lucide-react"
import { useId } from "react"
import type { SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

export function SearchRegionMenu({
  regions,
  value,
  onChange,
  variant = "dock",
  compact = false,
}: {
  regions: SearchRegion[]
  value: string
  onChange: (value: string) => void
  variant?: "dock" | "hero"
  compact?: boolean
}) {
  const selectId = useId()
  const name = regions.find(({ slug }) => slug === value)?.name ?? "Todo Chile"
  const hero = variant === "hero"

  return (
    <div
      className={cn(
        "group relative flex shrink-0 items-center gap-2 transition-colors focus-within:ring-2 focus-within:ring-ring",
        compact && "max-md:min-w-0 max-md:w-full! max-md:h-12! max-md:gap-1 max-md:px-2 max-md:text-[15px]",
        hero
          ? "h-12 w-full justify-between rounded-xl px-4 text-left text-base font-normal text-foreground hover:bg-black/5 sm:h-14 sm:w-48"
          : "h-11 w-11 justify-center rounded-full text-sm font-medium hover:bg-foreground/5 sm:w-44 sm:justify-start sm:px-3",
      )}
    >
      <span className="pointer-events-none flex min-w-0 items-center gap-2">
        <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className={cn("truncate text-left", !hero && "hidden sm:block")}>{name}</span>
      </span>
      <ChevronDownIcon
        aria-hidden="true"
        className={cn("pointer-events-none size-4 shrink-0 text-muted-foreground", !hero && "hidden sm:block")}
      />
      <select
        id={selectId}
        name="region"
        aria-label="Región"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer appearance-none rounded-[inherit] bg-transparent opacity-0"
      >
        <option value="">Todo Chile</option>
        {regions.map(({ slug, name: regionName }) => (
          <option key={slug} value={slug}>
            {regionName}
          </option>
        ))}
      </select>
    </div>
  )
}

"use client"

import { ChevronDownIcon, Globe2Icon, MapPinIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

const regionItem = "min-h-10 cursor-pointer gap-2.5 rounded-lg pr-9 pl-2.5 data-[state=checked]:bg-muted data-[state=checked]:font-medium"

export function SearchRegionMenu({
  regions,
  value,
  onChange,
  variant = "dock",
}: {
  regions: SearchRegion[]
  value: string
  onChange: (value: string) => void
  variant?: "dock" | "hero"
}) {
  const name = regions.find(({ slug }) => slug === value)?.name ?? "Todo Chile"
  const hero = variant === "hero"

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Región, ${name}`}
          className={cn(
            "group flex shrink-0 cursor-pointer items-center gap-2 transition-colors",
            hero
              ? "h-12 w-full justify-between rounded-xl px-4 text-left text-base font-normal text-foreground hover:bg-black/5 data-[state=open]:bg-black/8 sm:h-14 sm:w-48"
              : "h-11 w-11 justify-center rounded-full text-sm font-medium hover:bg-foreground/5 data-[state=open]:bg-foreground/8 sm:w-44 sm:justify-start sm:px-3",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate text-left", !hero && "hidden sm:block")}>{name}</span>
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180",
              !hero && "hidden sm:block",
            )}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={hero ? "bottom" : "top"}
        align="end"
        sideOffset={hero ? 10 : 14}
        collisionPadding={12}
        className="max-h-[min(26rem,65dvh,var(--radix-dropdown-menu-content-available-height))] w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-1.5 shadow-[0_18px_45px_-16px_rgb(0_0_0/0.28)]"
      >
        <DropdownMenuLabel className="px-2.5 pt-2.5 pb-2">Elige una región</DropdownMenuLabel>
        <DropdownMenuRadioGroup aria-label="Región" value={value} onValueChange={onChange}>
          <DropdownMenuRadioItem className={regionItem} value="">
            <Globe2Icon aria-hidden="true" className="text-muted-foreground" />
            Todo Chile
          </DropdownMenuRadioItem>
          <DropdownMenuSeparator className="mx-1.5" />
          {regions.map(({ slug, name }) => (
            <DropdownMenuRadioItem className={regionItem} key={slug} value={slug}>
              <MapPinIcon aria-hidden="true" className="text-muted-foreground" />
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

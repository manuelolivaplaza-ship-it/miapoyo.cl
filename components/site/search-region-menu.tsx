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

const regionItem = "min-h-10 cursor-pointer gap-2.5 rounded-lg pr-9 pl-2.5 data-[state=checked]:bg-muted data-[state=checked]:font-medium"

export function SearchRegionMenu({
  regions,
  value,
  onChange,
}: {
  regions: SearchRegion[]
  value: string
  onChange: (value: string) => void
}) {
  const name = regions.find(({ slug }) => slug === value)?.name ?? "Todo Chile"

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Región, ${name}`}
          className="group flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors hover:bg-foreground/5 data-[state=open]:bg-foreground/8 sm:w-44 sm:justify-start sm:px-3"
        >
          <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="hidden flex-1 truncate text-left sm:block">{name}</span>
          <ChevronDownIcon aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 sm:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="end"
        sideOffset={14}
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

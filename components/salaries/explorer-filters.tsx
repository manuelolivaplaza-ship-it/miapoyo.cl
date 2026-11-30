"use client"

import { useId } from "react"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { SalaryCells } from "@/lib/data/views"
import type { SearchRegion } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

export type SalaryStats = Pick<SalaryCells, "p25" | "p50" | "p75" | "media">
export type SalaryMetric = "p50" | "media"

export interface SalaryGroup {
  code: string
  name: string
  shortName: string
  byRegion: Record<string, SalaryStats>
}

export const salaryMetricLabels = { p50: "Mediana", media: "Promedio" } as const

export function SalaryRegionFilter({ regions, value, onChange }: {
  regions: SearchRegion[]
  value: string
  onChange: (region: string) => void
}) {
  const id = useId()

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Región</Label>
      <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value)} className="w-full [&_select]:h-11 [&_select]:bg-background">
        {regions.map(({ slug, name }) => (
          <NativeSelectOption key={slug} value={slug}>{name}</NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

export function SalaryMetricPicker({ metric, onChange }: { metric: SalaryMetric; onChange: (value: SalaryMetric) => void }) {
  return (
    <div role="group" aria-label="Estadística de sueldo" className="inline-flex w-fit max-w-full gap-1 rounded-lg border bg-muted p-0.5">
      {(["p50", "media"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={metric === value}
          onClick={() => onChange(value)}
          className={cn(
            "min-h-10 rounded-md px-2.5 text-sm font-medium transition-colors sm:px-3",
            metric === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {salaryMetricLabels[value]}
        </button>
      ))}
    </div>
  )
}

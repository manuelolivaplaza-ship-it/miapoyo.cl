"use client"

import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { formatCLPShort, formatRate } from "@/lib/format"
import type { ChartDatum, ValueFormat } from "./types"

const formatters: Record<ValueFormat, (n: number) => string> = {
  rate: formatRate,
  clp: formatCLPShort,
}

export interface HorizontalBarChartProps {
  data: ChartDatum[]
  format: ValueFormat
  seriesLabel: string
  /** Etiqueta a resaltar con el tono más oscuro (por ejemplo, la región elegida). */
  highlight?: string
  labelWidth?: number
}

export function HorizontalBarChart({ data, format, seriesLabel, highlight, labelWidth = 120 }: HorizontalBarChartProps) {
  const fmt = formatters[format]
  const config = { value: { label: seriesLabel, color: "var(--chart-1)" } } satisfies ChartConfig
  const height = data.length * 30 + 16

  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <BarChart accessibilityLayer={false} data={data} layout="vertical" margin={{ left: 0, right: 64, top: 4, bottom: 4 }} barCategoryGap={6}>
        <XAxis type="number" dataKey="value" hide />
        <YAxis
          type="category"
          dataKey="label"
          width={labelWidth}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          interval={0}
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent hideIndicator formatter={(value) => fmt(Number(value))} />}
        />
        <Bar
          dataKey="value"
          radius={3}
          fill="var(--color-value)"
          shape={(props: unknown) => {
            const p = props as { x: number; y: number; width: number; height: number; payload: ChartDatum }
            const muted = highlight && p.payload.label !== highlight
            return (
              <rect
                x={p.x}
                y={p.y}
                width={Math.max(p.width, 0)}
                height={p.height}
                rx={3}
                fill={muted ? "var(--chart-4)" : "var(--color-value)"}
              />
            )
          }}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="value"
            position="right"
            offset={8}
            className="fill-foreground tabular-nums"
            fontSize={12}
            formatter={(value: unknown) => fmt(Number(value))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

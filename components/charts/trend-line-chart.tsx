"use client"

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { formatRate } from "@/lib/format"
import type { ChartDatum } from "./types"

export interface TrendLineChartProps {
  data: ChartDatum[]
  seriesLabel: string
  height?: number
}

export function TrendLineChart({ data, seriesLabel, height = 260 }: TrendLineChartProps) {
  const config = { value: { label: seriesLabel, color: "var(--chart-1)" } } satisfies ChartConfig
  const values = data.map((d) => d.value)
  const min = Math.floor(Math.min(...values) - 0.5)
  const max = Math.ceil(Math.max(...values) + 0.5)

  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <LineChart accessibilityLayer={false} data={data} margin={{ left: 0, right: 12, top: 12, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
          tickFormatter={(v: string) => v.split(" ")[0]}
        />
        <YAxis
          domain={[min, max]}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={(v: number) => formatRate(v)}
        />
        <ChartTooltip content={<ChartTooltipContent formatter={(value) => formatRate(Number(value))} />} />
        <Line
          dataKey="value"
          type="monotone"
          stroke="var(--color-value)"
          strokeWidth={2}
          dot={{ r: 2.5, fill: "var(--color-value)" }}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  )
}

"use client"

import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import type { HorizontalBarChartProps } from "./horizontal-bar-chart"
import type { TrendLineChartProps } from "./trend-line-chart"

// Recharts pesa. Se descarga solo cuando el gráfico está por entrar en pantalla,
// y el espacio queda reservado para no mover el layout (CLS).

const HorizontalBarChart = dynamic(() => import("./horizontal-bar-chart").then((m) => m.HorizontalBarChart), {
  ssr: false,
})
const TrendLineChart = dynamic(() => import("./trend-line-chart").then((m) => m.TrendLineChart), { ssr: false })

function useNearViewport<T extends Element>() {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || visible) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: "0px" },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])
  return { ref, visible }
}

function Placeholder() {
  return <div className="size-full animate-pulse rounded-md bg-muted/60 motion-reduce:animate-none" />
}

export function LazyBarChart(props: HorizontalBarChartProps) {
  const { ref, visible } = useNearViewport<HTMLDivElement>()
  const height = props.data.length * 30 + 16
  return (
    <div ref={ref} style={{ minHeight: height }} aria-hidden="true">
      {visible ? <HorizontalBarChart {...props} /> : <div style={{ height }}><Placeholder /></div>}
    </div>
  )
}

export function LazyLineChart(props: TrendLineChartProps) {
  const { ref, visible } = useNearViewport<HTMLDivElement>()
  const height = props.height ?? 260
  return (
    <div ref={ref} style={{ minHeight: height }} aria-hidden="true">
      {visible ? <TrendLineChart {...props} /> : <div style={{ height }}><Placeholder /></div>}
    </div>
  )
}

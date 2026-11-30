"use client"

import Script from "next/script"
import { useEffect, useSyncExternalStore } from "react"
import {
  analyticsAvailable,
  readConsent,
  subscribeConsent,
  track,
  type AnalyticsEvent,
  type AnalyticsParams,
} from "@/lib/analytics"

const GA_ID = process.env.NEXT_PUBLIC_GA_ID

const noopSubscribe = () => () => {}

/** true solo en el navegador, en producción, con GA_ID y en el dominio final. */
export function useAnalyticsAvailable() {
  return useSyncExternalStore(
    noopSubscribe,
    () => analyticsAvailable(window.location.hostname),
    () => false,
  )
}

function compact(params: AnalyticsParams): AnalyticsParams {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""))
}

/**
 * GA4 con Consent Mode v2: todo en «denied» por defecto; analytics_storage pasa a «granted»
 * solo si la persona acepta (components/site/consent.tsx).
 * Además delega clics: [data-track] (por ejemplo, enlaces a ProgramBI renderizados en servidor)
 * y descargas de CSV de /datos.
 */
export function Analytics() {
  const available = useAnalyticsAvailable()
  const consent = useSyncExternalStore(subscribeConsent, readConsent, () => null)

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null
      const el = target?.closest<HTMLElement>("[data-track]")
      if (el) {
        track(el.dataset.track as AnalyticsEvent, compact({
          section: el.dataset.section,
          course: el.dataset.course,
          cargo: el.dataset.cargo,
          dataset: el.dataset.dataset,
        }))
        return
      }
      const link = target?.closest<HTMLAnchorElement>("a[href]")
      const href = link?.getAttribute("href") ?? ""
      if (/^(https?:\/\/[^/]+)?\/datos\/.+\.csv(\?.*)?$/.test(href)) {
        const file = href.split("?")[0].split("/").pop() ?? ""
        track("download_csv", { dataset: file.replace(/\.csv$/, "") })
      }
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])

  // Core Web Vitals de campo: solo con consentimiento y GA activo.
  useEffect(() => {
    if (!available || consent !== "granted") return
    let cancelled = false
    import("web-vitals").then(({ onLCP, onINP, onCLS }) => {
      if (cancelled) return
      const report = (metric: { name: string; value: number; rating: string; id: string }) =>
        track("web_vitals", {
          metric_name: metric.name,
          // CLS va sin unidad; LCP e INP en milisegundos.
          metric_value: Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value),
          metric_rating: metric.rating,
          metric_id: metric.id,
        })
      onLCP(report)
      onINP(report)
      onCLS(report)
    })
    return () => {
      cancelled = true
    }
  }, [available, consent])

  if (!available) return null

  const initial = consent === "granted" ? "granted" : "denied"
  return (
    <>
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'${initial}',wait_for_update:500});gtag('js',new Date());gtag('config','${GA_ID}');`}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
    </>
  )
}

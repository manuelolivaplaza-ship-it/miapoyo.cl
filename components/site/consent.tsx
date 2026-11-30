"use client"

import Link from "next/link"
import { useSyncExternalStore } from "react"
import { useAnalyticsAvailable } from "@/components/site/analytics"
import { Button } from "@/components/ui/button"
import { readConsent, subscribeConsent, writeConsent } from "@/lib/analytics"

const preview = process.env.NEXT_PUBLIC_CONSENT_PREVIEW === "1"

/**
 * Aviso de analítica. Solo se muestra cuando GA4 cargaría (producción, dominio final)
 * o con NEXT_PUBLIC_CONSENT_PREVIEW=1 para probarlo en local.
 * Los dos botones pesan lo mismo, no hay casillas premarcadas y rechazar toma un clic.
 */
export function ConsentBanner() {
  const available = useAnalyticsAvailable()
  const consent = useSyncExternalStore(subscribeConsent, readConsent, () => "granted" as const)

  if (!(available || preview) || consent !== null) return null

  return (
    <section
      aria-labelledby="consent-title"
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background shadow-[0_-4px_16px_rgb(0_0_0/0.06)]"
    >
      <div className="container-page flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl text-sm">
          <h2 id="consent-title" className="font-medium">
            Analítica del sitio
          </h2>
          <p className="mt-1 text-muted-foreground">
            Si aceptas, usamos Google Analytics para contar visitas y ver qué páginas sirven. Google Analytics no recibe tu CV
            ni tus mensajes. Detalle en la{" "}
            <Link href="/privacidad" className="underline underline-offset-4 hover:text-foreground">
              política de privacidad
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <Button type="button" variant="outline" onClick={() => writeConsent("denied")}>
            Rechazar
          </Button>
          <Button type="button" variant="outline" onClick={() => writeConsent("granted")}>
            Aceptar analítica
          </Button>
        </div>
      </div>
    </section>
  )
}

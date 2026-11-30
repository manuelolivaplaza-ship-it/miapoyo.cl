"use client"

import { useState } from "react"
import { track } from "@/lib/analytics"

// Opción «Notificaciones en el navegador»: deshabilitada y marcada «Próximamente».
// El clic solo mide interés. No toca Notification ni el service worker: el push está apagado
// (ver lib/alerts/push.ts).
export function PushComingSoon({ source }: { source: "alertas" | "panel" }) {
  const [noted, setNoted] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
      <span className="flex min-h-10 items-center">Notificaciones en el navegador</span>
      <button
        type="button"
        onClick={() => {
          track("push_optin_coming_soon_click", { source })
          setNoted(true)
        }}
        className="inline-flex min-h-10 items-center rounded-md border border-dashed border-foreground/40 px-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        Próximamente
      </button>
      {noted && (
        <span role="status" className="text-xs">
          Aún no están disponibles. Anotamos tu interés, sin datos personales.
        </span>
      )}
    </div>
  )
}

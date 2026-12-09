"use client"

import { track } from "@/lib/analytics"
import { buildPortalOutboundLinks } from "@/lib/jobs/portal-links"

interface OtherPortalsBlockProps {
  cargo?: string
  cargoSlug?: string
  ciudad?: string
  regionSlug?: string
  pagina: string
  isPublicSector?: boolean
}

export function OtherPortalsBlock({
  cargo,
  cargoSlug,
  ciudad,
  regionSlug,
  pagina,
  isPublicSector,
}: OtherPortalsBlockProps) {
  const links = buildPortalOutboundLinks({
    cargo,
    cargoSlug,
    ciudad,
    regionSlug,
    isPublicSector,
  })
  if (links.length === 0) return null

  const cargoLabel = cargo?.trim() || "empleo"
  const ciudadLabel = ciudad?.trim() || "Chile"

  function handlePortalClick(portalId: string) {
    track("portal_outbound_click", {
      portal: portalId,
      cargo: cargoLabel,
      ciudad: ciudadLabel,
      pagina,
    })
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      try {
        const blob = new Blob(
          [JSON.stringify({ portal: portalId, cargo: cargoLabel, ciudad: ciudadLabel, pagina })],
          { type: "application/json" },
        )
        navigator.sendBeacon("/api/empleos/portal-click", blob)
        return
      } catch {
        // Fallback a fetch
      }
    }
    fetch("/api/empleos/portal-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portal: portalId, cargo: cargoLabel, ciudad: ciudadLabel, pagina }),
      keepalive: true,
    }).catch(() => undefined)
  }

  return (
    <aside
      aria-label="Busca también en otros portales"
      className="mt-8 rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5"
    >
      <p className="text-xs font-medium text-foreground sm:text-sm">
        ¿No encontraste lo que buscas? Busca “{cargoLabel}” en {ciudadLabel} en:
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map((item) => (
          <li key={item.id}>
            <a
              href={item.url}
              target="_blank"
              rel="nofollow noopener noreferrer"
              onClick={() => handlePortalClick(item.id)}
              className="inline-flex min-h-9 items-center rounded-full border border-black/[0.12] bg-background px-3.5 text-xs font-medium text-foreground underline-offset-4 hover:border-foreground hover:underline"
            >
              {item.nombre}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}

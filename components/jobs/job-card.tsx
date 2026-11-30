"use client"

import { useEffect } from "react"
import { track } from "@/lib/analytics"
import { formatCLPShort } from "@/lib/format"
import { modalityLabels, scheduleLabels, type NormalizedOffer } from "@/lib/jobs/types"

// Tarjeta de oferta real (normalizada). Hoy no se renderiza en ninguna página: no hay fuente con permiso.
// Aquí viven `job_view` y `job_click_source`, que solo existen con ofertas reales.

export function salaryLabel(offer: Pick<NormalizedOffer, "salaryMin" | "salaryMax">) {
  if (offer.salaryMin && offer.salaryMax) return `${formatCLPShort(offer.salaryMin)} a ${formatCLPShort(offer.salaryMax)}`
  if (offer.salaryMin) return `Desde ${formatCLPShort(offer.salaryMin)}`
  return "Sueldo no declarado"
}

interface OfferCardProps {
  offer: NormalizedOffer
  regionName: string
  /** «calza: cargo y región; falta: Power BI» */
  reasons?: string
  /** Si la fuente lo exige, el enlace va con rel="nofollow". */
  nofollow?: boolean
  children?: React.ReactNode
}

export function OfferCard({ offer, regionName, reasons, nofollow, children }: OfferCardProps) {
  useEffect(() => {
    track("job_view", { source: offer.source.id, cargo: offer.cargoSlug ?? "sin-mapear" })
  }, [offer.id, offer.source.id, offer.cargoSlug])

  return (
    <article className="rounded-lg border p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <h3 className="text-base font-semibold">{offer.title}</h3>
        <p className="shrink-0 text-sm font-medium tabular-nums">{salaryLabel(offer)}</p>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <li>{offer.comuna ? `${offer.comuna}, ${regionName}` : regionName}</li>
        <li>{modalityLabels[offer.modality]}</li>
        <li>{scheduleLabels[offer.schedule]}</li>
      </ul>
      {reasons && <p className="mt-3 text-sm">{reasons}</p>}
      <p className="mt-3 text-sm text-muted-foreground">
        Fuente: {offer.source.name}.{" "}
        <a
          href={offer.url}
          target="_blank"
          rel={nofollow ? "nofollow noopener" : "noopener"}
          onClick={() => track("job_click_source", { source: offer.source.id })}
          className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
        >
          Ver la oferta original
          <span className="sr-only"> (abre en una pestaña nueva)</span>
        </a>
      </p>
      {children}
    </article>
  )
}

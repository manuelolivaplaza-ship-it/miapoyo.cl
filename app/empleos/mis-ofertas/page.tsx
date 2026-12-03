import { redirect } from "next/navigation"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Radar y postulaciones",
  description: "Accede a tu radar de empleos y postulaciones en MiApoyo.",
  path: "/empleos/mis-ofertas",
  noindex: true,
})

export default function LegacyMisOfertasRedirect() {
  redirect("/app/empleos")
}

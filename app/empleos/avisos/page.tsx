import { redirect } from "next/navigation"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Avisos de empleo",
  description: "Accede a tus avisos y coincidencias en MiApoyo.",
  path: "/empleos/avisos",
  noindex: true,
})

export default function LegacyAvisosRedirect() {
  redirect("/app/empleos")
}

import { redirect } from "next/navigation"
import { buildMetadata } from "@/lib/seo"

export const metadata = {
  ...buildMetadata({
    title: "Tu plataforma",
    description: "Accede a tu espacio en MiApoyo.",
    path: "/panel",
    noindex: true,
  }),
  robots: { index: false, follow: false },
}

export default function LegacyPanelRedirect() {
  redirect("/app")
}

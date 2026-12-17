import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { buildMetadata } from "@/lib/seo"

const baseMeta = buildMetadata({
  title: "Formulario para publicar un aviso",
  description: "Formulario para ingresar y verificar un aviso de empleo directo en MiApoyo.cl.",
  path: "/empleos/publicar",
  ogKicker: "Empleadores",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: "Formulario para publicar un aviso · MiApoyo" },
  robots: { index: false, follow: true },
}

export default function PublicarEmpleoPage() {
  redirect("/empresas/registro")
}

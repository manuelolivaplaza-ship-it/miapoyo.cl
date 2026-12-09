import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeftIcon } from "lucide-react"
import { EmployerPublishForm } from "@/components/jobs/employer-publish-form"
import { regionOptions } from "@/lib/alerts/options"
import { buildMetadata } from "@/lib/seo"

const baseMeta = buildMetadata({
  title: "Formulario para publicar un aviso",
  description:
    "Formulario para ingresar y verificar un aviso de empleo directo en MiApoyo.cl.",
  path: "/empleos/publicar",
  ogKicker: "Empleadores",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: "Formulario para publicar un aviso · MiApoyo" },
  robots: { index: false, follow: true },
}

export default function PublicarEmpleoPage() {
  const regions = regionOptions()

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/empleos"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver al buscador de empleos</span>
      </Link>

      <header className="mt-4 space-y-3">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Publicación directa</p>
        <h1 className="display text-[clamp(2rem,5vw,3.25rem)] leading-[1.02] tracking-[-0.02em] text-foreground">
          Publica un aviso de empleo <em className="italic">en MiApoyo</em>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Gratis para empleadores en Chile. Validamos RUT o dominio corporativo, aplicamos filtros anti-estafa y
          mostramos la referencia salarial del INE junto a tu vacante para postulantes informados.
        </p>
      </header>

      <div className="mt-8">
        <EmployerPublishForm regions={regions} />
      </div>
    </main>
  )
}

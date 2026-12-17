import type { Metadata } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { EmployerWorkspace } from "@/components/empresas/panel/workspace"
import { regionOptions } from "@/lib/alerts/options"
import { EMPLOYER_SESSION_COOKIE, verifyEmployerSessionToken } from "@/lib/jobs/ats-connections"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = buildMetadata({
  title: "Panel de empresas",
  description:
    "Publica avisos, revisa postulantes con su CV, mueve a cada persona por tu proceso de selección e invita a tu equipo. Gratis.",
  path: "/empresas/panel",
  noindex: true,
  ogKicker: "Empresas",
})

type Props = {
  searchParams: Promise<{
    token?: string
    invitacion?: string
    reclamar?: string
    demo?: string
    vista?: string
    nuevo?: string
    ats?: string
    atsSlug?: string
  }>
}

async function PanelContent({ searchParams }: Props) {
  const [params, jar] = await Promise.all([searchParams, cookies()])
  // Enlaces antiguos de "reclamar ficha" llevan al registro, que es donde se reclama una empresa.
  if (params.reclamar) redirect(`/empresas/registro?reclamar=${encodeURIComponent(params.reclamar)}`)

  const session = verifyEmployerSessionToken(jar.get(EMPLOYER_SESSION_COOKIE)?.value)
  // Datos ficticios para revisar el diseño en desarrollo; nunca en producción.
  const demo = process.env.NODE_ENV !== "production" && params.demo === "1"

  const preloadedAts =
    params.ats && params.atsSlug
      ? { provider: params.ats, slug: params.atsSlug }
      : undefined

  return (
    <EmployerWorkspace
      // Clave distinta para que salir de la demostración monte el panel desde cero.
      key={demo ? "demo" : "panel"}
      initialSession={session ? { email: session.email, companySlug: session.companySlug } : null}
      magicToken={params.token ?? null}
      inviteToken={params.invitacion ?? null}
      demo={demo}
      initialView={params.vista ?? null}
      autoOpenNew={params.nuevo === "1"}
      preloadedAts={preloadedAts}
      regions={regionOptions()}
    />
  )
}

export default function EmpresasPanelPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div data-app-workspace className="min-h-dvh bg-[#eef0f3]" aria-busy="true" aria-label="Cargando panel de empresas" />}>
      <PanelContent searchParams={searchParams} />
    </Suspense>
  )
}

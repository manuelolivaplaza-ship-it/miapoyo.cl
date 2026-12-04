import { ArrowLeftIcon, Building2Icon } from "lucide-react"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import Link from "next/link"
import { Suspense } from "react"
import { EmployerPanel } from "@/components/jobs/employer-panel"
import { LoadingRows } from "@/components/site/states"
import { EMPLOYER_SESSION_COOKIE, verifyEmployerSessionToken } from "@/lib/jobs/ats-connections"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = buildMetadata({
  title: "Panel de empresas",
  description:
    "Administra tus avisos publicados, revisa postulaciones directas, descarga CV en JSON y gestiona conexiones ATS.",
  path: "/empresas/panel",
  noindex: true,
  ogKicker: "Empresas",
})

type Props = {
  searchParams: Promise<{ token?: string }>
}

async function EmployerPanelContent({ searchParams }: Props) {
  const [{ token }, jar] = await Promise.all([searchParams, cookies()])
  const session = verifyEmployerSessionToken(jar.get(EMPLOYER_SESSION_COOKIE)?.value)

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/empresas"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver al directorio de empresas</span>
      </Link>

      <header className="mt-5 space-y-3 pb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-muted-foreground">
          <Building2Icon className="size-3.5" aria-hidden="true" />
          Gestión de empleadores
        </span>
        <h1 className="display text-[clamp(1.9rem,4.5vw,2.9rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Panel de empresas
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Consulta métricas de tus avisos, actualiza estados de postulaciones directas, revoca conexiones ATS y edita
          el comentario público de tu empresa.
        </p>
      </header>

      <EmployerPanel
        initialSession={session ? { email: session.email, companySlug: session.companySlug } : null}
        magicToken={token ?? null}
      />
    </main>
  )
}

export default function EmpresasPanelPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<LoadingRows rows={6} label="Cargando panel de empresas" />}>
      <EmployerPanelContent searchParams={searchParams} />
    </Suspense>
  )
}

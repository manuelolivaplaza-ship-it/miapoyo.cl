import { ArrowLeftIcon, CheckCircle2Icon, Link2Icon, ShieldAlertIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { AtsConnectForm } from "@/components/jobs/ats-connect-form"
import { LoadingRows } from "@/components/site/states"
import {
  ATS_AUTHORIZATION_TEXT,
  ATS_AUTHORIZATION_VERSION,
  ATS_PROVIDERS,
  verifyAtsConnectionToken,
} from "@/lib/jobs/ats-connections"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = buildMetadata({
  title: "Conectar ATS de empresa",
  description:
    "Conecta tu sistema de reclutamiento (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR o Buk) con MiApoyo.cl.",
  path: "/empresas/conectar",
  noindex: true,
  ogKicker: "Empresas",
})

type Props = {
  searchParams: Promise<{ token?: string }>
}

async function AtsConnectContent({ searchParams }: Props) {
  const { token } = await searchParams
  const verification = token ? await verifyAtsConnectionToken(token) : null

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/empresas/publicar"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver a publicar empleo</span>
      </Link>

      <header className="mt-5 space-y-3 pb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-muted-foreground">
          <Link2Icon className="size-3.5" aria-hidden="true" />
          Conexión de ATS autorizada
        </span>
        <h1 className="display text-[clamp(1.9rem,4.5vw,2.9rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Conecta tu ATS con MiApoyo.cl
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Previsualiza tus vacantes públicas, autoriza la sincronización mediante RUT y correo corporativo, y mantén tus
          ofertas actualizadas automáticamente.
        </p>
      </header>

      {verification ? (
        <section
          role="status"
          className={`space-y-4 rounded-2xl border p-6 sm:p-8 ${
            verification.ok ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-start gap-3">
            {verification.ok ? (
              <CheckCircle2Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlertIcon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            )}
            <div className="space-y-2">
              <h2 className="text-base font-semibold">
                {verification.ok ? "Conexión ATS activada" : "No pudimos activar la conexión"}
              </h2>
              <p className="text-sm leading-relaxed">{verification.message}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/empresas/panel"
              className="inline-flex min-h-10 items-center rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
            >
              Ir al panel de empresas
            </Link>
            <Link
              href="/empresas/conectar"
              className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-foreground"
            >
              Conectar otro ATS
            </Link>
          </div>
        </section>
      ) : (
        <AtsConnectForm
          providers={ATS_PROVIDERS}
          authorizationVersion={ATS_AUTHORIZATION_VERSION}
          authorizationText={ATS_AUTHORIZATION_TEXT}
        />
      )}
    </main>
  )
}

export default function EmpresasConectarPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<LoadingRows rows={6} label="Cargando conexión de ATS" />}>
      <AtsConnectContent searchParams={searchParams} />
    </Suspense>
  )
}

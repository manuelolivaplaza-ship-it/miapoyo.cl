import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeftIcon, CheckCircle2Icon, ShieldAlertIcon } from "lucide-react"
import { Suspense } from "react"
import { verifyEmployerOfferToken } from "@/lib/jobs/moderation"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = {
  ...buildMetadata({
    title: "Verificar publicación de empleo",
    description: "Confirma tu correo corporativo para enviar tu aviso de empleo a moderación en MiApoyo.cl.",
    path: "/empleos/verificar",
    ogKicker: "Empleadores",
  }),
  robots: { index: false, follow: true },
}

async function VerifyContent({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const params = await searchParams
  const token = typeof params.token === "string" ? params.token.trim() : ""

  if (!token) {
    return (
      <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldAlertIcon className="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden="true" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Falta el token de verificación</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Abre el enlace completo que enviamos a tu correo electrónico para confirmar tu publicación.
            </p>
            <div className="pt-2">
              <Link
                href="/empresas/publicar"
                className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
              >
                Publicar un aviso
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const result = await verifyEmployerOfferToken(token)

  if (!result.ok) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldAlertIcon className="mt-0.5 size-6 shrink-0 text-red-800" aria-hidden="true" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-red-950">No pudimos verificar el enlace</h2>
            <p className="text-sm leading-relaxed text-red-900">{result.message}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/empresas/publicar"
                className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
              >
                Enviar nuevo aviso
              </Link>
              <Link
                href="/empleos"
                className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-5 text-sm font-medium text-foreground hover:border-foreground"
              >
                Ir a empleos
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <CheckCircle2Icon className="mt-0.5 size-6 shrink-0 text-emerald-800" aria-hidden="true" />
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">Correo verificado correctamente</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Confirmamos la publicación de <strong className="text-foreground">{result.offer.title}</strong> para{" "}
            <strong className="text-foreground">{result.offer.company}</strong>. Tu aviso quedó en revisión de
            moderación y se publicará en el catálogo tras aprobarse.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/empleos"
              className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
            >
              Ver catálogo de empleos
            </Link>
            <Link
              href="/empresas/publicar"
              className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-5 text-sm font-medium text-foreground hover:border-foreground"
            >
              Publicar otra vacante
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function VerificarEmpleoPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/empleos"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
        <span>Volver al buscador de empleos</span>
      </Link>

      <header className="mt-4 space-y-3">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Verificación de empleador</p>
        <h1 className="display text-[clamp(2rem,5vw,3rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Confirmación de <em className="italic">publicación</em>
        </h1>
      </header>

      <div className="mt-8">
        <Suspense
          fallback={
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-6 text-sm text-muted-foreground">
              Verificando enlace de confirmación...
            </div>
          }
        >
          <VerifyContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  )
}

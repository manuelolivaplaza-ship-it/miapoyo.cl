import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { getInboundDraftByToken } from "@/lib/jobs/inbound-draft"
import { buildMetadata } from "@/lib/seo"
import { ConfirmDraftClient } from "@/components/jobs/confirm-draft-client"

export const metadata: Metadata = buildMetadata({
  title: "Confirmar borrador de empleo",
  description: "Revisa y confirma tu borrador enviado por WhatsApp o correo para enviarlo a moderación.",
  path: "/empleos/confirmar-borrador",
  noindex: true,
})

type Props = { searchParams: Promise<{ token?: string }> }

async function ConfirmDraftContent({ searchParams }: Props) {
  const { token } = await searchParams
  if (!token) {
    return (
      <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-6 text-sm text-muted-foreground">
        Falta el enlace de confirmación. Envía tu aviso por WhatsApp o correo para recibir un enlace válido.
      </div>
    )
  }

  const lookup = await getInboundDraftByToken(token)
  if (!lookup.ok || !lookup.draft) {
    return (
      <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
        <p>{lookup.error ?? "Este enlace de confirmación no es válido o venció."}</p>
        <Link href="/empresas/publicar" className="inline-block font-medium underline">
          Publicar desde el formulario web
        </Link>
      </div>
    )
  }

  return <ConfirmDraftClient token={token} initial={lookup.draft.extracted_payload} />
}

export default function ConfirmarBorradorPage({ searchParams }: Props) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="space-y-2 pb-6">
        <h1 className="display text-[clamp(1.8rem,4vw,2.6rem)] leading-[1.05] text-foreground">
          Confirma tu borrador de empleo
        </h1>
        <p className="text-sm text-muted-foreground">
          Revisa los datos extraídos antes de enviar la vacante a moderación.
        </p>
      </header>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl border bg-[#FAFAFA]" />}>
        <ConfirmDraftContent searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

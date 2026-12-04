import type { Metadata } from "next"
import Link from "next/link"
import { ShieldAlertIcon } from "lucide-react"
import { Suspense } from "react"
import { ModerationPanel } from "@/components/jobs/moderation-panel"
import { requireAdmin } from "@/lib/account/admin"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = {
  ...buildMetadata({
    title: "Panel de moderación de empleos",
    description: "Revisión y aprobación de vacantes enviadas por empleadores en MiApoyo.cl.",
    path: "/panel/moderacion",
  }),
  robots: { index: false, follow: false },
}

async function isAuthorizedAdmin(): Promise<{ ok: boolean; email?: string }> {
  try {
    const res = (await requireAdmin()) as unknown
    if (!res || res instanceof Response) return { ok: false }
    if (typeof res === "object" && res !== null) {
      const obj = res as { error?: unknown; ok?: boolean; user?: { email?: string | null }; email?: string | null }
      if (obj.error) return { ok: false }
      if (obj.ok === false) return { ok: false }
      return { ok: true, email: obj.user?.email ?? obj.email ?? undefined }
    }
    return { ok: false }
  } catch {
    return { ok: false }
  }
}

async function ModerationGate() {
  const auth = await isAuthorizedAdmin()
  if (!auth.ok) {
    return (
      <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldAlertIcon className="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden="true" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Acceso restringido</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Este panel está reservado para cuentas administradoras autorizadas de MiApoyo.cl.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/empleos"
                className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
              >
                Volver a empleos
              </Link>
              <Link
                href="/app"
                className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-5 text-sm font-medium text-foreground hover:border-foreground"
              >
                Ir a mi cuenta
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {auth.email && (
        <p className="text-xs text-muted-foreground">
          Sesión de moderación activa: <strong className="text-foreground">{auth.email}</strong>
        </p>
      )}
      <ModerationPanel />
    </div>
  )
}

export default function ModeracionPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="space-y-3">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Administración</p>
        <h1 className="display text-[clamp(2rem,5vw,3rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Moderación de <em className="italic">empleos</em>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Revisa las vacantes con correo verificado, valida señales de RUT y dominio corporativo y decide su publicación
          en el catálogo de MiApoyo.cl.
        </p>
      </header>

      <div className="mt-8">
        <Suspense
          fallback={
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-6 text-sm text-muted-foreground">
              Verificando permisos de administración...
            </div>
          }
        >
          <ModerationGate />
        </Suspense>
      </div>
    </main>
  )
}

import type { Metadata } from "next"
import { Suspense } from "react"
import { EmployerSignup } from "@/components/empresas/employer-signup"
import { getClaimPreload } from "@/lib/empresas/claim-preload"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = buildMetadata({
  title: "Registra tu empresa gratis",
  description:
    "Crea la cuenta de tu empresa en MiApoyo.cl: publica avisos gratis, recibe postulaciones con CV y gestiona tu proceso de selección en un solo panel.",
  path: "/empresas/registro",
  ogKicker: "Empresas",
})

type Props = {
  searchParams: Promise<{ reclamar?: string; correo?: string }>
}

/** "andes-logistica" → "Andes Logistica": nombre provisional de la ficha que se reclama (la persona puede corregirlo). */
function nameFromSlug(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ")
    .slice(0, 160)
}

async function SignupContent({ searchParams }: Props) {
  const params = await searchParams
  const claimSlug = params.reclamar && /^[a-z0-9-]{2,120}$/.test(params.reclamar) ? params.reclamar : null
  const email = params.correo && params.correo.length <= 160 ? params.correo : null
  const preload = claimSlug ? await getClaimPreload(claimSlug).catch(() => null) : null
  return (
    <EmployerSignup
      claimSlug={claimSlug}
      claimName={preload?.name ?? (claimSlug ? nameFromSlug(claimSlug) : null)}
      initialEmail={email}
      initialWebsite={preload?.website ?? ""}
      detectedAtsProvider={preload?.atsProvider ?? undefined}
      detectedAtsSlug={preload?.atsSlug ?? undefined}
      detectedOfferCount={preload?.activeCount ?? 0}
    />
  )
}

export default function EmpresasRegistroPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div data-app-workspace className="min-h-dvh bg-white" aria-busy="true" aria-label="Cargando registro de empresas" />}>
      <SignupContent searchParams={searchParams} />
    </Suspense>
  )
}

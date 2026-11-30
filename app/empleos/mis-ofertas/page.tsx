import { Suspense } from "react"
import { JobDashboard } from "@/components/jobs/job-dashboard"
import { cargos, regions } from "@/lib/data/official"
import { offerIdPattern } from "@/lib/jobs/catalog-model"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Mis ofertas de empleo",
  description: "Personaliza tu búsqueda de empleo, revisa el calce de cada aviso y organiza el seguimiento de tus postulaciones.",
  path: "/empleos/mis-ofertas",
  noindex: true,
})

async function Ofertas({ searchParams }: PageProps<"/empleos/mis-ofertas">) {
  const { aviso, volver, desde } = await searchParams
  return <JobDashboard
    noticeId={typeof aviso === "string" && offerIdPattern.test(aviso) ? aviso : undefined}
    returnOfferId={typeof volver === "string" && offerIdPattern.test(volver) ? volver : undefined}
    fromCv={desde === "cv"}
    regions={regions.map(({ slug, name }) => ({ slug, name }))}
    roles={cargos.map(({ slug, name }) => ({ slug, name }))}
  />
}

export default function MisOfertasPage(props: PageProps<"/empleos/mis-ofertas">) {
  return <Suspense fallback={<p role="status" className="container-page py-7 text-sm text-muted-foreground">Cargando tu búsqueda…</p>}>
    <Ofertas {...props} />
  </Suspense>
}

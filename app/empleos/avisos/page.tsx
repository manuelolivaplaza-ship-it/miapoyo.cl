import { JobNotificationsPage } from "@/components/jobs/job-notifications"
import { PageHeader } from "@/components/site/page-header"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Avisos de empleo",
  description: "Revisa las ofertas que MiApoyo encontró para tu perfil de búsqueda.",
  path: "/empleos/avisos",
  noindex: true,
})

export default function AvisosDeEmpleoPage() {
  return (
    <>
      <PageHeader title="Avisos de empleo" description="Revisa las coincidencias de tu perfil de búsqueda." crumbs={[{ href: "/empleos/mis-ofertas", label: "Mis ofertas" }]} />
      <div className="container-page py-7"><div className="max-w-xl"><JobNotificationsPage /></div></div>
    </>
  )
}

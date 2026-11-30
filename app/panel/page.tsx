import Link from "next/link"
import { ProfileLevels } from "@/components/account/profile-levels"
import { PanelView } from "@/components/alerts/panel-view"
import { PageHeader } from "@/components/site/page-header"
import { Button } from "@/components/ui/button"
import { cargoOptions, regionOptions } from "@/lib/alerts/options"
import { hasActiveSources } from "@/lib/jobs/sources"
import { buildMetadata } from "@/lib/seo"

export const metadata = {
  ...buildMetadata({
    title: "Tu panel",
    description: "Tus alertas de empleo y tus datos en MiApoyo.",
    path: "/panel",
    noindex: true,
  }),
  robots: { index: false, follow: false },
}

export default function PanelPage() {
  return (
    <>
      <PageHeader
        title="Tu panel"
        description="Tu perfil, tus alertas y lo que encontramos para ellas."
        aside={
          <Button asChild variant="outline">
            <Link href="/empleos/mis-ofertas">Mis ofertas de empleo</Link>
          </Button>
        }
      />
      <div className="container-page py-10">
        <ProfileLevels cargos={cargoOptions()} regions={regionOptions()} />
        <PanelView cargos={cargoOptions()} regions={regionOptions()} hasSources={hasActiveSources()} />
      </div>
    </>
  )
}

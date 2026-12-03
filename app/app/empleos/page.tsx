import { Suspense } from "react"
import { JobsWorkspace } from "@/components/platform/jobs-workspace"
import { LoadingRows } from "@/components/site/states"
import { getCargoRefOptions, getRegionRefOptions } from "@/lib/platform/salary-refs"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Radar y postulaciones",
  description: "Ofertas priorizadas para tu perfil, estación de postulación asistida y tablero de seguimiento.",
  path: "/app/empleos",
  noindex: true,
})

export default function PlatformJobsPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-10">
          <LoadingRows rows={4} label="Cargando tu radar y postulaciones" />
        </div>
      }
    >
      <JobsWorkspace cargos={getCargoRefOptions()} regions={getRegionRefOptions()} />
    </Suspense>
  )
}

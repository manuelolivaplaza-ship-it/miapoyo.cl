import { Suspense } from "react"
import { CvHub } from "@/components/platform/cv-hub"
import { LoadingRows } from "@/components/site/states"
import { cargoOptions, regionOptions } from "@/lib/alerts/options"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Mi currículum",
  description: "Edita tu currículum, guárdalo en tu cuenta, analiza un PDF o Word y lleva tus habilidades a tu Radar.",
  path: "/app/cv",
  noindex: true,
})

export default function AppCvPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-10">
          <LoadingRows rows={3} label="Cargando Mi currículum" />
        </div>
      }
    >
      <CvHub cargos={cargoOptions()} regions={regionOptions()} />
    </Suspense>
  )
}

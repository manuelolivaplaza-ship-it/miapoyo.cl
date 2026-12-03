import { CommandCenter } from "@/components/platform/command-center"
import { getCargoRefOptions, getRegionRefOptions } from "@/lib/platform/salary-refs"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Resumen de tu búsqueda",
  description: "Oportunidades priorizadas por tu radar, estado de tus postulaciones y sueldo de referencia INE.",
  path: "/app",
  noindex: true,
})

export default function PlatformHomePage() {
  return <CommandCenter cargos={getCargoRefOptions()} regions={getRegionRefOptions()} />
}

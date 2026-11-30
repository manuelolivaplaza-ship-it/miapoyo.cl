import { salaryOgImage, ogSize } from "@/components/salaries/og-card"
import { cargos, getCargo } from "@/lib/data/official"
import { lowerFirst, salaryCells } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { dataYear } from "@/lib/seo/publicacion"

export const alt = "Sueldo por cargo en Chile, MiApoyo"
export const size = ogSize
export const contentType = "image/png"

export function generateStaticParams() {
  return cargos.map((c) => ({ cargo: c.slug }))
}

export default async function Image({ params }: { params: Promise<{ cargo: string }> }) {
  const { cargo: slug } = await params
  const cargo = getCargo(slug)
  const cells = cargo ? salaryCells(cargo.dataGroup.code) : null
  return salaryOgImage({
    kicker: "Sueldo en Chile",
    title: cargo ? `Sueldo de ${lowerFirst(cargo.name)}` : "Sueldos en Chile",
    figure: cells?.p50 != null ? `${formatCLP(cells.p50)} mediana` : null,
    range: cells?.hasRange ? `Entre ${formatCLP(cells.p25!)} y ${formatCLP(cells.p75!)} al mes` : null,
    footnote: cells ? `Líquido mensual. INE, ESI ${dataYear(cells.estimate)}. Dato del grupo ocupacional` : "INE, ESI",
  })
}

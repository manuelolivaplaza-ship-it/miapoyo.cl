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
  const groupLabel = cargo ? `Dato del grupo ${cargo.dataGroup.name} (INE ESI)` : "Dato del grupo ocupacional (INE ESI)"
  return salaryOgImage({
    kicker: cargo ? `Grupo ${cargo.dataGroup.name}` : "Sueldo en Chile",
    levelBadge: "Dato del grupo",
    title: cargo ? `Sueldo de ${lowerFirst(cargo.name)}` : "Sueldos en Chile",
    figure: cells?.p50 != null ? `${formatCLP(cells.p50)} mediana del grupo` : null,
    range: cells?.hasRange ? `Entre ${formatCLP(cells.p25!)} y ${formatCLP(cells.p75!)} al mes` : null,
    footnote: cells ? `Líquido mensual. ${groupLabel} · ${dataYear(cells.estimate)}` : groupLabel,
  })
}

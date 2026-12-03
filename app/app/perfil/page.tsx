import { Suspense } from "react"
import {
  ProfileWorkspace,
  type ProfileCargoOption,
  type SalaryBenchmark,
} from "@/components/platform/profile-workspace"
import { LoadingRows } from "@/components/site/states"
import { regionOptions } from "@/lib/alerts/options"
import type { SourceLine as SourceLineData } from "@/lib/ai/cv-types"
import { cargos, longDate, pricesMonthLabel } from "@/lib/data/official"
import { salaryCells, salarySourceNote } from "@/lib/data/views"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Mi perfil",
  description: "Edita tus datos de contacto y perfil laboral, revisa tu sueldo de referencia INE y administra tu cuenta.",
  path: "/app/perfil",
  noindex: true,
})

function buildBenchmarks(): {
  cargoList: ProfileCargoOption[]
  benchmarks: Record<string, SalaryBenchmark>
} {
  const regions = regionOptions()
  const cargoList: ProfileCargoOption[] = cargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    groupCode: c.dataGroup.code,
    groupName: c.dataGroup.name,
  }))

  const groups = new Map<string, string>()
  for (const c of cargos) groups.set(c.dataGroup.code, c.dataGroup.name)

  const scopes = [{ slug: "nacional", label: "Chile" }, ...regions.map((r) => ({ slug: r.slug, label: r.name }))]
  const benchmarks: Record<string, SalaryBenchmark> = {}

  for (const [groupCode, groupName] of groups.entries()) {
    for (const scope of scopes) {
      const cells = salaryCells(groupCode, scope.slug)
      if (!cells) continue
      const note = salarySourceNote(cells.estimate)
      const source: SourceLineData = {
        sourceName: note.sourceName,
        sourceUrl: note.sourceUrl,
        series: note.series,
        period: note.period,
        downloadedAtLabel: longDate(note.downloadedAt),
        method: note.method,
        n: note.n,
        methodAnchor: note.methodAnchor,
      }
      benchmarks[`${groupCode}:${scope.slug}`] = {
        scopeLabel: scope.label,
        groupCode,
        groupName,
        pricesMonthLabel: pricesMonthLabel(cells.estimate.pricesMonth),
        p25: cells.p25,
        p50: cells.p50,
        p75: cells.p75,
        hasRange: cells.hasRange,
        source,
      }
    }
  }

  return { cargoList, benchmarks }
}

export default function AppPerfilPage() {
  const { cargoList, benchmarks } = buildBenchmarks()
  const regions = regionOptions()

  return (
    <Suspense
      fallback={
        <div className="container-page py-10">
          <LoadingRows rows={3} label="Cargando Mi perfil" />
        </div>
      }
    >
      <ProfileWorkspace cargos={cargoList} regions={regions} salaryBenchmarks={benchmarks} />
    </Suspense>
  )
}

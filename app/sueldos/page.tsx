import { ArrowDownIcon, ArrowUpRightIcon, MapPinIcon } from "lucide-react"
import Link from "next/link"
import type { SalaryGroup, SalaryStats } from "@/components/salaries/explorer-filters"
import { SalaryComparison } from "@/components/salaries/salary-comparison"
import { SalaryExplorer } from "@/components/salaries/salary-explorer"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
import { cargos, majorGroups, pricesMonthLabel } from "@/lib/data/official"
import { regionList, salaryCells, salarySourceNote } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { FEATURED_CARGOS, searchCareers } from "@/lib/search-cargos"
import { buildMetadata } from "@/lib/seo"
import { isRegionalPair } from "@/lib/seo/publicacion"
import { sueldosDatasetLd } from "@/lib/structured-data/sueldos"

export const metadata = buildMetadata({
  title: "Sueldos por cargo y región en Chile",
  description:
    "Busca tu cargo o carrera y compara mediana, promedio y rango del sueldo líquido mensual por grupo ocupacional y región de Chile. Datos del INE.",
  path: "/sueldos",
  ogKicker: "Sueldos",
})

const shortNames: Record<string, string> = {
  "1": "Dirección y gerencia",
  "2": "Profesionales",
  "3": "Técnicos de nivel medio",
  "4": "Apoyo administrativo",
  "5": "Servicios y ventas",
  "6": "Agro, pesca y silvicultura",
  "7": "Oficios y operaciones manuales",
  "8": "Operadores de máquinas",
  "9": "Ocupaciones elementales",
  "10": "Fuerzas Armadas",
}

const regions = [
  { slug: "nacional", name: "Todo Chile" },
  ...regionList.map(({ slug, name }) => ({ slug, name })),
]

function statsByRegion(code: string): Record<string, SalaryStats> {
  return Object.fromEntries(regions.flatMap(({ slug }) => {
    const cells = salaryCells(code, slug)
    if (!cells) return []
    const { p25, p50, p75, media } = cells
    return [[slug, { p25, p50, p75, media }]]
  }))
}

export default function SueldosPage() {
  const total = salaryCells("total")
  if (!total) throw new Error("Falta el sueldo nacional")

  const dataset = sueldosDatasetLd()
  const groups: SalaryGroup[] = Object.entries(majorGroups).map(([code, name]) => ({
    code, name, shortName: shortNames[code] ?? name, byRegion: statsByRegion(code),
  }))
  const priority = new Map(FEATURED_CARGOS.map((slug, index) => [slug, index]))
  const searchItems = cargos.map(({ slug, name, synonyms, dataGroup }) => ({
    slug,
    name,
    synonyms,
    groupCode: dataGroup.code,
    regions: regionList.filter((region) => isRegionalPair(slug, region.slug)).map((region) => region.slug),
  })).sort((a, b) =>
    (priority.get(a.slug) ?? Infinity) - (priority.get(b.slug) ?? Infinity) || a.name.localeCompare(b.name, "es-CL"),
  )
  const totals = statsByRegion("total")
  const month = pricesMonthLabel(total.estimate.pricesMonth)
  const note = salarySourceNote(total.estimate, false)
  const { p25, p50, p75, media } = total
  const medianPosition = p25 != null && p50 != null && p75 != null && p75 > p25 ? (p50 - p25) / (p75 - p25) * 100 : null

  return (
    <>
      {dataset && <JsonLd data={dataset} />}
      <section aria-labelledby="sueldos-titulo" className="border-b bg-linear-to-b from-background to-muted/60">
        <div className="container-page grid items-center gap-7 pt-14 pb-10 sm:gap-9 sm:pt-20 sm:pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.88fr)] lg:gap-14 lg:pt-24 lg:pb-16">
          <div>
            <h1 id="sueldos-titulo" className="display text-[clamp(2.85rem,9vw,4.65rem)] lg:text-[clamp(3.9rem,5.9vw,5.35rem)]">
              Sueldos por cargo y región <em>en Chile</em>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Busca un cargo o carrera y compara los sueldos líquidos de distintos grupos ocupacionales con datos del INE.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 sm:mt-7">
              <Button asChild size="lg" className="h-12 rounded-full">
                <a href="#buscador">Buscar sueldos <ArrowDownIcon aria-hidden="true" /></a>
              </Button>
              <a href="#comparador" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
                Comparar grupos
              </a>
            </div>
          </div>

          <figure className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 text-white shadow-[0_20px_45px_-34px_#0009] sm:rounded-[1.65rem]">
            <figcaption className="flex flex-wrap justify-between gap-x-3 gap-y-1.5 border-b border-white/15 px-4 py-4 text-sm sm:px-6">
              <span className="flex items-center gap-2 font-medium">
                <MapPinIcon className="size-4" aria-hidden="true" /> Sueldo en Chile
              </span>
              <span className="text-neutral-300">{total.estimate.provenance.series.split(",")[0]}</span>
            </figcaption>
            <div className="px-4 pt-5 pb-4 sm:px-6 sm:pt-6">
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-sm text-neutral-300">Mediana</dt>
                  <dd className="mt-1 text-[clamp(1.25rem,6.1vw,2.45rem)] leading-none font-medium tracking-tight tabular-nums">
                    {p50 != null ? formatCLP(p50) : <span className="text-base text-neutral-300">Sin dato</span>}
                  </dd>
                </div>
                <div className="border-l border-white/15 pl-3 sm:pl-5">
                  <dt className="text-sm text-neutral-300">Promedio</dt>
                  <dd className="mt-1 text-[clamp(1.25rem,6.1vw,2.45rem)] leading-none font-medium tracking-tight tabular-nums">
                    {media != null ? formatCLP(media) : <span className="text-base text-neutral-300">Sin dato</span>}
                  </dd>
                </div>
              </dl>
              {p25 != null && p75 != null && (
                <div className="mt-5 border-t border-white/15 pt-4 sm:mt-6">
                  <p className="text-sm text-neutral-300">Rango de la mitad central</p>
                  <div aria-hidden="true" className="relative my-2.5 h-1.5 rounded-full bg-neutral-600">
                    {medianPosition !== null && (
                      <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-neutral-950 bg-white" style={{ left: `${medianPosition}%` }} />
                    )}
                  </div>
                  <p className="flex justify-between gap-2 text-sm font-medium tabular-nums">
                    <span>{formatCLP(p25)}</span><span className="sr-only">a</span><span>{formatCLP(p75)}</span>
                  </p>
                </div>
              )}
            </div>
            <div className="border-t border-white/15 px-4 py-3 text-xs leading-relaxed text-neutral-300 sm:px-6">
              Ingreso líquido mensual en pesos de {month}.{" "}
              <a href="#fuente-sueldos" className="text-white underline decoration-white/60 underline-offset-2 outline-white hover:decoration-white">Fuente y metodología</a>
            </div>
          </figure>
        </div>
      </section>

      <section id="buscador" aria-labelledby="buscador-titulo" className="container-page py-12 sm:py-16">
        <div className="mb-5 sm:mb-7">
          <h2 id="buscador-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Encuentra tu cargo o carrera</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Cada ficha muestra el sueldo del grupo ocupacional del cargo. Si buscas una carrera, verás los cargos asociados y las cifras de sus grupos.
          </p>
        </div>
        <SalaryExplorer cargos={searchItems} careers={searchCareers()} groups={groups} regions={regions} noData={<NoData />} />
        <div id="fuente-sueldos" className="mt-4">
          <SourceNote note={note} />
        </div>
      </section>

      <section id="comparador" aria-labelledby="comparador-titulo" className="border-y bg-muted/60">
        <div className="container-page py-12 sm:py-16">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mb-7">
            <div>
              <h2 id="comparador-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Compara los sueldos por grupo</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Elige una región para ver cuánto se gana en cada grupo ocupacional y cómo cambia frente al valor nacional.
              </p>
            </div>
            <a href="#regiones" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
              Explorar por región <ArrowDownIcon className="size-4" aria-hidden="true" />
            </a>
          </div>
          <SalaryComparison groups={groups} regions={regions} totals={totals} noData={<NoData />} />
          <SourceNote note={note} className="mt-4" />
        </div>
      </section>

      <section id="regiones" aria-labelledby="regiones-titulo" className="container-page py-12 sm:py-16">
        <h2 id="regiones-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Sueldos por región</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Abre una región para ver el detalle de sus grupos y las fichas de cargo disponibles.
        </p>
        <ul className="mt-5 grid gap-2.5 sm:mt-7 sm:grid-cols-3 lg:grid-cols-4">
          {regionList.map(({ slug, name, officialName }) => {
            const median = totals[slug]?.p50
            return (
              <li key={slug} className="h-full">
                <Link
                  href={`/sueldos/region/${slug}`}
                  prefetch={false}
                  aria-label={`Sueldos en ${officialName}`}
                  className="group flex h-full items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors hover:border-foreground/25 hover:bg-muted/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold group-hover:underline group-hover:underline-offset-4">{name}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground tabular-nums">
                      {median == null ? <NoData /> : `Mediana ${formatCLP(median)}`}
                    </p>
                  </div>
                  <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
        <SourceNote note={note} className="mt-4" />

        <div className="mt-8 border-t pt-4 sm:mt-10">
          <details className="max-w-2xl">
            <summary className="w-fit py-2.5 text-sm font-medium">Cómo interpretar estas cifras</summary>
            <div className="space-y-2 pb-2 text-sm leading-relaxed text-muted-foreground">
              <p>La mediana divide a las personas ocupadas con ingreso en dos mitades. El promedio es la media de todos sus ingresos y cambia más cuando hay sueldos muy altos.</p>
              <p>Las cifras vienen de la Encuesta Suplementaria de Ingresos del INE. Las guías de carreras relacionan estudios con cargos. El ingreso específico de egresados y el ranking de cargos más pedidos siguen sin datos disponibles en MiApoyo.</p>
            </div>
          </details>
          <div className="flex flex-wrap gap-x-5">
            <Link href="/carreras" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
              Explorar carreras <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link href="/datos/desempleo" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
              Ver desempleo por región <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

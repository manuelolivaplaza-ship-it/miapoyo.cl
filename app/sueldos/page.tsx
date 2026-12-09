import { ArrowUpRightIcon, ScaleIcon, ShieldCheckIcon, TrendingUpIcon } from "lucide-react"
import Link from "next/link"
import { MobileCollapse } from "@/components/home/mobile-collapse"
import { CvFrame, Reveal, sectionTitle } from "@/components/site/editorial-frame"
import { ChileTerritoryAtlas, type Macrozone, type TerritoryRegionRow } from "@/components/salaries/chile-territory-atlas"
import type { SalaryGroup, SalaryStats } from "@/components/salaries/explorer-filters"
import { SalaryComparison } from "@/components/salaries/salary-comparison"
import { SalaryExplorer } from "@/components/salaries/salary-explorer"
import { SueldosHeroStudio } from "@/components/salaries/sueldos-hero-studio"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { edicionPath, latestEdicion } from "@/content/indice/ediciones"
import { cargos, getSalary, isPublishable, majorGroups, pricesMonthLabel } from "@/lib/data/official"
import { employedFor, regionList, salaryCells, salarySourceNote, unemploymentFor } from "@/lib/data/views"
import { FEATURED_CARGOS, searchCareers } from "@/lib/search-cargos"
import { buildMetadata } from "@/lib/seo"
import { GROUP_CODES, isRegionalPair } from "@/lib/seo/publicacion"
import { sueldosDatasetLd } from "@/lib/structured-data/sueldos"

export const metadata = buildMetadata({
  title: "Sueldos por cargo y región en Chile",
  description:
    "Busca tu cargo o carrera, ubica tu renta en los percentiles del INE y compara mediana, promedio y rangos líquidos mensuales en las 16 regiones de Chile.",
  path: "/sueldos",
  ogKicker: "Sueldos INE",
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

const NORTH_SLUGS = new Set(["arica-y-parinacota", "tarapaca", "antofagasta", "atacama", "coquimbo"])
const CENTER_SLUGS = new Set(["valparaiso", "metropolitana", "ohiggins", "maule", "nuble"])

function macrozoneFor(slug: string): Macrozone {
  if (NORTH_SLUGS.has(slug)) return "norte"
  if (CENTER_SLUGS.has(slug)) return "centro"
  return "sur"
}

const regions = [
  { slug: "nacional", name: "Todo Chile" },
  ...regionList.map(({ slug, name }) => ({ slug, name })),
]

function fullStatsFor(code: string, regionSlug = "nacional"): SalaryStats | null {
  const est = getSalary(code, regionSlug)
  if (!est) return null
  const pick = (k: "p10" | "p25" | "p50" | "p75" | "p90" | "media") =>
    isPublishable(est.stats[k].quality) ? est.stats[k].value : null
  return {
    p10: pick("p10"),
    p25: pick("p25"),
    p50: pick("p50"),
    p75: pick("p75"),
    p90: pick("p90"),
    media: pick("media"),
  }
}

function statsByRegion(code: string): Record<string, SalaryStats> {
  return Object.fromEntries(
    regions.flatMap(({ slug }) => {
      const stats = fullStatsFor(code, slug)
      return stats ? [[slug, stats]] : []
    }),
  )
}

export default function SueldosPage() {
  const total = salaryCells("total")
  if (!total) throw new Error("Falta el sueldo nacional")

  const dataset = sueldosDatasetLd()
  const priority = new Map(FEATURED_CARGOS.map((slug, index) => [slug, index]))

  const sortedCargos = [...cargos].sort(
    (a, b) =>
      (priority.get(a.slug) ?? Infinity) - (priority.get(b.slug) ?? Infinity) ||
      a.name.localeCompare(b.name, "es-CL"),
  )

  const groups: SalaryGroup[] = Object.entries(majorGroups).map(([code, name]) => {
    const emp = employedFor(code, "nacional")
    const employedCount = emp && isPublishable(emp.employed.quality) ? emp.employed.value : null
    const cargoSamples = sortedCargos
      .filter((c) => c.dataGroup.code === code)
      .slice(0, 8)
      .map(({ slug, name: cargoName }) => ({ slug, name: cargoName }))

    return {
      code,
      name,
      shortName: shortNames[code] ?? name,
      employedCount,
      cargoSamples,
      byRegion: statsByRegion(code),
    }
  })

  const searchItems = sortedCargos.map(({ slug, name, synonyms, dataGroup }) => ({
    slug,
    name,
    synonyms,
    groupCode: dataGroup.code,
    regions: regionList.filter((region) => isRegionalPair(slug, region.slug)).map((region) => region.slug),
  }))

  const totals = statsByRegion("total")
  const month = pricesMonthLabel(total.estimate.pricesMonth)
  const seriesLabel = total.estimate.provenance.series.split(",")[0]
  const note = salarySourceNote(total.estimate, false)
  const careersList = searchCareers()

  const territoryRows: TerritoryRegionRow[] = regionList.map(({ slug, name, officialName }) => {
    const regTotal = totals[slug]
    const unemp = unemploymentFor(slug)
    return {
      slug,
      name,
      officialName,
      macrozone: macrozoneFor(slug),
      p25: regTotal?.p25 ?? null,
      p50: regTotal?.p50 ?? null,
      p75: regTotal?.p75 ?? null,
      unemploymentRate: unemp && isPublishable(unemp.quality) ? unemp.rate : null,
    }
  })

  return (
    <>
      {dataset && <JsonLd data={dataset} />}

      {/* ACTO 1: HERO EDITORIAL + BUSCADOR INSTANTÁNEO + TERMÓMETRO SALARIAL EN VIVO */}
      <SueldosHeroStudio
        monthLabel={month}
        seriesLabel={seriesLabel}
        cargos={searchItems}
        careers={careersList}
        groups={groups}
        regions={regions}
        totals={totals}
        featuredSlugs={[...FEATURED_CARGOS]}
      />

      <CvFrame>
        {/* ACTO 2: EXPLORADOR VISUAL DE CARGOS Y CARRERAS */}
        <section id="buscador" aria-labelledby="buscador-titulo" className="scroll-mt-24 p-4 py-10 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Directorio interactivo · {searchItems.length} cargos y {careersList.length} carreras
              </p>
              <h2 id="buscador-titulo" className={sectionTitle}>
                Explora por cargo, oficio o <em className="italic">carrera</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Filtra por región o grupo ocupacional para comparar la distribución central (P25 a P75) y abrir la ficha detallada de cada puesto.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <SalaryExplorer
              cargos={searchItems}
              careers={careersList}
              groups={groups}
              regions={regions}
              totals={totals}
              noData={<NoData />}
            />
          </Reveal>

          <div id="fuente-sueldos" className="mt-4 scroll-mt-24">
            <SourceNote note={note} />
          </div>

          <nav aria-label="Directorio completo de fichas salariales por cargo" className="mt-5 border-t border-black/[0.07] pt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Acceso directo a todas las fichas de sueldo por cargo:
            </p>
            <MobileCollapse limit={12} label={`Ver los ${sortedCargos.length} cargos`}>
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {sortedCargos.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/sueldos/${c.slug}`}
                      className="inline-flex min-h-7.5 items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-1 text-muted-foreground transition-colors hover:border-foreground/35 hover:bg-background hover:text-foreground max-md:min-h-11"
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </MobileCollapse>
          </nav>
        </section>

        {/* ACTO 3: OBSERVATORIO DE DISTRIBUCIÓN POR GRAN GRUPO CIUO */}
        <section id="comparador" aria-labelledby="comparador-titulo" className="scroll-mt-24 p-4 py-10 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                 Anatomía salarial · Percentiles 10 al 90
              </p>
              <h2 id="comparador-titulo" className={sectionTitle}>
                Radiografía por grupo <em className="italic">ocupacional</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Haz clic en cualquier grupo para desplegar sus tramos desde el piso (P10) hasta el tramo alto (P90), las personas ocupadas y los cargos asociados.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <MobileCollapse limit={5} label={`Ver los ${groups.length} grupos`}>
              <SalaryComparison groups={groups} regions={regions} totals={totals} noData={<NoData />} />
            </MobileCollapse>
          </Reveal>

          <nav aria-label="Páginas canónicas por gran grupo ocupacional" className="mt-6 border-t border-black/[0.07] pt-5">
            <p className="mb-2.5 text-xs font-medium text-muted-foreground">
              Páginas canónicas con distribución P10 a P90 y 16 regiones por gran grupo CIUO:
            </p>
            <ul className="no-scrollbar flex flex-wrap gap-2 text-xs max-md:relative max-md:-mx-4 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4">
              {GROUP_CODES.map((code) => (
                <li key={code} className="max-md:shrink-0">
                  <Link
                    href={`/sueldos/grupo/${code}`}
                    className="inline-flex min-h-8 items-center whitespace-nowrap rounded-lg max-md:min-h-11 border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 font-medium text-foreground transition-colors hover:border-foreground"
                  >
                    {code}. {shortNames[code] ?? majorGroups[code]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <SourceNote note={note} className="mt-4" />
        </section>

        {/* ACTO 4: ATLAS TERRITORIAL DE ARICA A MAGALLANES */}
        <section id="regiones" aria-labelledby="regiones-titulo" className="scroll-mt-24 p-4 py-10 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Geografía salarial · 16 regiones
              </p>
              <h2 id="regiones-titulo" className={sectionTitle}>
                Cómo cambia el ingreso de <em className="italic">norte a sur</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Compara cada región contra la mediana nacional de Chile junto con su tasa de desocupación vigente medida por el INE.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <MobileCollapse limit={6} label={`Ver las ${territoryRows.length} regiones`}>
              <ChileTerritoryAtlas
                regions={territoryRows}
                nationalMedian={totals.nacional?.p50 ?? null}
                noData={<NoData />}
              />
            </MobileCollapse>
          </Reveal>

          <SourceNote note={note} className="mt-4" />
        </section>

        {/* ACTO 5: CLAVES PARA INTERPRETAR Y NEGOCIAR CON DATOS REALES */}
        <section id="lectura" aria-labelledby="lectura-titulo" className="p-4 py-10 md:p-8 md:py-16 xl:py-20">
          <Reveal className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Criterio metodológico
            </p>
            <h2 id="lectura-titulo" className={sectionTitle}>
              Cómo leer estas cifras al <em className="italic">postular</em>.
            </h2>
          </Reveal>

          <div className="no-scrollbar mt-8 grid gap-5 lg:grid-cols-3 max-md:relative max-md:-mx-4 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4 max-md:gap-3 max-md:overflow-x-auto max-md:px-4 max-md:pb-1 [&>article]:max-md:w-[82%] [&>article]:max-md:shrink-0 [&>article]:max-md:snap-start">
            <article className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                <ScaleIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                Mediana antes que promedio
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                La mediana (P50) divide exactamente a las personas ocupadas en dos mitades iguales. El promedio suele ser más alto porque se estira hacia arriba con los sueldos gerenciales del tramo P90.
              </p>
            </article>

            <article className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                <TrendingUpIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                Pesos líquidos actualizados por IPC
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Todos los montos corresponden a ingreso líquido mensual de bolsillo (después de AFP y salud) expresado en pesos reales de {month}, ajustados con la serie oficial del IPC.
              </p>
            </article>

            <article className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                <ShieldCheckIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                Estándar estricto de calidad muestral
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Cuando un cruce regional tiene pocos encuestados, bajos grados de libertad o alto error estándar, MiApoyo oculta el número en lugar de publicar una estimación inestable.
              </p>
            </article>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <Link
              href="/metodologia"
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              Leer metodología completa
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/carreras"
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
            >
              Explorar carreras y cargos asociados
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/datos/desempleo"
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
            >
              Ver desempleo e informalidad regional
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href={edicionPath(latestEdicion.slug)}
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
            >
              Leer Índice MiApoyo mensual
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

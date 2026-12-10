import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { MobileCollapse } from "@/components/home/mobile-collapse"
import { Reveal, sectionTitle } from "@/components/site/editorial-frame"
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
import { formatCLPShort } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import { cn } from "@/lib/utils"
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

  const national = totals.nacional ?? null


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

      {/* Del hero en adelante: fondo gris cálido y tarjetas blancas sin borde, separadas por luminosidad. */}
      <div className="bg-[#f4f4f3]">
        <div className="mx-auto w-full max-w-[76rem] px-4 sm:px-6 lg:px-8">
          <nav aria-label="Secciones de la página" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pt-8 sm:mx-0 sm:flex-wrap sm:px-0 lg:pt-12">
            {CHAPTERS.map((chapter) => (
              <a key={chapter.href} href={chapter.href} className={cn(PILL_LIGHT, "shrink-0")}>
                {chapter.label}
              </a>
            ))}
          </nav>

          {/* Antes de los datos: las tres palabras que se usan en toda la página, con un ejemplo real de Chile. */}
          <section id="como-leer" aria-labelledby="como-leer-titulo" className="scroll-mt-24 pt-10 lg:pt-14">
            <h2 id="como-leer-titulo" className="px-1 text-[17px] font-medium tracking-[-0.01em] text-foreground">
              Tres palabras para leer todas las cifras
            </h2>
            <div className="no-scrollbar mt-4 grid gap-3 max-md:-mx-4 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4 max-md:overflow-x-auto max-md:px-4 max-md:pb-1 md:grid-cols-3 [&>article]:max-md:w-[84%] [&>article]:max-md:shrink-0 [&>article]:max-md:snap-start">
              <article className={cn(CARD, "flex flex-col p-5 sm:p-6")}>
                <MedianVsMean median={national?.p50 ?? null} mean={national?.media ?? null} />
                <h3 className="mt-5 text-lg font-medium tracking-tight text-foreground">Sueldo típico</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">
                  <span className="text-foreground">Lo que gana la persona del medio:</span> la mitad gana menos y la otra mitad, más. Lo
                  preferimos al promedio, que suben los sueldos muy altos.
                </p>
              </article>

              <article className={cn(CARD, "flex flex-col p-5 sm:p-6")}>
                <NormalRange low={national?.p25 ?? null} typical={national?.p50 ?? null} high={national?.p75 ?? null} />
                <h3 className="mt-5 text-lg font-medium tracking-tight text-foreground">Rango normal</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">
                  <span className="text-foreground">La mitad de las personas gana dentro de este rango.</span> Si una oferta cae
                  adentro, es un sueldo habitual para ese trabajo.
                </p>
              </article>

              <article className={cn(CARD, "flex flex-col p-5 sm:p-6")}>
                <NetPayReceipt month={month} />
                <h3 className="mt-5 text-lg font-medium tracking-tight text-foreground">Sueldo líquido</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">
                  <span className="text-foreground">Lo que llega al bolsillo cada mes,</span> después de AFP y salud, en pesos de{" "}
                  {month}.
                </p>
              </article>
            </div>
            <p className="mt-4 px-1 text-[13px] leading-relaxed text-muted-foreground">
              Si en una región hay muy pocas respuestas, verás un guion en vez de una cifra poco confiable.
            </p>
          </section>

          {/* ACTO 2: EXPLORADOR VISUAL DE CARGOS Y CARRERAS */}
          <section id="buscador" aria-labelledby="buscador-titulo" className="scroll-mt-24 pt-10 pb-14 lg:pt-14 lg:pb-24">
            <ChapterHeader
              id="buscador-titulo"
              eyebrow="Por cargo"
              tag={`${searchItems.length} fichas y ${careersList.length} carreras`}
              title={
                <>
                  Busca tu <em className="italic">cargo</em>.
                </>
              }
              lead="Cada fila muestra el sueldo típico y el rango normal."
              rest="Puedes filtrar por región o tipo de trabajo, y tocar una fila para ver la ficha completa."
            />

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

            <div id="fuente-sueldos" className="mt-4 scroll-mt-24 px-1">
              <SourceNote note={note} />
            </div>

            <nav aria-label="Directorio completo de fichas salariales por cargo" className={cn(CARD, "mt-6 p-5 sm:p-7")}>
              <h3 className="text-[15px] font-medium text-foreground">Todas las fichas de sueldo</h3>
              <p className="mt-1 text-[13px] text-muted-foreground">Entra directo a la ficha de un cargo.</p>
              <MobileCollapse limit={12} label={`Ver los ${sortedCargos.length} cargos`} className="mt-4">
                <ul className="flex flex-wrap gap-1.5">
                  {sortedCargos.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/sueldos/${c.slug}`} className={TAG_LINK}>
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </MobileCollapse>
            </nav>
          </section>

          {/* ACTO 3: OBSERVATORIO DE DISTRIBUCIÓN POR GRAN GRUPO CIUO */}
          <section id="comparador" aria-labelledby="comparador-titulo" className="scroll-mt-24 pb-14 lg:pb-24">
            <ChapterHeader
              id="comparador-titulo"
              eyebrow="Por tipo de trabajo"
              tag="10 grandes grupos"
              title={
                <>
                  Qué tipo de trabajo <em className="italic">paga más</em>.
                </>
              }
              lead="Toca un grupo para ver el detalle."
              rest="Verás desde lo que ganan los sueldos más bajos hasta los más altos, cuántas personas trabajan ahí y sus cargos."
            />

            <Reveal delay={0.06}>
              <MobileCollapse limit={5} label={`Ver los ${groups.length} grupos`}>
                <SalaryComparison groups={groups} regions={regions} totals={totals} noData={<NoData />} />
              </MobileCollapse>
            </Reveal>

            <nav aria-label="Páginas por gran grupo ocupacional" className="mt-6">
              <p className="mb-3 px-1 text-[13px] text-muted-foreground">Ficha de cada tipo de trabajo, con sus 16 regiones:</p>
              <ul className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                {GROUP_CODES.map((code) => (
                  <li key={code} className="shrink-0">
                    <Link href={`/sueldos/grupo/${code}`} className={cn(TAG_LINK, "bg-white hover:bg-[#ebebea]")}>
                      <span className="text-muted-foreground tabular-nums">{code}</span>
                      {shortNames[code] ?? majorGroups[code]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <SourceNote note={note} className="mt-5 px-1" />
          </section>

          {/* ACTO 4: ATLAS TERRITORIAL DE ARICA A MAGALLANES */}
          <section id="regiones" aria-labelledby="regiones-titulo" className="scroll-mt-24 pb-14 lg:pb-24">
            <ChapterHeader
              id="regiones-titulo"
              eyebrow="Por región"
              tag="De Arica a Magallanes"
              title={
                <>
                  Cómo cambia el sueldo de <em className="italic">norte a sur</em>.
                </>
              }
              lead="Cada región frente al sueldo típico de Chile."
              rest="También ves cuánta gente busca trabajo ahí (desocupación del INE)."
            />

            <Reveal delay={0.06}>
              <MobileCollapse limit={6} label={`Ver las ${territoryRows.length} regiones`}>
                <ChileTerritoryAtlas
                  regions={territoryRows}
                  nationalMedian={totals.nacional?.p50 ?? null}
                  noData={<NoData />}
                />
              </MobileCollapse>
            </Reveal>

            <SourceNote note={note} className="mt-4 px-1" />
          </section>

          {/* Cierre: qué hacer con lo que acabas de ver. */}
          <section aria-label="Siguiente paso" className="pb-16 lg:pb-28">
            {/* Cierre oscuro, como la tarjeta de producto del hero: una llamada clara y una secundaria. */}
            <div className="flex flex-col gap-6 rounded-[1.75rem] bg-[#181716] p-6 text-white sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
              <div className="max-w-xl">
                <p className="text-[13px] text-white/55">Ya conoces tu rango</p>
                <p className="mt-2 text-[clamp(1.5rem,3vw,2.25rem)] leading-tight font-medium tracking-[-0.02em]">
                  Úsalo para elegir ofertas que paguen sobre la mediana.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/empleos" className={PILL_ON_DARK}>
                  Ver ofertas de empleo
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
                <Link href="/metodologia" className={PILL_ON_DARK_GHOST}>
                  Metodología
                </Link>
              </div>
            </div>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 px-1 text-[13px]">
              {[
                { href: "/carreras", label: "Carreras y sus cargos" },
                { href: "/datos/desempleo", label: "Desempleo e informalidad por región" },
                { href: edicionPath(latestEdicion.slug), label: "Índice MiApoyo del mes" },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-10 items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}

const CHAPTERS = [
  { href: "#como-leer", label: "Cómo leer las cifras" },
  { href: "#buscador", label: "Por cargo" },
  { href: "#comparador", label: "Por tipo de trabajo" },
  { href: "#regiones", label: "Por región" },
]

const CARD = "rounded-[1.75rem] bg-white shadow-[0_1px_2px_rgb(16_24_40/0.04)]"
const PILL_LIGHT =
  "inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[13px] font-medium text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.05)] transition-colors hover:bg-[#ebebea] max-md:min-h-11"
const TAG_LINK =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#f4f4f3] px-3.5 text-[13px] text-foreground transition-colors hover:bg-[#e8e8e6] max-md:min-h-11"
const PILL_ON_DARK =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-5 text-sm font-medium text-[#181716] transition-colors hover:bg-white/90"
const PILL_ON_DARK_GHOST =
  "inline-flex min-h-11 items-center rounded-full bg-white/10 px-5 text-sm font-medium text-white transition-colors hover:bg-white/15"

/** Encabezado de capítulo: eyebrow con separador, título grande y párrafo en dos tonos a la derecha. */
function ChapterHeader({
  id,
  eyebrow,
  tag,
  title,
  lead,
  rest,
}: {
  id: string
  eyebrow: string
  tag: string
  title: ReactNode
  lead: string
  rest: string
}) {
  return (
    <Reveal className="mb-8 flex flex-col gap-4 lg:mb-10 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
      <div className="space-y-3">
        <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">{eyebrow}</span>
          <span aria-hidden="true" className="h-3.5 w-px bg-black/15" />
          {tag}
        </p>
        <h2 id={id} className={sectionTitle}>
          {title}
        </h2>
      </div>
      <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground lg:pb-1">
        <span className="text-foreground">{lead}</span> {rest}
      </p>
    </Reveal>
  )
}

/** Mini UI: mediana y promedio de todo Chile sobre una misma barra (datos reales). */
function MedianVsMean({ median, mean }: { median: number | null; mean: number | null }) {
  if (median == null || mean == null) return <MiniFrame>{null}</MiniFrame>
  const max = Math.max(median, mean) * 1.3
  const pos = (v: number) => `${(v / max) * 100}%`
  return (
    <MiniFrame label="Todo Chile · sueldo líquido mensual">
      <div className="relative mt-8 mb-7 h-2 rounded-full bg-black/[0.07]">
        <span className="absolute inset-y-0 left-0 rounded-full bg-black/[0.12]" style={{ width: pos(mean) }} />
        {[
          { v: median, text: "Típico", strong: true },
          { v: mean, text: "Promedio", strong: false },
        ].map(({ v, text, strong }) => (
          <span key={text} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: pos(v) }}>
            <span className={cn("block h-4 w-1 rounded-full", strong ? "bg-[#181716]" : "bg-black/35")} />
            <span
              className={cn(
                "absolute left-1/2 -translate-x-1/2 text-[11px] whitespace-nowrap tabular-nums",
                strong ? "bottom-6 font-medium text-foreground" : "top-6 text-muted-foreground",
              )}
            >
              {text} {formatCLPShort(v)}
            </span>
          </span>
        ))}
      </div>
    </MiniFrame>
  )
}

/** Mini UI: qué significa "líquido" en una liquidación de sueldo. */
function NetPayReceipt({ month }: { month: string }) {
  return (
    <MiniFrame label={`En pesos de ${month}`}>
      <dl className="space-y-1.5 text-[12px]">
        <div className="flex justify-between gap-3 text-muted-foreground">
          <dt>Sueldo bruto</dt>
          <dd>Base del contrato</dd>
        </div>
        <div className="flex justify-between gap-3 text-muted-foreground">
          <dt>AFP y salud</dt>
          <dd>Se descuentan</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-black/[0.07] pt-1.5 font-medium text-foreground">
          <dt>Líquido</dt>
          <dd>Lo que mostramos</dd>
        </div>
      </dl>
    </MiniFrame>
  )
}

/** Mini UI: el rango normal de todo Chile (dato real), con el sueldo típico marcado. */
function NormalRange({ low, typical, high }: { low: number | null; typical: number | null; high: number | null }) {
  if (low == null || typical == null || high == null) return <MiniFrame>{null}</MiniFrame>
  const span = high - low
  const min = low - span * 0.45
  const max = high + span * 0.45
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`
  return (
    <MiniFrame label="Todo Chile · sueldo líquido mensual">
      <div className="relative mt-8 mb-7 h-2 rounded-full bg-black/[0.07]">
        <span
          className="absolute inset-y-0 rounded-full bg-black/[0.18]"
          style={{ left: pos(low), width: `calc(${pos(high)} - ${pos(low)})` }}
        />
        <span className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-full bg-[#181716]" style={{ left: pos(typical) }} />
        <span className="absolute bottom-5 -translate-x-1/2 text-[11px] font-medium whitespace-nowrap text-foreground" style={{ left: pos(typical) }}>
          Típico
        </span>
        <span className="absolute top-5 -translate-x-1/2 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums" style={{ left: pos(low) }}>
          {formatCLPShort(low)}
        </span>
        <span className="absolute top-5 -translate-x-1/2 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums" style={{ left: pos(high) }}>
          {formatCLPShort(high)}
        </span>
      </div>
    </MiniFrame>
  )
}

function MiniFrame({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="min-h-[7.5rem] rounded-2xl bg-[#f6f6f5] p-4" aria-hidden="true">
      {label ? <p className="text-[11px] text-muted-foreground">{label}</p> : null}
      <div className={label ? "mt-3" : undefined}>{children}</div>
    </div>
  )
}

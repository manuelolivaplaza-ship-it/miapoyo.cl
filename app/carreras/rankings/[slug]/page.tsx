import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AwardIcon,
  BarChart3Icon,
  BriefcaseIcon,
  GraduationCapIcon,
  InfoIcon,
  ListOrderedIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CvFrame } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import {
  CAREER_RANKING_SLUGS,
  type CareerRankingItem,
} from "@/lib/data/carreras-sies"
import {
  careers,
  getCargo,
  getSource,
  indexingConfig,
  longDate,
  siesDataset,
  sourceNote,
} from "@/lib/data/official"
import type { Cargo } from "@/lib/data/schema"
import { formatCLP, formatNumber, formatRate } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import { cargoIndexable } from "@/lib/seo/publicacion"
import { siteConfig } from "@/lib/site"
import { getSnapshotGeneratedDate } from "@/lib/sitemaps/dates"
import { careerRankingLd } from "@/lib/structured-data/rankings"
import {
  formatInstitutionTypes,
  isRankingSlug,
  loadCachedRankings,
  RANKING_META,
  type RankingBarKind,
  rankingMetaDescription,
  rankingReviewDate,
} from "../_meta"

export function generateStaticParams() {
  return CAREER_RANKING_SLUGS.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: PageProps<"/carreras/rankings/[slug]">) {
  const { slug } = await params
  if (!isRankingSlug(slug)) return {}
  const { rankings, rankingIndexableBySlug } = await loadCachedRankings()
  const ranking = rankings.find((r) => r.slug === slug)
  if (!ranking) return {}

  const meta = RANKING_META[slug]
  const snapshotDate = getSnapshotGeneratedDate()
  const description = rankingMetaDescription(
    slug,
    ranking,
    indexingConfig.highEmployabilityMinPct,
    snapshotDate,
  )

  return buildMetadata({
    title: meta.seoTitle,
    description,
    path: `/carreras/rankings/${ranking.slug}`,
    noindex: !rankingIndexableBySlug[slug],
    ogKicker: "Rankings de carreras",
  })
}

function metricValue(kind: RankingBarKind, item: CareerRankingItem): number {
  switch (kind) {
    case "income":
      return item.income4yClp ?? 0
    case "employability":
      return item.employability1yPct ?? 0
    case "jobs":
      return item.activeJobsCount
  }
}

function formatMetric(kind: RankingBarKind, item: CareerRankingItem): string {
  switch (kind) {
    case "income":
      return item.income4yClp !== null ? formatCLP(item.income4yClp) : "Sin dato"
    case "employability":
      return item.employability1yPct !== null ? formatRate(item.employability1yPct) : "Sin dato"
    case "jobs":
      return `${formatNumber(item.activeJobsCount)} ${item.activeJobsCount === 1 ? "aviso" : "avisos"}`
  }
}

function topAssociatedCargos(items: CareerRankingItem[], limit = 6): { cargo: Cargo; careers: string[] }[] {
  const careerMap = new Map(careers.map((c) => [c.slug, c]))
  const collected = new Map<string, { cargo: Cargo; careers: string[] }>()

  for (const item of items.slice(0, 12)) {
    const career = careerMap.get(item.slug)
    if (!career) continue
    for (const cSlug of career.cargoSlugs) {
      const cargo = getCargo(cSlug)
      if (!cargo) continue
      const existing = collected.get(cargo.slug)
      if (existing) {
        if (!existing.careers.includes(item.name)) existing.careers.push(item.name)
      } else if (collected.size < limit) {
        collected.set(cargo.slug, { cargo, careers: [item.name] })
      }
    }
  }
  return [...collected.values()]
}

const th = "px-4 py-3 font-medium"

export default async function CareerRankingPage({ params }: PageProps<"/carreras/rankings/[slug]">) {
  const { slug } = await params
  if (!isRankingSlug(slug)) notFound()

  const { rankings: allRankings, indexableCareerSlugs } = await loadCachedRankings()
  const ranking = allRankings.find((r) => r.slug === slug)
  if (!ranking) notFound()
  const indexableCareerSet = new Set(indexableCareerSlugs)

  const meta = RANKING_META[slug]
  const snapshotDate = getSnapshotGeneratedDate()
  const reviewDate = rankingReviewDate(slug)
  const siesSource = getSource("mifuturo-sies")
  const description = rankingMetaDescription(
    slug,
    ranking,
    indexingConfig.highEmployabilityMinPct,
    snapshotDate,
  )

  const siesNote = sourceNote(
    {
      sourceId: "mifuturo-sies",
      series: `Buscadores SIES ${siesDataset.edition} (aranceles ${siesDataset.tuitionEdition}), pesos de ${siesDataset.pricesMonthLabel}`,
      referencePeriod: `edición SIES ${siesDataset.edition} (${siesDataset.pricesMonthLabel})`,
      downloadedAt: siesDataset.downloadedAt,
      methodAnchor: "carreras",
      nivel: "grupo-ciuo1",
    },
    meta.isMiApoyoSnapshotOnly
      ? "Cifras SIES mostradas como contexto de ingreso al 4.º año y empleabilidad al 1.er año"
      : `${ranking.metricLabel}, promedio ponderado por titulados 2025 o matrícula 2026`,
  )

  const topItem = ranking.items[0] ?? null
  const topHighlightItems = ranking.items.slice(0, 10)
  const maxBarValue =
    meta.barKind === "employability"
      ? 100
      : Math.max(1, ...topHighlightItems.map((item) => metricValue(meta.barKind, item)))

  const otherRankings = allRankings.filter((r) => r.slug !== slug)
  const associatedCargos = topAssociatedCargos(ranking.items, 6)

  const ldData = careerRankingLd({
    ranking,
    description,
    temporalCoverage: meta.isMiApoyoSnapshotOnly ? snapshotDate : siesDataset.edition,
    dateModified: reviewDate,
    basedOn: meta.isMiApoyoSnapshotOnly ? [`${siteConfig.url}/empleos`, siesSource.url] : [siesSource.url],
    creator: meta.isMiApoyoSnapshotOnly
      ? { "@id": `${siteConfig.url}/#organization` }
      : { "@type": "Organization", name: siesSource.publisher, url: siesSource.url },
    isCareerUrlIndexable: (careerSlug) => indexableCareerSet.has(careerSlug),
  })

  return (
    <>
      <JsonLd data={ldData} />

      {/* Cabecera editorial */}
      <section
        aria-labelledby="ranking-titulo"
        data-hero-wash
        className="border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-10 pb-12 sm:pt-14 sm:pb-14 lg:pt-16 lg:pb-16"
      >
        <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
          <nav aria-label="Ruta de navegación">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/carreras" className="hover:text-foreground hover:underline underline-offset-4">
                  Carreras
                </Link>
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true">/</span>
                <Link href="/carreras/rankings" className="hover:text-foreground hover:underline underline-offset-4">
                  Rankings
                </Link>
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true">/</span>
                <span>{meta.shortLabel}</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-end gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-12">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <GraduationCapIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>{meta.badge}</span>
              </div>

              <h1
                id="ranking-titulo"
                className="display mt-4 text-[clamp(2.25rem,5.4vw,3.9rem)] leading-[0.98] tracking-[-0.025em] text-foreground"
              >
                {meta.h1}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {meta.lead}
              </p>

              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {meta.isMiApoyoSnapshotOnly ? (
                  <>
                    Fuente: MiApoyo (catálogo de ofertas activas en Chile) y contexto mifuturo.cl, SIES. Corte del snapshot:{" "}
                    {longDate(snapshotDate)}. Edición SIES {siesDataset.edition} (aranceles {siesDataset.tuitionEdition}). Revisado el{" "}
                    <time dateTime={reviewDate}>{longDate(reviewDate)}</time>.
                  </>
                ) : (
                  <>
                    Fuente: mifuturo.cl, SIES. Edición SIES {siesDataset.edition} (aranceles {siesDataset.tuitionEdition}). Periodo:{" "}
                    {siesDataset.pricesMonthLabel}. Revisado el{" "}
                    <time dateTime={reviewDate}>{longDate(reviewDate)}</time>.
                  </>
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white shadow-[0_24px_55px_-28px_rgb(0_0_0/0.55)] sm:p-6">
              <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                {ranking.metricLabel}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-neutral-400">Carreras evaluadas</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{ranking.careersCount}</dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400">
                    Mínimo editorial: {ranking.minCareersRequired}
                  </dd>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <dt className="text-xs text-neutral-400">Primer lugar</dt>
                  <dd className="mt-1 text-xl font-semibold text-white tabular-nums sm:text-2xl">
                    {topItem ? formatMetric(meta.barKind, topItem) : "Sin dato"}
                  </dd>
                  <dd className="mt-0.5 truncate text-[0.6875rem] text-neutral-300">
                    {topItem ? topItem.name : "Sin carreras en corte"}
                  </dd>
                </div>
              </dl>
              <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-white/12 pt-3 text-xs">
                <div>
                  <dt className="text-neutral-400">
                    {meta.isMiApoyoSnapshotOnly ? "Corte del snapshot" : "Edición y periodo"}
                  </dt>
                  <dd className="mt-0.5 font-medium text-neutral-100">
                    {meta.isMiApoyoSnapshotOnly
                      ? longDate(snapshotDate)
                      : `SIES ${siesDataset.edition} (${siesDataset.pricesMonthLabel})`}
                  </dd>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <dt className="text-neutral-400">Fecha de revisión</dt>
                  <dd className="mt-0.5 font-medium text-neutral-100">{longDate(reviewDate)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        {/* Top 10 visual en barras comparativas */}
        <section aria-labelledby="top-comparativo" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <BarChart3Icon className="size-3.5" aria-hidden="true" />
            <span>Primeros 10 lugares</span>
          </div>
          <h2 id="top-comparativo" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Comparativa rápida según {ranking.metricLabel.toLowerCase()}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Cada barra compara las carreras mejor ubicadas del listado. Las fichas disponibles enlazan al detalle completo con instituciones, aranceles y cargos.
          </p>

          <ol className="mt-6 grid gap-3 sm:grid-cols-2">
            {topHighlightItems.map((item) => {
              const val = metricValue(meta.barKind, item)
              const widthPct = Math.max(4, Math.min(100, (val / maxBarValue) * 100))
              const canLink = item.careerIndexable && indexableCareerSet.has(item.slug)
              return (
                <li
                  key={item.slug}
                  className="rounded-2xl border border-black/[0.09] bg-background p-4 sm:p-5"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground tabular-nums">
                        #{item.rank} · {item.siesArea ?? "Área SIES"} · {formatInstitutionTypes(item.institutionTypes)}
                      </p>
                      <p className="mt-1 truncate text-base font-semibold tracking-tight text-foreground">
                        {canLink ? (
                          <Link
                            href={`/carreras/${item.slug}`}
                            className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            {item.name}
                          </Link>
                        ) : (
                          <span>{item.name}</span>
                        )}
                      </p>
                    </div>
                    <p className="shrink-0 text-base font-semibold text-foreground tabular-nums">
                      {formatMetric(meta.barKind, item)}
                    </p>
                  </div>
                  <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-foreground/80" style={{ width: `${widthPct}%` }} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                    <span>
                      Empleabilidad 1.er año:{" "}
                      {item.employability1yPct !== null ? formatRate(item.employability1yPct) : "Sin dato"}
                    </span>
                    <span>
                      {meta.barKind === "jobs"
                        ? `Ingreso 4.º año: ${item.income4yClp !== null ? formatCLP(item.income4yClp) : "Sin dato"}`
                        : `${formatNumber(item.activeJobsCount)} avisos activos`}
                    </span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* Tabla completa tabular-nums */}
        <section aria-labelledby="tabla-completa" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <ListOrderedIcon className="size-3.5" aria-hidden="true" />
            <span>Listado completo ({ranking.careersCount} carreras)</span>
          </div>
          <h2 id="tabla-completa" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Tabla completa: {meta.h1}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Cifras SIES edición {siesDataset.edition} (pesos brutos mensuales de {siesDataset.pricesMonthLabel}) y avisos activos en el catálogo de MiApoyo al {longDate(snapshotDate)}.
          </p>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-black/[0.09]">
            <table className="w-full min-w-[680px] text-sm">
              <caption className="sr-only">
                {meta.h1}, {ranking.careersCount} carreras ordenadas por {ranking.metricLabel}
              </caption>
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th scope="col" className={`${th} w-14`}>
                    Pos.
                  </th>
                  <th scope="col" className={th}>
                    Carrera
                  </th>
                  <th scope="col" className={th}>
                    Área SIES
                  </th>
                  <th scope="col" className={th}>
                    Institución
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Empleabilidad 1.er año
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Ingreso bruto 4.º año
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Avisos activos
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {ranking.items.map((item) => {
                  const canLink = item.careerIndexable && indexableCareerSet.has(item.slug)
                  return (
                    <tr key={item.slug} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium text-muted-foreground">{item.rank}</td>
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        {canLink ? (
                          <Link
                            href={`/carreras/${item.slug}`}
                            className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            {item.name}
                          </Link>
                        ) : (
                          <span>
                            <span className="font-medium text-foreground">{item.name}</span>{" "}
                            <span className="text-xs text-muted-foreground">(en preparación)</span>
                          </span>
                        )}
                      </th>
                      <td className="px-4 py-3 text-muted-foreground">{item.siesArea ?? <NoData label="Sin área" />}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatInstitutionTypes(item.institutionTypes)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {item.employability1yPct !== null ? (
                          formatRate(item.employability1yPct)
                        ) : (
                          <NoData label="Sin dato" />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {item.income4yClp !== null ? formatCLP(item.income4yClp) : <NoData label="Sin dato" />}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {formatNumber(item.activeJobsCount)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Metodología explícita, fuentes y transparencia */}
        <section aria-labelledby="metodologia-ranking" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <InfoIcon className="size-3.5" aria-hidden="true" />
            <span>Metodología y criterio</span>
          </div>
          <h2 id="metodologia-ranking" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cómo se ordena este ranking y qué cubre
          </h2>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-6">
              <h3 className="text-base font-semibold tracking-tight text-foreground">Criterio exacto de ordenamiento</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{meta.criterion}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{meta.definitionNote}</p>
            </div>

            <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-6">
              <h3 className="text-base font-semibold tracking-tight text-foreground">Ficha técnica de las cifras</h3>
              <dl className="mt-3 divide-y divide-black/[0.07] text-sm">
                <div className="flex flex-wrap justify-between gap-2 py-2 first:pt-0">
                  <dt className="text-muted-foreground">Fuente principal</dt>
                  <dd className="font-medium text-foreground">
                    {meta.isMiApoyoSnapshotOnly ? "MiApoyo (ofertas activas en Chile)" : "mifuturo.cl, SIES (Mineduc)"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-muted-foreground">Edición oficial</dt>
                  <dd className="font-medium text-foreground">
                    SIES {siesDataset.edition}; aranceles {siesDataset.tuitionEdition}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-muted-foreground">
                    {meta.isMiApoyoSnapshotOnly ? "Fecha de corte del snapshot" : "Periodo de precios"}
                  </dt>
                  <dd className="font-medium text-foreground">
                    {meta.isMiApoyoSnapshotOnly ? longDate(snapshotDate) : siesDataset.pricesMonthLabel}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2 last:pb-0">
                  <dt className="text-muted-foreground">Fecha de revisión</dt>
                  <dd className="font-medium text-foreground">{longDate(reviewDate)}</dd>
                </div>
              </dl>
            </div>
          </div>

          {meta.isMiApoyoSnapshotOnly && (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Fuente de avisos: MiApoyo, snapshot de ofertas activas en Chile con fecha de corte{" "}
              {longDate(snapshotDate)} ({snapshotDate}). Se excluyen avisos cerrados y vacantes internacionales remotas.{" "}
              <Link href="/fuentes" className="underline underline-offset-2 hover:text-foreground">
                Ver fuentes integradas
              </Link>{" "}
              y{" "}
              <Link href="/empleos" className="underline underline-offset-2 hover:text-foreground">
                explorar avisos activos
              </Link>
              .
            </p>
          )}
          <SourceNote note={siesNote} className="mt-3" />
        </section>

        {/* Cargos asociados al top del ranking */}
        {associatedCargos.length > 0 && (
          <section aria-labelledby="cargos-asociados" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <BriefcaseIcon className="size-3.5" aria-hidden="true" />
              <span>Salidas laborales frecuentes</span>
            </div>
            <h2 id="cargos-asociados" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Cargos asociados a las carreras líderes
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Correspondencia propia de MiApoyo entre carreras y cargos. Las referencias salariales oficiales del INE se publican por gran grupo ocupacional CIUO.
            </p>

            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {associatedCargos.map(({ cargo, careers: linkedCareers }) => {
                const isCargoIdx = cargoIndexable(cargo.slug)
                const href = isCargoIdx ? `/sueldos/${cargo.slug}` : `/sueldos/grupo/${cargo.dataGroup.code}`
                const linkLabel = isCargoIdx
                  ? `Ver sueldo de ${cargo.name}`
                  : `Ver grupo CIUO ${cargo.dataGroup.code}`
                return (
                  <li key={cargo.slug}>
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/45 hover:bg-[#FAFAFA]">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Grupo {cargo.dataGroup.name} (CIUO {cargo.dataGroup.code})
                        </p>
                        <p className="mt-1.5 text-base font-semibold tracking-tight text-foreground">
                          {cargo.name}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Asociado a: {linkedCareers.slice(0, 2).join(", ")}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3 text-sm">
                        <Link
                          href={href}
                          className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                        >
                          {linkLabel}
                        </Link>
                        <ArrowUpRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {/* Otros rankings y navegación cruzada */}
        <section aria-labelledby="otros-rankings" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <AwardIcon className="size-3.5" aria-hidden="true" />
            <span>Explorar más rankings</span>
          </div>
          <h2 id="otros-rankings" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Otros rankings de carreras en Chile
          </h2>

          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {otherRankings.map((other) => {
              const otherMeta = RANKING_META[other.slug]
              return (
                <li key={other.slug}>
                  <Link
                    href={`/carreras/rankings/${other.slug}`}
                    className="flex h-full flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/45 hover:bg-[#FAFAFA]"
                  >
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {other.careersCount} carreras · {other.metricLabel}
                      </p>
                      <p className="mt-1.5 text-base font-semibold tracking-tight text-foreground">
                        {otherMeta.h1}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{otherMeta.lead}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline decoration-border underline-offset-4">
                      Ver ranking
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="mt-6 flex flex-wrap gap-2.5 text-sm">
            <Link
              href="/carreras"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-foreground px-4 font-medium text-background transition-colors hover:bg-foreground/85"
            >
              <span>Explorar todas las carreras</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/sueldos"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
            >
              <span>Sueldos por cargo y región (INE)</span>
            </Link>
            <Link
              href="/empleos"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
            >
              <span>Ofertas de empleo activas</span>
            </Link>
            <Link
              href="/datos/desempleo"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
            >
              <span>Desempleo por región</span>
            </Link>
            <Link
              href="/guias/que-estudiar"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
            >
              <span>Guía qué estudiar</span>
            </Link>
            <Link
              href="/metodologia#carreras"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
            >
              <span>Metodología carreras</span>
            </Link>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

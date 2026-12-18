import { ArrowRightIcon, AwardIcon, GraduationCapIcon } from "lucide-react"
import Link from "next/link"
import { CvFrame } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import {
  indexingConfig,
  lastUpdated,
  longDate,
  siesDataset,
  sourceNote,
} from "@/lib/data/official"
import { formatCLP, formatNumber, formatRate } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import { getSnapshotGeneratedDate } from "@/lib/sitemaps/dates"
import { rankingsIndexLd } from "@/lib/structured-data/rankings"
import { loadCachedRankings, RANKING_META } from "./_meta"

export const metadata = buildMetadata({
  title: "Rankings de carreras en Chile (SIES y MiApoyo)",
  description:
    "Cinco rankings de carreras en Chile: mejores sueldos SIES 2026-2027, mayor empleabilidad, técnicas IP/CFT y avisos activos en MiApoyo.",
  path: "/carreras/rankings",
  noindex: true,
  ogKicker: "Rankings de carreras",
})

export default async function CarrerasRankingsIndexPage() {
  const { rankings, rankingIndexableBySlug, indexableCareerSlugs } = await loadCachedRankings()
  const indexableCareerSet = new Set(indexableCareerSlugs)
  const snapshotDate = getSnapshotGeneratedDate()
  const reviewDate = lastUpdated(["/carreras/rankings", "/carreras"]) ?? siesDataset.downloadedAt

  const siesNote = sourceNote(
    {
      sourceId: "mifuturo-sies",
      series: `Buscadores SIES ${siesDataset.edition} (aranceles ${siesDataset.tuitionEdition}), pesos de ${siesDataset.pricesMonthLabel}`,
      referencePeriod: `edición SIES ${siesDataset.edition} (${siesDataset.pricesMonthLabel})`,
      downloadedAt: siesDataset.downloadedAt,
      methodAnchor: "carreras",
      nivel: "grupo-ciuo1",
    },
    "Rankings calculados sobre el catálogo oficial de carreras de MiApoyo",
  )

  return (
    <>
      <JsonLd data={rankingsIndexLd(rankings, (slug) => rankingIndexableBySlug[slug])} />

      <section
        aria-labelledby="rankings-index-titulo"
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
                <span>Rankings</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-end gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-12">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <GraduationCapIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>SIES {siesDataset.edition} y catálogo MiApoyo</span>
              </div>

              <h1
                id="rankings-index-titulo"
                className="display mt-4 text-[clamp(2.25rem,5.4vw,3.9rem)] leading-[0.98] tracking-[-0.025em] text-foreground"
              >
                Rankings de carreras en Chile
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Compara carreras por ingreso bruto al 4.º año, empleabilidad al 1.er año, formación técnica en IP y CFT, y demanda en avisos activos en Chile.
              </p>

              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Fuente: mifuturo.cl, SIES (edición {siesDataset.edition}; aranceles {siesDataset.tuitionEdition}; precios de{" "}
                {siesDataset.pricesMonthLabel}) y snapshot de avisos MiApoyo al {longDate(snapshotDate)}. Revisado el{" "}
                <time dateTime={reviewDate}>{longDate(reviewDate)}</time>.
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white shadow-[0_24px_55px_-28px_rgb(0_0_0/0.55)] sm:p-6">
              <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                Cobertura editorial
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-neutral-400">Rankings activos</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{rankings.length}</dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400">
                    Mínimo {indexingConfig.minCareersForRanking} carreras por ranking
                  </dd>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <dt className="text-xs text-neutral-400">Última revisión</dt>
                  <dd className="mt-1 text-base font-semibold text-neutral-100">{longDate(reviewDate)}</dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400">
                    Corte avisos: {longDate(snapshotDate)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        <section aria-labelledby="lista-rankings" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <AwardIcon className="size-3.5" aria-hidden="true" />
            <span>Cinco comparativas verificables</span>
          </div>
          <h2 id="lista-rankings" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Elige un criterio de ranking
          </h2>

          <ul className="mt-6 grid gap-5 lg:grid-cols-2">
            {rankings.map((ranking) => {
              const meta = RANKING_META[ranking.slug]
              const leader = ranking.items[0] ?? null
              const canLinkLeader = Boolean(leader && leader.careerIndexable && indexableCareerSet.has(leader.slug))

              return (
                <li
                  key={ranking.slug}
                  className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-semibold uppercase tracking-wider">{meta.shortLabel}</span>
                      <span className="tabular-nums">{ranking.careersCount} carreras</span>
                    </div>

                    <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
                      <Link
                        href={`/carreras/rankings/${ranking.slug}`}
                        className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        {meta.h1}
                      </Link>
                    </h3>

                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{meta.lead}</p>

                    {leader && (
                      <div className="mt-4 rounded-xl border border-black/[0.07] bg-[#FAFAFA] px-4 py-3 text-sm">
                        <p className="text-xs text-muted-foreground">Primer lugar ({ranking.metricLabel})</p>
                        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-foreground">
                            {canLinkLeader ? (
                              <Link
                                href={`/carreras/${leader.slug}`}
                                className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                              >
                                {leader.name}
                              </Link>
                            ) : (
                              leader.name
                            )}
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {meta.barKind === "income" && leader.income4yClp !== null
                              ? formatCLP(leader.income4yClp)
                              : meta.barKind === "employability" && leader.employability1yPct !== null
                                ? formatRate(leader.employability1yPct)
                                : `${formatNumber(leader.activeJobsCount)} avisos`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-black/[0.06] pt-4">
                    <Link
                      href={`/carreras/rankings/${ranking.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      <span>Ver ranking completo</span>
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>

          <SourceNote note={siesNote} className="mt-6" />

          <div className="mt-6 flex flex-wrap gap-2.5 text-sm">
            <Link
              href="/carreras"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-foreground px-4 font-medium text-background transition-colors hover:bg-foreground/85"
            >
              <span>Volver al hub de carreras</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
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

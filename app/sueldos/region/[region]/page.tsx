import { ArrowRightIcon, ArrowUpRightIcon, MapPinIcon } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { CvFrame } from "@/components/site/editorial-frame"
import { DataLevelBadge } from "@/components/salaries/data-level-badge"
import { FaqList } from "@/components/salaries/faq-list"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { LoadingRows } from "@/components/site/states"
import {
  cargos,
  getRegion,
  groupName,
  isPublishable,
  lastUpdated,
  longDate,
  pricesMonthLabel,
  regions,
  rollingQuarterLabel,
} from "@/lib/data/official"
import {
  formatSignedNumber,
  formatSignedPct,
  informalityFor,
  informalitySourceNote,
  lowerFirst,
  regionList,
  salaryCells,
  salarySourceNote,
  unemploymentFor,
  unemploymentSourceNote,
} from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatRate } from "@/lib/format"
import { DATA_LICENSE_URL } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import {
  cargoDataLevel,
  cargoRegionalIndexable,
  dataYear,
  fitTitle,
  GROUP_CODES,
  isRegionalPair,
  regionHubCargos,
  regionHubIndexable,
} from "@/lib/seo/publicacion"
import { siteConfig } from "@/lib/site"
import { sueldoBreadcrumbLd, sueldoFaqLd } from "@/lib/structured-data/sueldos"
import type { FaqItem } from "@/types"

export function generateStaticParams() {
  return regions.map((r) => ({ region: r.slug }))
}

export async function generateMetadata({ params }: PageProps<"/sueldos/region/[region]">) {
  const { region: slug } = await params
  const region = getRegion(slug)
  if (!region) return {}
  const total = salaryCells("total", slug)
  const year = total ? dataYear(total.estimate) : "2025"
  const count = regionHubCargos(slug).length
  const title = fitTitle([
    `Sueldos en ${region.name} por grupo ocupacional (${year})`,
    `Sueldos en ${region.name} por grupo ocupacional`,
    `Sueldos en ${region.name} por grupo (${year})`,
    `Sueldos en ${region.name} por grupo`,
  ])
  const candidateDesc =
    total?.p50 != null
      ? `Sueldo líquido mensual en ${region.name}: mediana general ${formatCLPShort(total.p50)} (INE, ${year}). ${count} cargos con ficha, desempleo e informalidad.`
      : `Sueldo líquido mensual por grupo ocupacional en ${region.name}, con datos del INE. Cargos con ficha, desempleo e informalidad.`
  const description =
    candidateDesc.length <= 155
      ? candidateDesc
      : `Sueldo líquido mensual por grupo ocupacional en ${region.name} (INE, ${year}). Mediana, rangos, desempleo e informalidad.`
  return buildMetadata({
    title,
    description,
    path: `/sueldos/region/${slug}`,
    noindex: !regionHubIndexable(slug),
    ogKicker: "Sueldos por región",
  })
}

export default function SueldosRegionPage({ params }: PageProps<"/sueldos/region/[region]">) {
  return (
    <Suspense
      fallback={
        <div className="container-page py-16">
          <LoadingRows rows={3} label="Cargando sueldos por región" />
        </div>
      }
    >
      <SueldosRegionContent params={params} />
    </Suspense>
  )
}

async function SueldosRegionContent({ params }: Pick<PageProps<"/sueldos/region/[region]">, "params">) {
  const { region: slug } = await params
  const region = getRegion(slug)
  if (!region) notFound()

  const total = salaryCells("total", slug)
  const nationalTotal = salaryCells("total")
  const updated = lastUpdated(["/sueldos"])
  const rows = GROUP_CODES.map((code) => ({
    code,
    name: groupName(code),
    cells: salaryCells(code, slug),
    national: salaryCells(code)?.p50 ?? null,
  })).sort((a, b) => (b.cells?.p50 ?? -1) - (a.cells?.p50 ?? -1))
  const withFicha = regionHubCargos(slug)
  const unemployment = unemploymentFor(slug)
  const informal = informalityFor(slug)
  const i = regionList.findIndex((r) => r.slug === slug)
  const neighbours = [regionList[i - 1], regionList[i + 1]].filter(Boolean)
  const estimate = total?.estimate ?? nationalTotal?.estimate
  const month = estimate ? pricesMonthLabel(estimate.pricesMonth) : null

  const topGroup = rows.find((r) => r.cells?.p50 != null)
  const faq: FaqItem[] = []
  if (total?.p50 != null) {
    faq.push({
      question: `¿Cuál es el sueldo mediano en ${region.name}?`,
      answer: `La mediana del sueldo líquido mensual de las personas ocupadas en ${region.name} es ${formatCLP(total.p50)}${month ? ` en pesos de ${month}` : ""}, según la Encuesta Suplementaria de Ingresos del INE.`,
    })
  }
  if (topGroup?.cells?.p50 != null) {
    faq.push({
      question: `¿Qué grupo ocupacional gana más en ${region.name}?`,
      answer: `Entre los grupos con muestra suficiente en ${region.name}, la mediana líquida más alta corresponde a ${lowerFirst(topGroup.name)}, con ${formatCLP(topGroup.cells.p50)} al mes.`,
    })
  }
  if (unemployment && isPublishable(unemployment.quality)) {
    const infPart =
      informal && isPublishable(informal.quality)
        ? ` y la tasa de ocupación informal alcanza ${formatRate(informal.rate)}`
        : ""
    faq.push({
      question: `¿Cuál es la tasa de desempleo en ${region.name}?`,
      answer: `En el trimestre móvil ${rollingQuarterLabel(unemployment.period)}, la tasa de desocupación en ${region.name} es ${formatRate(unemployment.rate)}${infPart}, según la Encuesta Nacional de Empleo del INE.`,
    })
  }

  const regionalDatasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Sueldos líquidos y empleo por grupo ocupacional en ${region.officialName}`,
    description: `Mediana y percentiles P25 a P75 de ingreso líquido mensual por grupo ocupacional CIUO, junto con tasa de desempleo e informalidad en ${region.name} (INE).`,
    url: `${siteConfig.url}/sueldos/region/${slug}`,
    inLanguage: "es-CL",
    license: DATA_LICENSE_URL,
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "AdministrativeArea", name: region.officialName },
    creator: { "@id": `${siteConfig.url}/#organization` },
    publisher: { "@id": `${siteConfig.url}/#organization` },
    ...(updated ? { dateModified: updated } : {}),
  }

  return (
    <>
      <JsonLd
        data={[
          sueldoBreadcrumbLd([
            { name: "Sueldos", path: "/sueldos" },
            { name: region.name, path: `/sueldos/region/${slug}` },
          ]),
          ...(regionHubIndexable(region.slug) ? [regionalDatasetLd] : []),
          ...(faq.length > 0 ? [sueldoFaqLd(faq)] : []),
        ]}
      />

      {/* Cabecera editorial + Resumen oscuro con las 3 métricas clave de la región */}
      <section
        aria-labelledby="region-titulo"
        data-hero-wash className="border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-10 pb-12 sm:pt-14 sm:pb-14 lg:pt-16 lg:pb-16"
      >
        <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
          <nav aria-label="Ruta de navegación">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/sueldos" className="hover:text-foreground hover:underline underline-offset-4">
                  Sueldos
                </Link>
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true">/</span>
                <span>{region.name}</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <MapPinIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>{region.officialName} · Datos INE</span>
              </div>

              <h1
                id="region-titulo"
                className="display mt-4 text-[clamp(2.35rem,6.4vw,4.35rem)] leading-[0.96] tracking-[-0.025em] text-foreground"
              >
                Sueldos en {region.name} por grupo ocupacional
              </h1>

              {month && (
                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Sueldo líquido mensual por grupo ocupacional, en pesos de {month}, y cómo se compara con el país.
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
                <a
                  href="#cargos"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-foreground px-5 font-medium text-background transition-colors hover:bg-foreground/85"
                >
                  <span>Explorar {withFicha.length} cargos</span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </a>
                <Link
                  href="/datos/desempleo"
                  className="inline-flex min-h-10 items-center rounded-full border border-black/[0.12] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
                >
                  Comparar regiones
                </Link>
              </div>
            </div>

            {/* Consola oscura con las 3 métricas clave de la región */}
            <div className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.6)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-5 py-4 sm:px-6">
                <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                  Panorama laboral de {region.name}
                </p>
                {month && (
                  <span className="text-xs text-neutral-400">Pesos líquidos de {month}</span>
                )}
              </div>

              <dl className="grid divide-y divide-white/12 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <dt className="text-xs text-neutral-400">Mediana líquida regional</dt>
                  <dd className="mt-2 text-2xl font-semibold tracking-tight text-white tabular-nums">
                    {total?.p50 != null ? formatCLP(total.p50) : <NoData />}
                  </dd>
                  <dd className="mt-1 text-[0.6875rem] text-neutral-400">
                    Total personas ocupadas (ESI)
                  </dd>
                </div>

                <div className="p-5">
                  <dt className="text-xs text-neutral-400">Tasa de desocupación</dt>
                  <dd className="mt-2 text-2xl font-semibold tracking-tight text-white tabular-nums">
                    {unemployment && isPublishable(unemployment.quality) ? formatRate(unemployment.rate) : <NoData />}
                  </dd>
                  {unemployment && (
                    <dd className="mt-1 text-[0.6875rem] text-neutral-400">
                      Trimestre {rollingQuarterLabel(unemployment.period)}
                    </dd>
                  )}
                </div>

                <div className="p-5">
                  <dt className="text-xs text-neutral-400">Ocupación informal</dt>
                  <dd className="mt-2 text-2xl font-semibold tracking-tight text-white tabular-nums">
                    {informal && isPublishable(informal.quality) ? formatRate(informal.rate) : <NoData />}
                  </dd>
                  {informal && (
                    <dd className="mt-1 text-[0.6875rem] text-neutral-400">
                      Trimestre {rollingQuarterLabel(informal.period)}
                    </dd>
                  )}
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        <section aria-labelledby="grupos" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="grupos" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cuánto se gana en {region.name}, por grupo ocupacional
          </h2>
          {total?.p50 != null && (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              La mediana de todas las personas ocupadas con ingreso en {region.name} es{" "}
              <strong className="font-semibold text-foreground tabular-nums">{formatCLP(total.p50)}</strong> líquidos al
              mes.
            </p>
          )}
          <div className="mt-5 overflow-x-auto rounded-2xl border border-black/[0.09]">
            <table className="w-full min-w-[680px] text-sm">
              <caption className="sr-only">Sueldo líquido mensual por grupo ocupacional en {region.name}</caption>
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Grupo ocupacional
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Mediana
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Rango típico (p25 a p75)
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Frente al país
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {rows.map(({ code, name, cells, national }) => {
                  const diff = cells?.p50 != null && national !== null ? cells.p50 - national : null
                  return (
                    <tr key={code} className="border-b last:border-0 hover:bg-muted/20">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/sueldos/grupo/${code}`}
                            className="font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            Sueldo del grupo {name} (INE ESI) en {region.name}
                          </Link>
                          <DataLevelBadge level="grupo-ciuo1" />
                        </div>
                      </th>
                      <td className="px-4 py-3 text-right font-medium">
                        {cells?.p50 != null ? formatCLP(cells.p50) : <NoData />}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {cells?.hasRange ? `${formatCLP(cells.p25!)} a ${formatCLP(cells.p75!)}` : <NoData />}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {diff !== null && national !== null ? (
                          `${formatSignedNumber(Math.round(diff))} pesos (${formatSignedPct((diff / national) * 100)})`
                        ) : (
                          <NoData label="Sin dato" />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Ordenado de mayor a menor mediana en {region.name}. El INE publica el sueldo por grupo ocupacional, no por
            cargo.
          </p>
          {estimate && <SourceNote note={salarySourceNote(estimate)} className="mt-2" />}
        </section>

        <section id="cargos" aria-labelledby="cargos-titulo" className="scroll-mt-24 p-4 py-10 md:p-8 md:py-14">
          <h2 id="cargos-titulo" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cargos con referencia salarial en {region.name}
          </h2>
          {withFicha.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Ningún cargo de la lista tiene dato suficiente en {region.name} para mostrar referencia regional.
            </p>
          ) : (
            <>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                {withFicha.length} de {cargos.length} cargos tienen muestra suficiente para su grupo ocupacional en esta región.
              </p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {GROUP_CODES.map((code) => {
                  const list = cargos.filter((c) => c.dataGroup.code === code && isRegionalPair(c.slug, slug))
                  if (list.length === 0) return null
                  return (
                    <div key={code} className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5">
                      <h3 className="text-sm font-semibold text-foreground">
                        Sueldo del grupo {groupName(code)} (INE ESI) en {region.name}
                      </h3>
                      <ul className="mt-3 divide-y divide-black/[0.06] text-sm">
                        {list.map((c) => {
                          const hasOwnReg = cargoRegionalIndexable(c.slug)
                          return (
                            <li key={c.slug} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 py-2">
                              <Link
                                href={`/sueldos/${c.slug}`}
                                className="inline-flex min-h-8 items-center font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                              >
                                Sueldo de {lowerFirst(c.name)}
                              </Link>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <DataLevelBadge level={cargoDataLevel(c)} />
                                {hasOwnReg && (
                                  <Link
                                    href={`/sueldos/${c.slug}/${slug}`}
                                    className="inline-flex min-h-8 items-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                                  >
                                    (ficha en {region.name})
                                  </Link>
                                )}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </section>

        <section aria-labelledby="mercado" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="mercado" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cómo está el mercado en {region.name}
          </h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <dt className="text-sm text-muted-foreground">Desempleo</dt>
              <dd className="mt-2 text-2xl font-semibold text-foreground tabular-nums sm:text-3xl">
                {unemployment && isPublishable(unemployment.quality) ? formatRate(unemployment.rate) : <NoData />}
              </dd>
              {unemployment && (
                <dd className="mt-1.5 text-sm text-muted-foreground">
                  Trimestre móvil {rollingQuarterLabel(unemployment.period)}
                </dd>
              )}
            </div>
            <div className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <dt className="text-sm text-muted-foreground">Ocupación informal</dt>
              <dd className="mt-2 text-2xl font-semibold text-foreground tabular-nums sm:text-3xl">
                {informal && isPublishable(informal.quality) ? formatRate(informal.rate) : <NoData />}
              </dd>
              {informal && (
                <dd className="mt-1.5 text-sm text-muted-foreground">
                  Trimestre móvil {rollingQuarterLabel(informal.period)}
                </dd>
              )}
            </div>
          </dl>
          <SourceNote note={unemploymentSourceNote()} className="mt-4" />
          <SourceNote note={informalitySourceNote()} className="mt-2" />
          <p className="mt-4 text-sm">
            <Link
              href="/datos/desempleo"
              className="inline-flex min-h-9 items-center gap-1.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              <span>Mira el desempleo y la informalidad de todas las regiones</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </p>
        </section>

        {faq.length > 0 && (
          <section aria-label={`Preguntas frecuentes sobre sueldos en ${region.name}`} className="p-4 py-10 md:p-8 md:py-14 [&>section]:mt-0">
            <FaqList items={faq} id="faq-region-titulo" />
          </section>
        )}

        <section aria-labelledby="vecinas" className="p-4 py-8 md:p-8 md:py-12">
          <h2 id="vecinas" className="text-sm font-semibold text-foreground">
            Otras regiones
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2.5 text-sm">
            {neighbours.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/sueldos/region/${r.slug}`}
                  className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-[#FAFAFA] px-4 font-medium text-foreground transition-colors hover:border-black/25"
                >
                  Sueldos en {r.name}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/sueldos"
                className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
              >
                Todos los sueldos por cargo
              </Link>
            </li>
          </ul>
          {updated && <p className="mt-4 text-xs text-muted-foreground">Datos actualizados el {longDate(updated)}.</p>}
          <p className="mt-2 text-xs text-muted-foreground">
            Referencial: no reemplaza asesoría. Más detalle en la{" "}
            <Link href="/metodologia" className="underline underline-offset-2 hover:text-foreground">
              metodología
            </Link>
            .
          </p>
        </section>
      </CvFrame>
    </>
  )
}

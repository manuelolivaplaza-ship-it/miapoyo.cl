import { ArrowRightIcon, LayersIcon, UsersIcon } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChartFigure } from "@/components/charts/chart-figure"
import { LazyBarChart } from "@/components/charts/lazy"
import { CvFrame } from "@/components/site/editorial-frame"
import { DataLevelBadge } from "@/components/salaries/data-level-badge"
import { Distribution } from "@/components/salaries/distribution"
import { FaqList } from "@/components/salaries/faq-list"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { cargos, groupName, isPublishable, lastUpdated, longDate, pricesMonthLabel } from "@/lib/data/official"
import {
  employedFor,
  employedSourceNote,
  formatSignedNumber,
  formatSignedPct,
  lowerFirst,
  regionList,
  salaryCells,
  salarySourceNote,
} from "@/lib/data/views"
import { formatCLP, formatNumber, formatRate } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import { dataYear, GROUP_CODES, shortGroupName } from "@/lib/seo/publicacion"
import {
  groupDatasetLd,
  groupOccupationLd,
  sueldoBreadcrumbLd,
  sueldoFaqLd,
} from "@/lib/structured-data/sueldos"
import type { FaqItem } from "@/types"

export function generateStaticParams() {
  return GROUP_CODES.map((ciuo1) => ({ ciuo1 }))
}

function fitGroupTitle(short: string, year: string | null): string {
  const y = year ?? "2025"
  const candidates = [
    `Sueldo de ${short} en Chile: mediana INE ${y}`,
    `Sueldo de ${short} en Chile (${y})`,
    `Sueldo de ${short} en Chile`,
    `Sueldo ${short} Chile ${y}`,
  ]
  const fit = candidates.find((t) => t.length <= 60)
  if (fit) return fit
  const slice = candidates[candidates.length - 1].slice(0, 60)
  const lastSpace = slice.lastIndexOf(" ")
  return (lastSpace > 20 ? slice.slice(0, lastSpace) : slice).replace(/[ ,.:]+$/, "")
}

export async function generateMetadata({ params }: { params: Promise<{ ciuo1: string }> }) {
  const { ciuo1 } = await params
  if (!GROUP_CODES.includes(ciuo1)) return {}
  const short = shortGroupName(ciuo1)
  const national = salaryCells(ciuo1)
  const year = national ? dataYear(national.estimate) : null
  const p50 = national?.p50 ?? null

  const title = fitGroupTitle(short, year)

  const description = [
    `Sueldo líquido de ${short} en Chile${year ? ` (${year})` : ""}: mediana, percentiles p10 a p90 y 16 regiones según INE ESI.`,
    `Sueldo de ${short} en Chile según INE ESI.`,
  ].find((d) => d.length <= 155) ?? `Sueldo de ${short} en Chile según INE ESI.`

  const meta = buildMetadata({
    title,
    description,
    path: `/sueldos/grupo/${ciuo1}`,
    noindex: p50 === null,
    ogKicker: `Gran grupo CIUO ${ciuo1}`,
  })
  return {
    ...meta,
    title: { absolute: title },
  }
}

export default async function GroupSalaryPage({ params }: { params: Promise<{ ciuo1: string }> }) {
  const { ciuo1 } = await params
  if (!GROUP_CODES.includes(ciuo1)) notFound()

  const name = groupName(ciuo1)
  const national = salaryCells(ciuo1)
  if (!national) notFound()

  const p50 = national.p50
  const month = pricesMonthLabel(national.estimate.pricesMonth)
  const updated = lastUpdated(["/sueldos"])
  const note = salarySourceNote(national.estimate)
  const ocupados = employedFor(ciuo1)
  const groupCargos = cargos.filter((c) => c.dataGroup.code === ciuo1)
  const otherGroups = GROUP_CODES.filter((c) => c !== ciuo1)

  const regional = regionList.map((r) => ({ region: r, cells: salaryCells(ciuo1, r.slug) }))
  const chartData = regional
    .filter((r) => r.cells?.p50 != null)
    .map((r) => ({ label: r.region.name, value: r.cells!.p50! }))
    .sort((a, b) => b.value - a.value)

  const faq: FaqItem[] = []
  if (p50 !== null) {
    faq.push({
      question: `¿Cuál es el sueldo mediano del grupo ${name} en Chile?`,
      answer: `La mediana del sueldo líquido mensual del gran grupo ${name} (CIUO ${ciuo1}) es ${formatCLP(p50)}${
        national.hasRange
          ? `, y la mitad central gana entre ${formatCLP(national.p25!)} y ${formatCLP(national.p75!)}`
          : ""
      } en pesos reales de ${month}, según la Encuesta Suplementaria de Ingresos del INE.`,
    })
  }
  faq.push({
    question: `¿Qué cargos agrupa la categoría CIUO ${ciuo1}?`,
    answer:
      groupCargos.length > 0
        ? `En MiApoyo este grupo incluye ${groupCargos.length} cargos analizados, entre ellos ${groupCargos
            .slice(0, 4)
            .map((c) => lowerFirst(c.name))
            .join(", ")}. La cifra salarial oficial corresponde al conjunto del gran grupo.`
        : `Corresponde al gran grupo ocupacional ${ciuo1} (${name}) del clasificador CIUO-08.CL adoptado por el INE.`,
  })
  faq.push({
    question: "¿Cómo se calculan las cifras regionales de este grupo?",
    answer: `Cada región se publica solo cuando cumple el estándar de calidad estadística del INE (n >= 60, grados de libertad >= 9 y coeficiente de variación bajo). El periodo de referencia es ${note.period}.`,
  })

  const dataset = p50 !== null ? groupDatasetLd(ciuo1) : null
  const ldItems = [
    ...(dataset ? [dataset] : []),
    ...(p50 !== null ? [groupOccupationLd(ciuo1, national.estimate, updated)] : []),
    sueldoBreadcrumbLd([
      { name: "Sueldos", path: "/sueldos" },
      { name: `Grupo ${ciuo1}: ${name}`, path: `/sueldos/grupo/${ciuo1}` },
    ]),
    sueldoFaqLd(faq),
  ]

  return (
    <>
      <JsonLd data={ldItems} />

      <section
        aria-labelledby="grupo-resumen"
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
                <span>Grupo CIUO {ciuo1}</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <DataLevelBadge level="grupo-ciuo1" />
                <span className="inline-flex items-center rounded-full border border-black/[0.09] bg-background/90 px-3 py-0.5 text-xs font-medium text-muted-foreground">
                  CIUO-08.CL · Gran grupo {ciuo1}
                </span>
              </div>

              <h1 className="display mt-4 text-[clamp(2.2rem,5.8vw,4rem)] leading-[0.98] tracking-[-0.025em] text-foreground">
                Sueldos del grupo {name} en Chile
              </h1>

              <h2 id="grupo-resumen" className="sr-only">
                Resumen salarial del grupo ocupacional
              </h2>

              {p50 !== null ? (
                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Esta es la cifra canónica de la Encuesta Suplementaria de Ingresos (INE ESI) para el gran grupo{" "}
                  <strong className="font-semibold text-foreground">{name}</strong>. La mediana líquida mensual nacional es{" "}
                  <strong className="font-semibold text-foreground tabular-nums">{formatCLP(p50)}</strong>
                  {national.hasRange && (
                    <>
                      , con rango típico entre{" "}
                      <strong className="font-semibold text-foreground tabular-nums">{formatCLP(national.p25!)}</strong> y{" "}
                      <strong className="font-semibold text-foreground tabular-nums">{formatCLP(national.p75!)}</strong>
                    </>
                  )}
                  .
                </p>
              ) : (
                <p className="mt-5 text-lg">
                  Mediana nacional del grupo: <NoData />
                </p>
              )}

              <p className="mt-3 max-w-xl text-xs leading-relaxed text-muted-foreground">
                Montos líquidos reales en pesos de {month}. Periodo: {national.estimate.provenance.referencePeriod}. Muestra:{" "}
                {formatNumber(national.estimate.n)} casos.
                {updated && <> Datos actualizados el {longDate(updated)}.</>}
              </p>
            </div>

            <div className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.6)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-5 py-4 sm:px-6">
                <div>
                  <p className="text-[0.6875rem] font-medium tracking-wide text-neutral-400 uppercase">
                    Cifra oficial INE ESI · Gran grupo
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {name} · Pesos de {month}
                  </p>
                </div>
                <DataLevelBadge level="grupo-ciuo1" dark />
              </div>

              <div className="p-5 sm:p-6">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-neutral-400">Mediana líquida nacional (P50)</dt>
                    <dd className="mt-1 text-[clamp(1.65rem,4.5vw,2.35rem)] leading-none font-semibold tracking-tight text-white tabular-nums">
                      {p50 !== null ? formatCLP(p50) : "Sin dato suficiente"}
                    </dd>
                    <dd className="mt-1.5 text-[0.6875rem] text-neutral-400">
                      Gran grupo CIUO {ciuo1}
                    </dd>
                  </div>
                  <div className="border-white/12 sm:border-l sm:pl-5">
                    <dt className="text-xs text-neutral-400">Rango típico (P25 a P75)</dt>
                    <dd className="mt-1 text-lg leading-snug font-semibold text-neutral-100 tabular-nums sm:text-xl">
                      {national.hasRange
                        ? `${formatCLP(national.p25!)} a ${formatCLP(national.p75!)}`
                        : "No disponible"}
                    </dd>
                    <dd className="mt-1.5 text-[0.6875rem] text-neutral-400">
                      50 % central de las personas ocupadas
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        <section aria-labelledby="distribucion" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="distribucion" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Distribución completa del grupo (P10 a P90)
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Percentiles y promedio líquido mensual para el gran grupo {name} (CIUO {ciuo1}) en Chile.
          </p>
          <Distribution estimate={national.estimate} monthLabel={month} />
        </section>

        <section aria-labelledby="regiones" className="p-4 py-10 md:p-8 md:py-14">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            <div>
              <h2 id="regiones" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Sueldo del grupo por región (16 regiones)
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Sueldo líquido mensual del grupo {name} en cada región de Chile. Solo se muestran celdas que cumplen el estándar de calidad INE.
              </p>
              <div className="mt-4 overflow-x-auto rounded-2xl border border-black/[0.09]">
                <table className="w-full min-w-[480px] text-sm">
                  <caption className="sr-only">Sueldo líquido mensual del grupo CIUO {ciuo1} por región</caption>
                  <thead>
                    <tr className="border-b bg-muted/40 text-left">
                      <th scope="col" className="px-4 py-3 font-medium">
                        Región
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
                    {regional.map(({ region, cells }) => (
                      <tr key={region.slug} className="border-b last:border-0 hover:bg-muted/20">
                        <th scope="row" className="px-4 py-3 text-left font-normal">
                          <Link
                            href={`/sueldos/region/${region.slug}`}
                            className="inline-flex min-h-6 items-center underline underline-offset-4 hover:no-underline"
                          >
                            {region.name}
                          </Link>
                        </th>
                        <td className="px-4 py-3 text-right font-medium">
                          {cells?.p50 != null ? formatCLP(cells.p50) : <NoData />}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {cells?.hasRange ? `${formatCLP(cells.p25!)} a ${formatCLP(cells.p75!)}` : <NoData />}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {cells?.p50 != null && p50 !== null ? (
                            formatSignedPct(((cells.p50 - p50) / p50) * 100)
                          ) : (
                            <NoData label="Sin dato" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <ChartFigure
              title="Mediana por región"
              description={`Sueldo líquido mensual del grupo ${name}, pesos de ${month}. Solo regiones con dato suficiente.`}
              className="rounded-2xl border-black/[0.09]"
              table={{
                caption: `Sueldo mediano del grupo ${name} por región`,
                columns: ["Región", "Mediana"],
                rows: chartData.map((d) => [d.label, formatCLP(d.value)]),
              }}
            >
              <LazyBarChart data={chartData} format="clp" seriesLabel="Mediana" labelWidth={128} />
            </ChartFigure>
          </div>
        </section>

        {ocupados && (
          <section aria-labelledby="ocupados" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <UsersIcon className="size-3.5" aria-hidden="true" />
              <span>Tamaño del mercado laboral (ENE)</span>
            </div>
            <h2 id="ocupados" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Personas ocupadas e informalidad en el grupo
            </h2>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
                <dt className="text-sm text-muted-foreground">Personas ocupadas en Chile</dt>
                <dd className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {isPublishable(ocupados.employed.quality) ? formatNumber(ocupados.employed.value) : <NoData />}
                </dd>
                {isPublishable(ocupados.employed.quality) &&
                  ocupados.yearChange !== null &&
                  ocupados.yearChangePct !== null && (
                    <dd className="mt-1.5 text-sm text-muted-foreground tabular-nums">
                      {formatSignedNumber(ocupados.yearChange)} personas ({formatSignedPct(ocupados.yearChangePct)}) en 12
                      meses
                    </dd>
                  )}
              </div>
              <div className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
                <dt className="text-sm text-muted-foreground">Ocupación informal en el grupo</dt>
                <dd className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {ocupados.informality && isPublishable(ocupados.informality.quality) ? (
                    formatRate(ocupados.informality.value)
                  ) : (
                    <NoData />
                  )}
                </dd>
                <dd className="mt-1.5 text-sm text-muted-foreground">
                  Proporción sin cotizaciones previsionales ni contrato formal
                </dd>
              </div>
            </dl>
            <SourceNote note={employedSourceNote(ciuo1)} className="mt-3" />
          </section>
        )}

        <section aria-labelledby="cargos-grupo" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <LayersIcon className="size-3.5" aria-hidden="true" />
            <span>Cargos en este grupo</span>
          </div>
          <h2 id="cargos-grupo" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cargos de MiApoyo que pertenecen al grupo {name}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Cada ficha detalla tareas diarias, factores que mueven la renta y ejemplos de currículum específicos del puesto.
          </p>
          {groupCargos.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No hay cargos individuales catalogados en este grupo aún.</p>
          ) : (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {groupCargos.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/sueldos/${c.slug}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-black/25"
                  >
                    <span>{c.name}</span>
                    <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="otros-grupos" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="otros-grupos" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Otros grupos ocupacionales CIUO-08.CL
          </h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {otherGroups.map((code) => (
              <li key={code}>
                <Link
                  href={`/sueldos/grupo/${code}`}
                  className="flex min-h-11 items-center justify-between rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-black/25"
                >
                  <span>
                    {code}. {groupName(code)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <Link
              href="/sueldos"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              <span>Volver al índice general de sueldos</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section aria-labelledby="recursos-grupo" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="recursos-grupo" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Ofertas y guías útiles para este grupo
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Revisa avisos laborales vigentes y guías prácticas para entender tu liquidación, jornada y derechos en Chile.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <li>
              <Link
                href="/empleos"
                className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-black/25"
              >
                <span>Ofertas de empleo en Chile</span>
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href="/guias/sueldo-bruto-y-liquido"
                className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-black/25"
              >
                <span>Sueldo bruto y líquido</span>
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href="/guias/ley-40-horas"
                className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-black/25"
              >
                <span>Ley de 40 horas en Chile</span>
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href="/guias/finiquito"
                className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-black/25"
              >
                <span>Cómo calcular el finiquito</span>
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </section>

        <section aria-label="Preguntas frecuentes" className="p-4 py-10 md:p-8 md:py-14 [&>section]:mt-0">
          <FaqList items={faq} />
        </section>

        <section aria-labelledby="fuente" className="p-4 py-8 md:p-8 md:py-10">
          <h2 id="fuente" className="text-sm font-semibold text-foreground">
            Fuente y metodología
          </h2>
          <SourceNote note={note} className="mt-2" />
          {updated && (
            <p className="mt-2 text-xs text-muted-foreground">Última actualización de los datos: {longDate(updated)}.</p>
          )}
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

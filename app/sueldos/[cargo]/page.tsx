import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseIcon,
  CheckIcon,
  FileTextIcon,
  GraduationCapIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChartFigure } from "@/components/charts/chart-figure"
import { LazyBarChart } from "@/components/charts/lazy"
import { CvFrame } from "@/components/site/editorial-frame"
import { CargoQuickGauge } from "@/components/salaries/cargo-quick-gauge"
import { DataLevelBadge } from "@/components/salaries/data-level-badge"
import { Distribution } from "@/components/salaries/distribution"
import { FaqList } from "@/components/salaries/faq-list"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
import { getCargoProfile } from "@/content/cargos-perfiles"
import { getCourse } from "@/data/programbi/cursos"
import { careers, cargos, getCargo, isPublishable, lastUpdated, longDate, pricesMonthLabel } from "@/lib/data/official"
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
import { formatCLP, formatCLPShort, formatNumber, formatRate } from "@/lib/format"
import { programbiUrl } from "@/lib/programbi"
import { buildMetadata } from "@/lib/seo"
import {
  cargoDataLevel,
  cargoIndexable,
  cargoRegionalIndexable,
  cargosSharingData,
  dataYear,
  fitTitle,
  isRegionalPair,
  relatedCargos,
  withoutDefaultImages,
} from "@/lib/seo/publicacion"
import { occupationLd, sueldoBreadcrumbLd, sueldoFaqLd } from "@/lib/structured-data/sueldos"
import type { FaqItem } from "@/types"

export function generateStaticParams() {
  return cargos.map((c) => ({ cargo: c.slug }))
}

export async function generateMetadata({ params }: PageProps<"/sueldos/[cargo]">) {
  const { cargo } = await params
  const item = getCargo(cargo)
  if (!item) return {}
  const name = lowerFirst(item.name)
  const nivel = cargoDataLevel(item)
  const cells = salaryCells(item.dataGroup.code)
  const year = cells ? dataYear(cells.estimate) : null
  const p50 = cells?.p50 ?? null

  const title =
    nivel === "grupo-ciuo1"
      ? fitTitle([`Sueldo de ${name} en Chile`, `${item.name} en Chile`])
      : fitTitle([
          ...(year && p50 !== null ? [`Sueldo de ${name} en Chile ${year}: ${formatCLPShort(p50)}`] : []),
          ...(year ? [`Sueldo de ${name} en Chile ${year}`] : []),
          `Sueldo de ${name} en Chile`,
        ])

  const tail = "Por región, tareas y cómo postular."
  const head = `¿Cuánto gana un ${name} en Chile?`
  const groupPhrase = `Sueldo del grupo ${item.dataGroup.name} (INE ESI), donde se ubica ${name}.`
  const withFigure =
    nivel === "grupo-ciuo1"
      ? year && p50 !== null
        ? `${groupPhrase} Mediana del grupo ${formatCLPShort(p50)} (${year}).`
        : `${groupPhrase} ${tail}`
      : year && p50 !== null
        ? cells?.hasRange
          ? `${head} Mediana ${formatCLPShort(p50)}, rango ${formatCLPShort(cells.p25!)} a ${formatCLPShort(cells.p75!)} según INE (${year}).`
          : `${head} Mediana ${formatCLPShort(p50)} según INE (${year}).`
        : `${head} Sueldo líquido mensual con datos oficiales del INE.`
  const description = [`${withFigure} ${tail}`, withFigure, groupPhrase, head].find((d) => d.length <= 155) ?? head

  return withoutDefaultImages(
    buildMetadata({
      title,
      description,
      path: `/sueldos/${item.slug}`,
      noindex: !cargoIndexable(item.slug),
      ogKicker: nivel === "grupo-ciuo1" ? `Grupo ${item.dataGroup.name}` : "Sueldos por cargo",
    }),
  )
}

export default async function CargoPage({ params }: PageProps<"/sueldos/[cargo]">) {
  const { cargo: slug } = await params
  const cargo = getCargo(slug)
  if (!cargo) notFound()

  const group = cargo.dataGroup
  const nivel = cargoDataLevel(cargo)
  const isGroupOnly = nivel === "grupo-ciuo1"
  const national = salaryCells(group.code)
  if (!national) notFound()

  const profile = getCargoProfile(cargo.slug)
  const indexable = cargoIndexable(cargo.slug)
  const hasRegionalSubpages = cargoRegionalIndexable(cargo.slug)
  const name = lowerFirst(cargo.name)
  const month = pricesMonthLabel(national.estimate.pricesMonth)
  const updated = lastUpdated(["/sueldos"])
  const regional = regionList.map((r) => ({ region: r, cells: salaryCells(group.code, r.slug) }))
  const chartData = regional
    .filter((r) => r.cells?.p50 != null)
    .map((r) => ({ label: r.region.name, value: r.cells!.p50! }))
    .sort((a, b) => b.value - a.value)
  const topThreeRegions = regional
    .filter((r) => r.cells?.p50 != null)
    .sort((a, b) => b.cells!.p50! - a.cells!.p50!)
    .slice(0, 3)
  const ocupados = employedFor(group.code)
  const relatedCareers = careers.filter((c) => c.cargoSlugs.includes(cargo.slug))
  const related = relatedCargos(cargo)
  const sharing = cargosSharingData(cargo).length
  const note = salarySourceNote(national.estimate)
  const section = "sueldos"
  const p50 = national.p50

  const faq: FaqItem[] = []
  if (p50 !== null) {
    faq.push({
      question: `¿Cuánto gana un ${name} en Chile?`,
      answer: `La mediana del sueldo líquido mensual del grupo ${group.name} es ${formatCLP(p50)}${
        national.hasRange
          ? ` y la mitad de las personas gana entre ${formatCLP(national.p25!)} y ${formatCLP(national.p75!)}`
          : ""
      }. Es la cifra del grupo en pesos de ${month}, no una medición aislada de ${name}.`,
    })
  }
  if (profile) {
    faq.push(...profile.specificFaq)
  }
  faq.push({
    question: `¿El sueldo de ${name} es líquido o bruto?`,
    answer: `${
      national.estimate.basis === "liquido"
        ? "Son montos líquidos mensuales de bolsillo, descontadas cotizaciones obligatorias."
        : "Son montos brutos mensuales."
    } Están expresados en pesos reales de ${month}.`,
  })
  faq.push({
    question: `¿De dónde sale el dato salarial para ${name}?`,
    answer: `${note.sourceName}, periodo ${note.period}, calculado sobre ${formatNumber(national.estimate.n)} casos del grupo ${group.name} y actualizado a pesos de ${month} según IPC.`,
  })

  return (
    <>
      <JsonLd
        data={[
          ...(indexable
            ? [
                occupationLd({
                  cargo,
                  estimate: national.estimate,
                  path: `/sueldos/${cargo.slug}`,
                  dateModified: updated,
                }),
              ]
            : []),
          sueldoBreadcrumbLd([
            { name: "Sueldos", path: "/sueldos" },
            { name: cargo.name, path: `/sueldos/${cargo.slug}` },
          ]),
          sueldoFaqLd(faq),
        ]}
      />

      {/* Cabecera editorial + Consola oscura de precisión */}
      <section
        aria-labelledby="respuesta"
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
                <span>{cargo.name}</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-12">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <DataLevelBadge level={nivel} />
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                  <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
                  <span>CIUO-08.CL {cargo.ciuo.code} · {group.name}</span>
                </div>
              </div>

              <h1 className="display mt-4 text-[clamp(2.35rem,6.4vw,4.35rem)] leading-[0.96] tracking-[-0.025em] text-foreground">
                Sueldo de {name} en Chile
              </h1>

              <h2 id="respuesta" className="sr-only">
                Sueldo líquido mensual
              </h2>

              {p50 !== null ? (
                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {isGroupOnly ? (
                    <>
                      Sueldo del grupo <strong className="font-semibold text-foreground">{group.name}</strong> (INE ESI),
                      donde se ubica {name}: la mediana líquida mensual es{" "}
                      <strong className="font-semibold text-foreground tabular-nums">{formatCLP(p50)}</strong>
                    </>
                  ) : (
                    <>
                      La mediana del sueldo líquido mensual en este cargo es{" "}
                      <strong className="font-semibold text-foreground tabular-nums">{formatCLP(p50)}</strong>
                    </>
                  )}
                  {national.hasRange && (
                    <>
                      . La mitad de las personas gana entre{" "}
                      <strong className="font-semibold text-foreground tabular-nums">{formatCLP(national.p25!)}</strong> y{" "}
                      <strong className="font-semibold text-foreground tabular-nums">{formatCLP(national.p75!)}</strong> al mes
                    </>
                  )}
                  .
                </p>
              ) : (
                <p className="mt-5 text-lg">
                  Sueldo del grupo: <NoData />
                </p>
              )}

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Clasificación oficial: CIUO-08.CL {cargo.ciuo.code} ({cargo.ciuo.name}), dentro del gran grupo{" "}
                <Link
                  href={`/sueldos/grupo/${group.code}`}
                  className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  {group.name} (CIUO {group.code})
                </Link>
                .
              </p>

              <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground">
                Montos líquidos en pesos de {month}. Periodo: {national.estimate.provenance.referencePeriod}. Fuente: INE, Encuesta Suplementaria de Ingresos.
                {updated && <> Datos actualizados el {longDate(updated)}.</>}
              </p>

              {cargo.synonyms.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  También se busca como: <span className="text-foreground">{cargo.synonyms.join(", ")}</span>.
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-11 rounded-full px-5">
                  <Link href={`/curriculum?cargo=${cargo.slug}`}>
                    Adaptar mi CV para {name}
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
                <Link
                  href="/alertas"
                  className="inline-flex min-h-11 items-center rounded-full border border-black/[0.12] bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-black/25"
                >
                  Activar alertas de empleo
                </Link>
              </div>
            </div>

            {/* Consola oscura de precisión (#121210) */}
            <div className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.6)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-5 py-4 sm:px-6">
                <div>
                  <p className="text-[0.6875rem] font-medium tracking-wide text-neutral-400 uppercase">
                    {isGroupOnly ? `Sueldo del grupo ${group.name} (INE ESI)` : "Consola salarial oficial INE"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {cargo.name} · Pesos de {month}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <DataLevelBadge level={nivel} dark />
                  <span className="rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-xs font-medium text-neutral-200 tabular-nums">
                    CIUO-08.CL {cargo.ciuo.code}
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-neutral-400">Mediana líquida del grupo (P50)</dt>
                    <dd className="mt-1 text-[clamp(1.65rem,4.5vw,2.35rem)] leading-none font-semibold tracking-tight text-white tabular-nums">
                      {p50 !== null ? formatCLP(p50) : "Sin dato suficiente"}
                    </dd>
                    <dd className="mt-1.5 text-[0.6875rem] text-neutral-400">
                      Grupo {group.name} (CIUO {group.code})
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

                <CargoQuickGauge
                  cargoName={name}
                  p10={national.p10}
                  p25={national.p25}
                  p50={national.p50}
                  p75={national.p75}
                  p90={national.p90}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        {profile && (
          <section aria-labelledby="perfil-ocupacional" className="p-4 py-10 md:p-8 md:py-14">
            <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="space-y-6">
                <div className="rounded-2xl border border-black/[0.08] bg-background p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <BriefcaseIcon className="size-3.5" aria-hidden="true" />
                    <span>Perfil del puesto</span>
                  </div>
                  <h2 id="perfil-ocupacional" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Qué hace un {name} en Chile
                  </h2>
                  <p className="mt-3 leading-relaxed text-muted-foreground">{profile.overview}</p>
                </div>

                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5 sm:p-6">
                  <h3 className="text-base font-semibold text-foreground">
                    Responsabilidades habituales en el puesto
                  </h3>
                  <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                    {profile.dailyTasks.map((task) => (
                      <li key={task} className="flex gap-3">
                        <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-black/[0.1] bg-background text-foreground">
                          <CheckIcon className="size-3" aria-hidden="true" />
                        </span>
                        <span>{task}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-6">
                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <TrendingUpIcon className="size-3.5" aria-hidden="true" />
                    <span>Progresión salarial</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-foreground">
                    Qué mueve la renta entre el P25 y el P75 en este cargo
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{profile.salaryDrivers}</p>
                </div>

                <div className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <FileTextIcon className="size-3.5" aria-hidden="true" />
                    <span>Currículum</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-foreground">
                    Ejemplos de logros para tu currículum
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed">
                    {profile.cvExamples.map((example) => (
                      <li key={example} className="rounded-xl border border-black/[0.07] bg-[#FAFAFA] px-4 py-3 text-foreground">
                        «{example}»
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/curriculum?cargo=${cargo.slug}`}
                    className="mt-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                  >
                    <span>Adaptar mi CV para {name}</span>
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {isGroupOnly ? (
          <section aria-labelledby="resumen-grupo" className="p-4 py-10 md:p-8 md:py-14">
            <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="resumen-grupo" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Resumen salarial del grupo {group.name}
                  </h2>
                  <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
                    El INE publica el ingreso a nivel de gran grupo ocupacional (CIUO {group.code}).
                    {sharing > 0 && ` Otros ${sharing} cargos de esta lista comparten esta misma referencia.`}
                  </p>
                </div>
                <DataLevelBadge level="grupo-ciuo1" />
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-black/[0.08] bg-background p-4 sm:p-5">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Mediana nacional del grupo (pesos de {month})
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
                    {p50 !== null ? formatCLP(p50) : <NoData />}
                  </p>
                  {national.hasRange && (
                    <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                      Rango típico (P25 a P75): {formatCLP(national.p25!)} a {formatCLP(national.p75!)}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-black/[0.08] bg-background p-4 sm:p-5">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    3 regiones con mayor mediana en el grupo
                  </p>
                  {topThreeRegions.length > 0 ? (
                    <ul className="mt-2.5 space-y-2 text-sm tabular-nums">
                      {topThreeRegions.map(({ region, cells }) => (
                        <li key={region.slug} className="flex items-center justify-between gap-3">
                          <Link
                            href={`/sueldos/region/${region.slug}`}
                            className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            {region.name}
                          </Link>
                          <span className="font-semibold text-foreground">{formatCLP(cells!.p50!)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Sin regiones con dato suficiente.</p>
                  )}
                </div>
              </div>

              <div className="mt-6">
                <Button asChild size="lg" className="rounded-full">
                  <Link href={`/sueldos/grupo/${group.code}`}>
                    Ver distribución P10 a P90 y las 16 regiones del grupo {group.name}
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <>
            <section aria-labelledby="distribucion" className="p-4 py-10 md:p-8 md:py-14">
              <h2 id="distribucion" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Cómo se reparten los sueldos de {name}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
                El percentil 10 es el sueldo bajo el cual gana el 10 % de las personas; el percentil 90, el sueldo sobre el
                cual gana el 10 % mejor pagado.
              </p>
              <Distribution estimate={national.estimate} monthLabel={month} />
            </section>

            <section aria-labelledby="regiones" className="p-4 py-10 md:p-8 md:py-14">
              <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
                <div>
                  <h2 id="regiones" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Sueldo de {name} por región
                  </h2>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Sueldo líquido mensual en pesos de {month}. Selecciona cualquier región para revisar su panorama completo.
                  </p>
                  <div className="mt-4 overflow-x-auto rounded-2xl border border-black/[0.09]">
                    <table className="w-full min-w-[480px] text-sm">
                      <caption className="sr-only">Sueldo líquido mensual por región</caption>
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
                              {hasRegionalSubpages && isRegionalPair(cargo.slug, region.slug) ? (
                                <Link
                                  href={`/sueldos/${cargo.slug}/${region.slug}`}
                                  aria-label={`Sueldo de ${name} en ${region.name}`}
                                  className="inline-flex min-h-6 items-center underline underline-offset-4 hover:no-underline"
                                >
                                  {region.name}
                                </Link>
                              ) : (
                                <Link
                                  href={`/sueldos/region/${region.slug}`}
                                  aria-label={`Sueldos en ${region.name}`}
                                  className="inline-flex min-h-6 items-center underline underline-offset-4 hover:no-underline"
                                >
                                  {region.name}
                                </Link>
                              )}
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
                  description={`Sueldo líquido mensual, pesos de ${month}. Solo regiones con dato suficiente.`}
                  className="rounded-2xl border-black/[0.09]"
                  table={{
                    caption: `Sueldo mediano del grupo ${group.name} por región`,
                    columns: ["Región", "Mediana"],
                    rows: chartData.map((d) => [d.label, formatCLP(d.value)]),
                  }}
                >
                  <LazyBarChart data={chartData} format="clp" seriesLabel="Mediana" labelWidth={128} />
                </ChartFigure>
              </div>
            </section>
          </>
        )}

        {ocupados && (
          <section aria-labelledby="ocupados" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <UsersIcon className="size-3.5" aria-hidden="true" />
              <span>Tamaño del mercado laboral</span>
            </div>
            <h2 id="ocupados" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Cuántas personas trabajan en este grupo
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
            <p className="mt-3 text-sm text-muted-foreground">
              Grupo {group.name}, total nacional. Cambio frente al mismo trimestre del año anterior.
            </p>
            <SourceNote note={employedSourceNote(group.code)} className="mt-2" />
          </section>
        )}

        {cargo.courses.length > 0 && (
          <section aria-labelledby="cursos" className="p-4 py-10 md:p-8 md:py-14">
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <GraduationCapIcon className="size-3.5" aria-hidden="true" />
                <span>Formación relacionada</span>
              </div>
              <h2 id="cursos" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Qué aprender para ganar más
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
                Cursos de ProgramBI, el equipo detrás de MiApoyo, que se relacionan con el trabajo de {name}.
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cargo.courses.map((cid) => {
                  const course = getCourse(cid)
                  return (
                    <li key={cid} className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5">
                      <div>
                        <p className="font-semibold text-foreground">{course.skill}</p>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{course.useCase}</p>
                      </div>
                      <a
                        href={programbiUrl(section, course.path, cargo.slug)}
                        target="_blank"
                        rel="noopener"
                        data-track="click_programbi"
                        data-section={section}
                        data-course={course.id}
                        className="mt-4 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        <span>Ver el curso {course.title}</span>
                        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                        <span className="sr-only"> en ProgramBI (abre en una pestaña nueva)</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
        )}

        <section aria-labelledby="relacionado" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="relacionado" className="sr-only">
            Relacionado
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-black/[0.08] bg-background p-5 sm:p-6">
              <h3 className="text-base font-semibold text-foreground">Cargos relacionados</h3>
              {related.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Todavía no hay cargos relacionados en la lista.</p>
              ) : (
                <ul className="mt-3 divide-y divide-black/[0.06] text-sm">
                  {related.map(({ cargo: c, reason }) => (
                    <li key={c.slug} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <Link
                        href={`/sueldos/${c.slug}`}
                        className="inline-flex min-h-8 items-center font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        Sueldo de {lowerFirst(c.name)}
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        {reason === "carrera" ? "Misma carrera" : reason === "familia" ? "Misma familia" : "Mismo grupo"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-black/[0.08] bg-background p-5 sm:p-6">
              <h3 className="text-base font-semibold text-foreground">Carreras que llevan a este cargo</h3>
              {relatedCareers.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Todavía no asociamos carreras a este cargo.</p>
              ) : (
                <ul className="mt-3 divide-y divide-black/[0.06] text-sm">
                  {relatedCareers.map((c) => (
                    <li key={c.slug} className="py-2.5">
                      <Link
                        href={`/carreras/${c.slug}`}
                        className="inline-flex min-h-8 items-center gap-1.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        <span>Trabajar de {name} con {c.name}</span>
                        <ArrowUpRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div aria-labelledby="cv" className="mt-6 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-8">
            <h2 id="cv" className="text-xl font-semibold tracking-tight text-foreground">
              ¿Postulas a este cargo?
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Arma o analiza tu currículum para {name} y activa alertas cuando aparezcan avisos compatibles.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link href={`/curriculum?cargo=${cargo.slug}`}>Compara tu CV con este cargo</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/alertas">Activar alertas de empleo</Link>
              </Button>
            </div>
          </div>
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
            . Mira también el{" "}
            <Link href="/datos/desempleo" className="underline underline-offset-2 hover:text-foreground">
              desempleo por región
            </Link>
            .
          </p>
        </section>
      </CvFrame>
    </>
  )
}

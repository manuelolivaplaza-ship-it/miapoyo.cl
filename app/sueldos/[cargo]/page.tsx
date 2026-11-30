import Link from "next/link"
import { notFound } from "next/navigation"
import { ChartFigure } from "@/components/charts/chart-figure"
import { LazyBarChart } from "@/components/charts/lazy"
import { Distribution } from "@/components/salaries/distribution"
import { FaqList } from "@/components/salaries/faq-list"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { NoData, SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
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
  cargoIndexable,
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
  const cells = salaryCells(item.dataGroup.code)
  const year = cells ? dataYear(cells.estimate) : null
  const p50 = cells?.p50 ?? null

  const title = fitTitle([
    ...(year && p50 !== null ? [`Sueldo de ${name} en Chile ${year}: ${formatCLPShort(p50)}`] : []),
    ...(year ? [`Sueldo de ${name} en Chile ${year}`] : []),
    `Sueldo de ${name} en Chile`,
  ])
  const tail = "Por región y qué aprender para ganar más."
  const head = `¿Cuánto gana un ${name} en Chile?`
  const withFigure =
    year && p50 !== null
      ? cells?.hasRange
        ? `${head} Mediana ${formatCLPShort(p50)}, rango ${formatCLPShort(cells.p25!)} a ${formatCLPShort(cells.p75!)} según INE (${year}).`
        : `${head} Mediana ${formatCLPShort(p50)} según INE (${year}).`
      : `${head} Sueldo líquido mensual del grupo ocupacional, con datos oficiales del INE.`
  const description = [`${withFigure} ${tail}`, withFigure, head].find((d) => d.length <= 155) ?? head

  return withoutDefaultImages(
    buildMetadata({
      title,
      description,
      path: `/sueldos/${item.slug}`,
      noindex: !cargoIndexable(item.slug),
      ogKicker: "Sueldos por cargo",
    }),
  )
}

export default async function CargoPage({ params }: PageProps<"/sueldos/[cargo]">) {
  const { cargo: slug } = await params
  const cargo = getCargo(slug)
  if (!cargo) notFound()

  const group = cargo.dataGroup
  const national = salaryCells(group.code)
  if (!national) notFound()

  const name = lowerFirst(cargo.name)
  const month = pricesMonthLabel(national.estimate.pricesMonth)
  const updated = lastUpdated(["/sueldos"])
  const regional = regionList.map((r) => ({ region: r, cells: salaryCells(group.code, r.slug) }))
  const chartData = regional
    .filter((r) => r.cells?.p50 != null)
    .map((r) => ({ label: r.region.name, value: r.cells!.p50! }))
    .sort((a, b) => b.value - a.value)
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
      }. Es la cifra del grupo, en pesos de ${month}, no una cifra exacta de ${name}.`,
    })
  }
  faq.push({
    question: "¿El sueldo es líquido o bruto?",
    answer: `${
      national.estimate.basis === "liquido" ? "Son montos líquidos mensuales, no brutos." : "Son montos brutos mensuales."
    } Están en pesos de ${month}.`,
  })
  faq.push({
    question: "¿De dónde sale este dato?",
    answer: `${note.sourceName}, periodo ${note.period}, sobre ${formatNumber(national.estimate.n)} casos del grupo ${group.name}. Se llevó a pesos de ${month} con el IPC.`,
  })

  return (
    <>
      <JsonLd
        data={[
          occupationLd({
            cargo,
            estimate: national.estimate,
            path: `/sueldos/${cargo.slug}`,
            dateModified: updated,
          }),
          sueldoBreadcrumbLd([
            { name: "Sueldos", path: "/sueldos" },
            { name: cargo.name, path: `/sueldos/${cargo.slug}` },
          ]),
          sueldoFaqLd(faq),
        ]}
      />
      <PageHeader crumbs={[{ href: "/sueldos", label: "Sueldos" }]} title={`Sueldo de ${name} en Chile`} />
      <div className="container-page py-10">
        <section aria-labelledby="respuesta" className="rounded-xl border p-6 sm:p-8">
          <h2 id="respuesta" className="sr-only">
            Sueldo líquido mensual
          </h2>
          {p50 !== null ? (
            <p className="max-w-2xl text-lg">
              La mediana del sueldo líquido mensual en este grupo es{" "}
              <strong className="text-3xl font-semibold tabular-nums">
                <span className="ink">{formatCLP(p50)}</span>
              </strong>
              {national.hasRange && (
                <>
                  . La mitad de las personas gana entre{" "}
                  <strong className="font-semibold tabular-nums">{formatCLP(national.p25!)}</strong> y{" "}
                  <strong className="font-semibold tabular-nums">{formatCLP(national.p75!)}</strong> al mes
                </>
              )}
              .
            </p>
          ) : (
            <p className="text-lg">
              Sueldo del grupo: <NoData />
            </p>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            Montos líquidos, en pesos de {month}. Periodo: {national.estimate.provenance.referencePeriod}. Fuente: INE,
            Encuesta Suplementaria de Ingresos.
            {updated && <> Datos actualizados el {longDate(updated)}.</>}
          </p>
          <p className="mt-3 text-sm font-medium">
            Cifra del grupo {group.name} (CIUO {group.code}), no exclusiva de este cargo: el INE publica el sueldo solo
            por grupo.
          </p>
          {cargo.synonyms.length > 0 && (
            <p className="mt-3 text-sm text-muted-foreground">También se busca como: {cargo.synonyms.join(", ")}.</p>
          )}
        </section>

        <section aria-labelledby="distribucion" className="mt-12">
          <h2 id="distribucion" className="text-xl font-semibold">
            Cómo se reparten los sueldos
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            El percentil 10 es el sueldo bajo el cual gana el 10 % de las personas; el percentil 90, el sueldo sobre el
            cual gana el 10 % mejor pagado.
            {sharing > 0 && ` Otros ${sharing} cargos de esta lista usan el mismo dato.`}
          </p>
          <Distribution estimate={national.estimate} monthLabel={month} />
        </section>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
          <section aria-labelledby="regiones">
            <h2 id="regiones" className="text-xl font-semibold">
              Sueldo de {name} por región
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sueldo líquido mensual del grupo {group.name}. Las regiones con ficha propia tienen enlace.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[480px] text-sm">
                <caption className="sr-only">Sueldo líquido mensual del grupo ocupacional por región</caption>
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
                    <tr key={region.slug} className="border-b last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        {isRegionalPair(cargo.slug, region.slug) ? (
                          <Link
                            href={`/sueldos/${cargo.slug}/${region.slug}`}
                            aria-label={`Sueldo de ${name} en ${region.name}`}
                            className="inline-flex min-h-6 items-center underline underline-offset-4 hover:no-underline"
                          >
                            {region.name}
                          </Link>
                        ) : (
                          region.name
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
          </section>

          <ChartFigure
            title="Mediana por región"
            description={`Sueldo líquido mensual, pesos de ${month}. Solo regiones con dato suficiente.`}
            table={{
              caption: `Sueldo mediano del grupo ${group.name} por región`,
              columns: ["Región", "Mediana"],
              rows: chartData.map((d) => [d.label, formatCLP(d.value)]),
            }}
          >
            <LazyBarChart data={chartData} format="clp" seriesLabel="Mediana" labelWidth={128} />
          </ChartFigure>
        </div>

        {/* «Evolución real» no se muestra: solo hay un periodo de la ESI. Se agrega cuando haya un segundo. */}

        {ocupados && (
          <section aria-labelledby="ocupados" className="mt-12">
            <h2 id="ocupados" className="text-xl font-semibold">
              Cuántas personas trabajan en este grupo
            </h2>
            <dl className="mt-4 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
              <div className="bg-background p-6">
                <dt className="text-sm text-muted-foreground">Personas ocupadas en Chile</dt>
                <dd className="mt-2 text-2xl font-semibold tabular-nums">
                  {isPublishable(ocupados.employed.quality) ? formatNumber(ocupados.employed.value) : <NoData />}
                </dd>
                {isPublishable(ocupados.employed.quality) &&
                  ocupados.yearChange !== null &&
                  ocupados.yearChangePct !== null && (
                    <dd className="mt-1 text-sm text-muted-foreground tabular-nums">
                      {formatSignedNumber(ocupados.yearChange)} personas ({formatSignedPct(ocupados.yearChangePct)}) en 12
                      meses
                    </dd>
                  )}
              </div>
              <div className="bg-background p-6">
                <dt className="text-sm text-muted-foreground">Ocupación informal en el grupo</dt>
                <dd className="mt-2 text-2xl font-semibold tabular-nums">
                  {ocupados.informality && isPublishable(ocupados.informality.quality) ? (
                    formatRate(ocupados.informality.value)
                  ) : (
                    <NoData />
                  )}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-muted-foreground">
              Grupo {group.name}, total nacional. Cambio frente al mismo trimestre del año anterior.
            </p>
            <SourceNote note={employedSourceNote(group.code)} className="mt-2" />
          </section>
        )}

        <section aria-labelledby="habilidades" className="mt-12">
          <h2 id="habilidades" className="text-xl font-semibold">
            Habilidades que piden los avisos: sin dato
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Aún no tenemos permiso para reutilizar los datos de habilidades del SENCE (SABE), así que no mostramos una
            lista.
          </p>
        </section>

        {cargo.courses.length > 0 && (
          <section aria-labelledby="cursos" className="mt-12 rounded-xl border bg-muted/40 p-6 sm:p-8">
            <h2 id="cursos" className="text-xl font-semibold">
              Qué aprender para ganar más
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Cursos de ProgramBI, el equipo detrás de MiApoyo, que se relacionan con el trabajo de {name}.
            </p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cargo.courses.map((cid) => {
                const course = getCourse(cid)
                return (
                  <li key={cid} className="rounded-lg border bg-background p-4">
                    <p className="font-medium">{course.skill}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{course.useCase}</p>
                    <a
                      href={programbiUrl(section, course.path, cargo.slug)}
                      target="_blank"
                      rel="noopener"
                      data-track="click_programbi"
                      data-section={section}
                      data-course={course.id}
                      className="mt-3 inline-flex min-h-9 items-center text-sm font-medium underline underline-offset-4 hover:no-underline"
                    >
                      Ver el curso {course.title}
                      <span className="sr-only"> en ProgramBI (abre en una pestaña nueva)</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section aria-labelledby="relacionado" className="mt-14 grid gap-8 border-t pt-10 md:grid-cols-2">
          <h2 id="relacionado" className="sr-only">
            Relacionado
          </h2>
          <div>
            <h3 className="text-sm font-medium">Cargos relacionados</h3>
            {related.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Todavía no hay cargos relacionados en la lista.</p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {related.map(({ cargo: c, reason }) => (
                  <li key={c.slug}>
                    <Link
                      href={`/sueldos/${c.slug}`}
                      className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                    >
                      Sueldo de {lowerFirst(c.name)}
                    </Link>
                    <span className="text-muted-foreground">
                      {" "}
                      ({reason === "carrera" ? "misma carrera" : reason === "familia" ? "misma familia de cargos" : "mismo grupo"})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-sm font-medium">Carreras que llevan a este cargo</h3>
            {relatedCareers.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Todavía no asociamos carreras a este cargo.</p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {relatedCareers.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/carreras/${c.slug}`}
                      className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                    >
                      Trabajar de {name} con {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-labelledby="cv" className="mt-12 rounded-xl border p-6 sm:p-8">
          <h2 id="cv" className="text-xl font-semibold">
            ¿Postulas a este cargo?
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">Sube tu CV y mira qué tanto calza con {name}.</p>
          <Button asChild size="lg" className="mt-5">
            <Link href={`/curriculum?cargo=${cargo.slug}`}>Compara tu CV con este cargo</Link>
          </Button>
        </section>

        <FaqList items={faq} />

        <section aria-labelledby="fuente" className="mt-12 border-t pt-8">
          <h2 id="fuente" className="text-sm font-medium">
            Fuente y fecha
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
      </div>
    </>
  )
}

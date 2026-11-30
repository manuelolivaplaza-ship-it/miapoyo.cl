import Link from "next/link"
import { notFound } from "next/navigation"
import { ChartFigure } from "@/components/charts/chart-figure"
import { LazyBarChart } from "@/components/charts/lazy"
import { EmbedButton } from "@/components/embed/embed-button"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { NoData, SourceNote } from "@/components/site/source-note"
import { chartData, edicionDatos, notaParrafos } from "@/content/indice/datos"
import {
  edicionCsvParts,
  edicionCsvPath,
  edicionPath,
  ediciones,
  getEdicion,
  LICENSE,
  PUBLICATION_RULE,
} from "@/content/indice/ediciones"
import { longDate } from "@/lib/data/official"
import { formatPp, formatSignedNumber, formatSignedPct } from "@/lib/data/views"
import { formatCLP, formatNumber, formatRate } from "@/lib/format"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { indiceArticleLd, indiceDatasetLd } from "@/lib/structured-data/indice"

export function generateStaticParams() {
  return ediciones.map((e) => ({ edicion: e.slug }))
}

export async function generateMetadata({ params }: PageProps<"/indice/[edicion]">) {
  const { edicion: slug } = await params
  const edicion = getEdicion(slug)
  if (!edicion) return {}
  return buildMetadata({
    title: `Índice MiApoyo, ${edicion.mes}`,
    description: `Sueldos por región, desempleo con su variación en 12 meses y personas ocupadas por grupo ocupacional en Chile, ${edicion.mes}. Datos del INE.`,
    path: edicionPath(edicion.slug),
    ogKicker: "Índice MiApoyo",
  })
}

const link = "underline underline-offset-4 hover:no-underline"
const th = "px-4 py-3 font-medium"

export default async function EdicionPage({ params }: PageProps<"/indice/[edicion]">) {
  const { edicion: slug } = await params
  const edicion = getEdicion(slug)
  const d = edicionDatos(slug)
  if (!edicion || !d) notFound()

  const parrafos = notaParrafos(d)
  const headline = `Índice MiApoyo, ${edicion.mes}`
  const sueldos = chartData("sueldos-region")
  const desempleo = chartData("desempleo-region")
  const grupos = chartData("sueldos-grupos")
  const previous = edicion.previous ? getEdicion(edicion.previous) : null
  const quarter = d.quarter
  const rate = d.national?.rate

  return (
    <>
      <JsonLd
        data={[
          indiceDatasetLd(edicion, d.unemploymentNote.period),
          indiceArticleLd(edicion, headline, parrafos.slice(0, 2).join(" ")),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Índice MiApoyo", path: "/indice" },
            { name: headline, path: edicionPath(edicion.slug) },
          ]),
        ]}
      />
      <PageHeader
        title={headline}
        description={`Publicado el ${longDate(edicion.publishedAt)}. Datos del INE: desempleo ${quarter}, sueldos de la ESI 2025 en pesos de octubre de 2026.`}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/indice", label: "Índice" },
        ]}
      />

      <div className="container-page space-y-14 py-10">
        <section aria-labelledby="cifras" className="grid gap-6 rounded-xl border p-6 sm:grid-cols-2 sm:p-8">
          <h2 id="cifras" className="sr-only">
            Cifras clave
          </h2>
          <div>
            <p className="text-sm text-muted-foreground">Desempleo en Chile, {quarter}</p>
            <p className="mt-2 text-5xl font-semibold tabular-nums">
              {rate !== undefined ? <span className="ink">{formatRate(rate)}</span> : <NoData />}
            </p>
            {d.national?.yearChangePp != null && (
              <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                {formatPp(d.national.yearChangePp)} frente al mismo trimestre del año anterior.
              </p>
            )}
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Sueldo líquido mediano de las personas ocupadas</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{formatCLP(d.nationalMedian)}</p>
            <p className="mt-2 text-sm text-muted-foreground">Pesos de octubre de 2026, ESI 2025.</p>
          </div>
          <SourceNote note={d.unemploymentNote} className="sm:col-span-2" />
          <SourceNote note={d.salaryNote} className="sm:col-span-2" />
        </section>

        <section aria-labelledby="nota" className="max-w-2xl">
          <h2 id="nota" className="text-xl font-semibold">
            Qué muestran los datos
          </h2>
          <div className="mt-4 space-y-3">
            {parrafos.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>

        <section aria-labelledby="sueldos" className="space-y-6">
          <h2 id="sueldos" className="text-xl font-semibold">
            Sueldos por región
          </h2>
          <ChartFigure
            title={sueldos.title}
            description={sueldos.description}
            table={{
              caption: sueldos.title,
              columns: ["Región", "Mediana"],
              rows: sueldos.rows.map((r) => [r.label, r.display]),
            }}
            footer={<SourceNote note={sueldos.note} />}
          >
            <LazyBarChart
              data={sueldos.rows.map((r) => ({ label: r.label, value: r.value }))}
              format="clp"
              seriesLabel="Sueldo mediano"
              labelWidth={128}
            />
          </ChartFigure>
          <EmbedButton chart="sueldos-region" />
          <ChartFigure
            title={grupos.title}
            description={grupos.description}
            table={{
              caption: grupos.title,
              columns: ["Grupo", "Mediana"],
              rows: grupos.rows.map((r) => [r.label, r.display]),
            }}
            footer={<SourceNote note={grupos.note} />}
          >
            <LazyBarChart
              data={grupos.rows.map((r) => ({ label: r.label, value: r.value }))}
              format="clp"
              seriesLabel="Sueldo mediano"
              labelWidth={220}
            />
          </ChartFigure>
          <EmbedButton chart="sueldos-grupos" />
        </section>

        <section aria-labelledby="desempleo" className="space-y-6">
          <h2 id="desempleo" className="text-xl font-semibold">
            Desempleo por región
          </h2>
          <ChartFigure
            title={desempleo.title}
            description={desempleo.description}
            table={{
              caption: desempleo.title,
              columns: ["Región", "Tasa"],
              rows: desempleo.rows.map((r) => [r.label, r.display]),
            }}
            footer={<SourceNote note={desempleo.note} />}
          >
            <LazyBarChart
              data={desempleo.rows.map((r) => ({ label: r.label, value: r.value }))}
              format="rate"
              seriesLabel="Desempleo"
              labelWidth={128}
            />
          </ChartFigure>
          <EmbedButton chart="desempleo-region" />
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[480px] text-sm">
              <caption className="sr-only">Desempleo por región y variación en 12 meses</caption>
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th scope="col" className={th}>
                    Región
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Desempleo
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Variación en 12 meses
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {d.unemploymentByRegion.map((r) => (
                  <tr key={r.region} className="border-b last:border-0">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal">
                      {r.region}
                    </th>
                    <td className="px-4 py-2.5 text-right">{formatRate(r.rate)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {r.yearChangePp === null ? <NoData label="Sin dato" /> : formatPp(r.yearChangePp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="ocupados" className="space-y-4">
          <h2 id="ocupados" className="text-xl font-semibold">
            Personas ocupadas por grupo ocupacional
          </h2>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">Personas ocupadas por gran grupo y variación en 12 meses, {quarter}</caption>
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th scope="col" className={th}>
                    Grupo ocupacional
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Ocupadas
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Variación en 12 meses
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {d.employedByGroup.map((g) => (
                  <tr key={g.code} className="border-b last:border-0">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal">
                      {g.name}
                    </th>
                    <td className="px-4 py-2.5 text-right">{formatNumber(g.employed)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {g.yearChange === null || g.yearChangePct === null ? (
                        <NoData label="Sin dato" />
                      ) : (
                        `${formatSignedNumber(g.yearChange)} (${formatSignedPct(g.yearChangePct)})`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote note={d.employedNote} />
        </section>

        <section aria-labelledby="sin-dato" className="space-y-4">
          <h2 id="sin-dato" className="text-xl font-semibold">
            Lo que todavía no podemos medir
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border p-5">
              <dt className="font-medium">Cargos más pedidos y habilidades en alza (SENCE SABE)</dt>
              <dd className="mt-2">
                <NoData label="Sin dato" />
                <p className="mt-2 text-sm text-muted-foreground">
                  SABE no publica licencia de reutilización. No estimamos estas cifras con otras fuentes.
                </p>
              </dd>
            </div>
            <div className="rounded-xl border p-5">
              <dt className="font-medium">Ofertas de trabajo por cargo y región</dt>
              <dd className="mt-2">
                <NoData label="Sin dato" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Ninguna fuente de ofertas nos ha dado permiso por escrito. No contamos ofertas.
                </p>
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="descargas" className="space-y-4">
          <h2 id="descargas" className="text-xl font-semibold">
            Descarga los datos
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {edicionCsvParts.map(({ part, label }) => (
              <li key={part}>
                <a
                  href={edicionCsvPath(edicion.slug, part)}
                  download
                  className="flex min-h-14 items-center rounded-xl border px-4 py-3 text-sm font-medium hover:bg-muted/40"
                >
                  {label} (CSV)
                </a>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Licencia{" "}
            <a href={LICENSE.url} target="_blank" rel="noopener" className={link}>
              {LICENSE.name}
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
            . Cita «Fuente: MiApoyo.cl» con enlace a esta página y la fuente oficial (INE). {PUBLICATION_RULE}
          </p>
        </section>

        <nav aria-label="Ediciones" className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-6 text-sm">
          {previous ? (
            <Link href={edicionPath(previous.slug)} className={link}>
              Edición anterior: {previous.mes}
            </Link>
          ) : (
            <span className="text-muted-foreground">Esta es la primera edición.</span>
          )}
          <Link href="/indice" className={link}>
            Todas las ediciones
          </Link>
          <Link href="/prensa" className={link}>
            Prensa
          </Link>
        </nav>
      </div>
    </>
  )
}

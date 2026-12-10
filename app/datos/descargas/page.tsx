import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ScaleIcon,
} from "lucide-react"
import Link from "next/link"
import { CvFrame, Reveal, sectionTitle } from "@/components/site/editorial-frame"
import { CopyCitation } from "@/components/site/copy-citation"
import { JsonLd } from "@/components/site/json-ld"
import { datasetLd } from "@/lib/data/dataset-ld"
import { datasets, getSource, longDate, rollingQuarterLabel } from "@/lib/data/official"
import { formatNumber } from "@/lib/format"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Descargar datos abiertos de MiApoyo",
  description:
    "Descarga en CSV los sueldos, el desempleo y la informalidad de MiApoyo, con licencia CC BY-SA 4.0 y una cita lista para copiar.",
  path: "/datos/descargas",
  ogKicker: "Datos abiertos",
})

function coverage(range: string) {
  return /^\d{4}-\d{2}\/\d{4}-\d{2}$/.test(range) ? rollingQuarterLabel(range) : range
}

export default function DescargasPage() {
  const totalRows = datasets.reduce((sum, d) => sum + d.rows, 0)

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Datos", path: "/datos/desempleo" },
            { name: "Descargas", path: "/datos/descargas" },
          ]),
          ...datasets.map(datasetLd),
        ]}
      />

      {/* Cabecera editorial coherente con el observatorio laboral */}
      <section
        aria-labelledby="descargas-titulo"
        data-hero-wash className="relative overflow-x-clip border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-12 pb-12 sm:pt-16 sm:pb-16"
      >
        <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
          <nav aria-label="Ruta de navegación" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Link href="/" className="hover:text-foreground hover:underline underline-offset-4">
              Inicio
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href="/datos/desempleo"
              className="inline-flex items-center gap-1 font-medium text-foreground hover:underline underline-offset-4"
            >
              <ArrowLeftIcon className="size-3" aria-hidden="true" />
              Volver al observatorio laboral
            </Link>
          </nav>

          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-12">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Repositorio público · Licencia abierta CC BY-SA 4.0
              </p>
              <h1
                id="descargas-titulo"
                className="display mt-3 text-[clamp(2.65rem,7vw,4.65rem)] leading-[0.96] tracking-[-0.025em] text-foreground"
              >
                Bases de datos abiertas <em className="italic">en CSV</em>.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Los mismos números validados que ves en MiApoyo, listos para descargar sin registro. Solo incluimos estimaciones que cumplen el estándar muestral del INE.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white">
              <div>
                <dt className="text-xs text-neutral-300">Archivos CSV activos</dt>
                <dd className="mt-1 text-3xl font-semibold tabular-nums">{datasets.length}</dd>
              </div>
              <div className="border-l border-white/12 pl-4">
                <dt className="text-xs text-neutral-300">Filas validadas</dt>
                <dd className="mt-1 text-3xl font-semibold tabular-nums">{formatNumber(totalRows)}</dd>
              </div>
              <div className="col-span-2 border-t border-white/12 pt-3 text-xs text-neutral-300">
                Documentación técnica incluida en{" "}
                <a
                  href="/datos/LEEME.txt"
                  className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
                >
                  LEEME.txt
                </a>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <CvFrame>
        {/* Catálogo estructurado de datasets */}
        <section aria-labelledby="catalogo-csv" className="p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Archivos listos para análisis
              </p>
              <h2 id="catalogo-csv" className={sectionTitle}>
                Tablas disponibles para <em className="italic">descarga</em>.
              </h2>
            </div>
            <a
              href="/datos/LEEME.txt"
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground sm:text-sm"
            >
              <FileTextIcon className="size-4" aria-hidden="true" />
              Abrir diccionario de columnas (LEEME.txt)
            </a>
          </Reveal>

          <ul className="grid gap-5 lg:grid-cols-2">
            {datasets.map((d) => (
              <li key={d.file} className="flex">
                <article
                  aria-labelledby={`${d.file}-t`}
                  className="flex w-full flex-col justify-between rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="inline-flex items-center gap-2 rounded-lg bg-[#F2F2EF] px-2.5 py-1 text-xs font-semibold text-foreground">
                        <FileSpreadsheetIcon className="size-3.5" aria-hidden="true" />
                        <span>{d.file}</span>
                      </div>
                      <a
                        href={`/datos/${d.file}`}
                        download
                        className="inline-flex min-h-9.5 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <DownloadIcon className="size-3.5" aria-hidden="true" />
                        Descargar CSV
                        <span className="sr-only">: {d.title}</span>
                      </a>
                    </div>

                    <h3 id={`${d.file}-t`} className="mt-4 text-lg font-semibold text-foreground sm:text-xl">
                      {d.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d.description}</p>

                    <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-black/[0.07] pt-4 text-xs sm:text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">Filas publicadas</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {formatNumber(d.rows)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Periodo de referencia</dt>
                        <dd className="mt-0.5 font-medium text-foreground">{coverage(d.temporalCoverage)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Fuentes oficiales</dt>
                        <dd className="mt-0.5 text-foreground">
                          {d.sourceIds.map((id) => {
                            const s = getSource(id)
                            return (
                              <span key={id} className="block">
                                {s.publisher.replace(/ \(.+\)$/, "")}, {s.name}
                              </span>
                            )
                          })}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Última actualización</dt>
                        <dd className="mt-0.5 text-foreground">
                          <time dateTime={d.updatedAt}>{longDate(d.updatedAt)}</time>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Licencia</dt>
                        <dd className="mt-0.5">
                          <a
                            href={d.licenseUrl}
                            target="_blank"
                            rel="noopener"
                            className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            {d.license}
                            <span className="sr-only"> (abre en una pestaña nueva)</span>
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Método estadístico</dt>
                        <dd className="mt-0.5">
                          <Link
                            href={`/metodologia#${d.methodAnchor}`}
                            className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            Cómo se calcula
                            <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                          </Link>
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-5 rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-4">
                    <p className="text-xs font-semibold text-foreground">Cita sugerida para prensa o estudios</p>
                    <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">
                      {d.attribution}
                    </p>
                    <div className="mt-3">
                      <CopyCitation text={d.attribution} label={d.title} />
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </section>

        {/* Condiciones claras de reutilización CC BY-SA 4.0 */}
        <section id="licencia" aria-labelledby="licencia-titulo" className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-12">
            <div>
              <span className="inline-flex size-10 items-center justify-center rounded-xl border border-black/[0.09] bg-[#FAFAFA]">
                <ScaleIcon className="size-4.5 text-foreground" aria-hidden="true" />
              </span>
              <h2 id="licencia-titulo" className="display mt-4 text-3xl leading-tight text-foreground sm:text-4xl">
                Qué puedes hacer con <em className="italic">estos datos</em>.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Elegimos CompartirIgual porque los microdatos de base del INE se publican bajo licencia CC BY-SA 4.0, que exige mantener la misma apertura en obras derivadas. El INE no respalda este análisis.
              </p>
            </div>

            <div className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-6">
              <p className="text-sm font-semibold text-foreground">
                Puedes copiar, cruzar y publicar estos archivos, incluso con fines comerciales, cumpliendo tres condiciones:
              </p>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                <li className="flex gap-3">
                  <span className="font-semibold text-foreground tabular-nums">01.</span>
                  <span>
                    Citar «Fuente: MiApoyo.cl» con enlace a la página de origen o a https://miapoyo.cl, junto con la mención a la encuesta oficial del INE.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-semibold text-foreground tabular-nums">02.</span>
                  <span>Indicar si realizaste modificaciones, cruces adicionales o recálculos sobre las tablas.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-semibold text-foreground tabular-nums">03.</span>
                  <span>Distribuir las bases derivadas bajo la misma licencia abierta CC BY-SA 4.0.</span>
                </li>
              </ol>

              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-black/[0.08] pt-4 text-xs font-medium sm:text-sm">
                <Link
                  href="/metodologia#licencia"
                  className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  Ver detalle legal en Metodología
                </Link>
                <Link
                  href="/datos/desempleo"
                  className="text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                >
                  Explorar gráficos interactivos de desempleo
                </Link>
              </div>
            </div>
          </div>
        </section>
      </CvFrame>
      <ContextualLinksBar />
    </>
  )
}

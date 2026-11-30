import Link from "next/link"
import { CopyCitation } from "@/components/site/copy-citation"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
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

/** "2025-10/2025-12" → "octubre-diciembre 2025". */
function coverage(range: string) {
  return /^\d{4}-\d{2}\/\d{4}-\d{2}$/.test(range) ? rollingQuarterLabel(range) : range
}

export default function DescargasPage() {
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
      <PageHeader
        title="Descarga los datos de MiApoyo"
        description="Los mismos números que ves en el sitio, en CSV y con licencia abierta. Solo incluyen estimaciones que cumplen el estándar de calidad del INE."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/datos/desempleo", label: "Datos" },
        ]}
      />
      <div className="container-page max-w-4xl py-10">
        <ul className="space-y-6">
          {datasets.map((d) => (
            <li key={d.file}>
              <article aria-labelledby={`${d.file}-t`} className="rounded-xl border p-5 sm:p-6">
                <h2 id={`${d.file}-t`} className="text-xl font-semibold">
                  {d.title}
                </h2>
                <p className="mt-2 text-muted-foreground">{d.description}</p>

                <dl className="mt-5 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-medium">Filas</dt>
                    <dd className="mt-1 tabular-nums">{formatNumber(d.rows)}</dd>
                  </div>
                  <div>
                    <dt className="font-medium">Periodo</dt>
                    <dd className="mt-1">{coverage(d.temporalCoverage)}</dd>
                  </div>
                  <div>
                    <dt className="font-medium">Fuentes</dt>
                    <dd className="mt-1">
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
                    <dt className="font-medium">Actualizado</dt>
                    <dd className="mt-1">
                      <time dateTime={d.updatedAt}>{longDate(d.updatedAt)}</time>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium">Licencia</dt>
                    <dd className="mt-1">
                      <a
                        href={d.licenseUrl}
                        target="_blank"
                        rel="noopener"
                        className="underline underline-offset-4 hover:no-underline"
                      >
                        {d.license}
                        <span className="sr-only"> (abre en una pestaña nueva)</span>
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium">Método</dt>
                    <dd className="mt-1">
                      <Link href={`/metodologia#${d.methodAnchor}`} className="underline underline-offset-4 hover:no-underline">
                        Cómo se calcula
                      </Link>
                    </dd>
                  </div>
                </dl>

                <div className="mt-5">
                  <a
                    href={`/datos/${d.file}`}
                    download
                    className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Descargar CSV
                    <span className="sr-only">: {d.title}</span>
                  </a>
                </div>

                <div className="mt-5 rounded-lg bg-muted/40 p-4">
                  <p className="text-sm font-medium">Cita sugerida</p>
                  <p className="mt-1 break-words text-sm">{d.attribution}</p>
                  <div className="mt-3">
                    <CopyCitation text={d.attribution} label={d.title} />
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>

        <section aria-labelledby="licencia" className="mt-12 space-y-4 leading-relaxed">
          <h2 id="licencia" className="text-2xl font-semibold tracking-tight">
            Qué puedes hacer con estos datos
          </h2>
          <p>
            Los archivos usan la licencia CC BY-SA 4.0. Puedes copiarlos, analizarlos y publicarlos, también con fines
            comerciales, si cumples tres cosas:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Citas «Fuente: MiApoyo.cl» y enlazas a la página de origen o a https://miapoyo.cl, junto con la fuente oficial.</li>
            <li>Indicas si cambiaste los datos.</li>
            <li>Compartes lo que derives con la misma licencia.</li>
          </ul>
          <p>
            Elegimos CompartirIgual porque los datos de base del INE se publican con CC BY-SA 4.0, y esa licencia exige
            lo mismo a las obras derivadas. El INE no respalda este análisis.
          </p>
          <p>
            <a href="/datos/LEEME.txt" className="underline underline-offset-4 hover:no-underline">
              Leer el LEEME.txt con la descripción de los archivos
            </a>
            {" "}o{" "}
            <Link href="/metodologia#licencia" className="underline underline-offset-4 hover:no-underline">
              ver la licencia en la metodología
            </Link>
            .
          </p>
        </section>
      </div>
    </>
  )
}

import Link from "next/link"
import { notFound } from "next/navigation"
import {
  careerCargos,
  careerDescription,
  careerFaq,
  careerGroups,
  careerPath,
  careerTips,
  careerTitle,
} from "@/components/careers/career-data"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { NoData, SourceNote } from "@/components/site/source-note"
import { careers, getCareer, isIndexable, isPublishable, lastUpdated, longDate } from "@/lib/data/official"
import {
  employedFor,
  employedSourceNote,
  formatSignedNumber,
  formatSignedPct,
  regionList,
  salaryCells,
  salarySourceNote,
} from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatNumber } from "@/lib/format"
import { programbiUrl } from "@/lib/programbi"
import { buildMetadata } from "@/lib/seo"
import { careerLd } from "@/lib/structured-data/carreras"

export function generateStaticParams() {
  return careers.map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: PageProps<"/carreras/[slug]">) {
  const { slug } = await params
  const career = getCareer(slug)
  if (!career) return {}
  return buildMetadata({
    title: careerTitle(career),
    description: careerDescription(careerCargos(career)),
    path: `/carreras/${career.slug}`,
    // Indexable solo si la publicación (≥ 2 cargos con dato publicable) lo permite.
    noindex: !isIndexable(`/carreras/${career.slug}`),
    ogKicker: "Carreras",
  })
}

const th = "px-4 py-3 font-medium"

export default async function CareerPage({ params }: PageProps<"/carreras/[slug]">) {
  const { slug } = await params
  const career = getCareer(slug)
  if (!career) notFound()

  const cargoItems = careerCargos(career)
  const groups = careerGroups(cargoItems)
  const national = salaryCells(groups[0]?.code ?? "total")
  const path = careerPath(career)
  const tips = careerTips(groups)
  const faq = careerFaq(career, cargoItems)
  const updated = lastUpdated(["/carreras"])
  const firstCargo = cargoItems[0]
  const programbiHref = career.programbiSlug
    ? programbiUrl("carreras", `/datos/carreras/${career.programbiSlug}`, career.programbiSlug)
    : null
  const tableRows = [{ slug: "nacional", name: "Chile" }, ...regionList.map((r) => ({ slug: r.slug, name: r.name }))]

  return (
    <>
      <JsonLd data={careerLd(career, faq)} />
      <PageHeader
        crumbs={[{ href: "/carreras", label: "Carreras" }]}
        title={`Trabajar de ${career.name} en Chile: cargos, sueldos por región y qué piden`}
        description={updated ? `Actualizado el ${longDate(updated)}.` : undefined}
      />
      <div className="container-page py-10">
        <section aria-labelledby="cargos">
          <h2 id="cargos" className="text-xl font-semibold">
            Cargos donde trabajan sus titulados
          </h2>
          {cargoItems.length === 0 ? (
            <p className="mt-3 text-muted-foreground">Todavía no tenemos cargos asociados a esta carrera.</p>
          ) : (
            <ul className="mt-4 divide-y border-y">
              {cargoItems.map((cargo) => {
                const p50 = salaryCells(cargo.dataGroup.code)?.p50 ?? null
                return (
                  <li key={cargo.slug}>
                    <Link
                      href={`/sueldos/${cargo.slug}`}
                      className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:bg-muted/30"
                    >
                      <span className="font-medium">Sueldo de {cargo.name.toLowerCase()}</span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {p50 !== null ? `Mediana del grupo ${formatCLPShort(p50)}` : <NoData />}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            No existe una tabla oficial que una carrera con cargos. Esta correspondencia es propia de MiApoyo y se
            explica en la{" "}
            <Link href="/metodologia#carreras" className="underline underline-offset-4 hover:text-foreground">
              metodología
            </Link>
            .
          </p>
        </section>

        {groups.length > 0 && (
          <section aria-labelledby="sueldos" className="mt-12">
            <h2 id="sueldos" className="text-xl font-semibold">
              Sueldo por región de esos cargos
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Mediana del sueldo líquido mensual. Es el dato del grupo ocupacional, no del cargo exacto.
            </p>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {groups.map((g) => (
                <li key={g.code}>
                  <span className="font-medium text-foreground">{g.name}</span> (CIUO {g.code}):{" "}
                  {g.cargos.map((c) => c.name).join(", ")}.
                </li>
              ))}
            </ul>
            <div className="mt-4 overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[480px] text-sm">
                <caption className="sr-only">Mediana del sueldo líquido mensual por región, para cada grupo ocupacional</caption>
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th scope="col" className={th}>
                      Región
                    </th>
                    {groups.map((g) => (
                      <th key={g.code} scope="col" className={`${th} text-right`}>
                        Grupo {g.code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {tableRows.map((r) => (
                    <tr key={r.slug} className="border-b last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        {r.name}
                      </th>
                      {groups.map((g) => {
                        const p50 = salaryCells(g.code, r.slug)?.p50
                        return (
                          <td key={g.code} className="px-4 py-3 text-right font-medium">
                            {p50 != null ? formatCLP(p50) : <NoData />}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {national && <SourceNote note={salarySourceNote(national.estimate, groups.length === 1)} className="mt-3" />}
          </section>
        )}

        {groups.length > 0 && (
          <section aria-labelledby="ocupados" className="mt-12">
            <h2 id="ocupados" className="text-xl font-semibold">
              Cuántas personas trabajan en esos grupos y cómo cambió en 12 meses
            </h2>
            <div className="mt-4 overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[480px] text-sm">
                <caption className="sr-only">Personas ocupadas por grupo ocupacional, total nacional</caption>
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th scope="col" className={th}>
                      Grupo ocupacional
                    </th>
                    <th scope="col" className={`${th} text-right`}>
                      Personas ocupadas
                    </th>
                    <th scope="col" className={`${th} text-right`}>
                      Cambio en 12 meses
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {groups.map((g) => {
                    const e = employedFor(g.code)
                    const ok = e && isPublishable(e.employed.quality)
                    return (
                      <tr key={g.code} className="border-b last:border-0">
                        <th scope="row" className="px-4 py-3 text-left font-normal">
                          {g.name}
                        </th>
                        <td className="px-4 py-3 text-right font-medium">{ok ? formatNumber(e.employed.value) : <NoData />}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          {ok && e.yearChange !== null && e.yearChangePct !== null ? (
                            `${formatSignedNumber(e.yearChange)} (${formatSignedPct(e.yearChangePct)})`
                          ) : (
                            <NoData />
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Total nacional. El cambio compara con el mismo trimestre del año anterior.{" "}
              <Link href="/datos/desempleo" className="underline underline-offset-4 hover:text-foreground">
                Ver el cambio por región
              </Link>
              .
            </p>
            <SourceNote note={employedSourceNote(groups[0].code)} className="mt-2" />
          </section>
        )}

        <section aria-labelledby="habilidades" className="mt-12 rounded-xl border border-dashed p-6">
          <h2 id="habilidades" className="text-xl font-semibold">
            Habilidades que piden los avisos: sin dato
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Esa información viene de SENCE SABE y aún no tenemos permiso para reutilizarla. No la reemplazamos con
            estimaciones.
          </p>
        </section>

        {path && (
          <section aria-labelledby="ruta" className="mt-12">
            <h2 id="ruta" className="text-xl font-semibold">
              Ruta de carrera: de {path.from.cargo.name.toLowerCase()} a {path.to.cargo.name.toLowerCase()}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Es un paso habitual dentro de esta carrera. Las medianas son las de cada grupo ocupacional, no las del
              cargo exacto.
            </p>
            <ol className="mt-4 grid gap-4 sm:grid-cols-2">
              {[
                { label: "Cargo de entrada", ...path.from },
                { label: "Cargo senior", ...path.to },
              ].map(({ label, cargo, p50 }) => (
                <li key={cargo.slug} className="rounded-xl border p-5">
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="mt-1 font-medium">
                    <Link href={`/sueldos/${cargo.slug}`} className="underline-offset-4 hover:underline">
                      {cargo.name}
                    </Link>
                  </p>
                  <p className="mt-3 text-2xl font-semibold tabular-nums">{formatCLP(p50)}</p>
                  <p className="text-xs text-muted-foreground">Mediana líquida mensual, {cargo.dataGroup.name.toLowerCase()}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section aria-labelledby="postular" className="mt-12">
          <h2 id="postular" className="text-xl font-semibold">
            Cómo postular a estos cargos
          </h2>
          <ul className="mt-4 space-y-3 text-sm">
            {tips.map((t) => (
              <li key={t.code} className="max-w-2xl">
                <span className="font-medium">{t.name}.</span> {t.text}
              </li>
            ))}
          </ul>
          <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
            Antes de enviar, ajusta el título del currículum al nombre del cargo del aviso y revisa que cada logro tenga
            un número.
          </p>
          <ul className="mt-4 flex flex-col gap-1 text-sm sm:flex-row sm:gap-6">
            <li>
              <Link
                href="/guias/como-hacer-un-curriculum"
                className="inline-flex min-h-10 items-center underline underline-offset-4 hover:no-underline"
              >
                Cómo hacer un currículum
              </Link>
            </li>
            <li>
              <Link
                href="/guias/entrevista-de-trabajo"
                className="inline-flex min-h-10 items-center underline underline-offset-4 hover:no-underline"
              >
                Prepara la entrevista de trabajo
              </Link>
            </li>
            {firstCargo && (
              <li>
                <Link
                  href={`/curriculum?cargo=${firstCargo.slug}`}
                  className="inline-flex min-h-10 items-center underline underline-offset-4 hover:no-underline"
                >
                  Revisa tu currículum para {firstCargo.name.toLowerCase()}
                </Link>
              </li>
            )}
          </ul>
        </section>

        {faq.length > 0 && (
          <section aria-labelledby="faq" className="mt-12">
            <h2 id="faq" className="text-xl font-semibold">
              Preguntas frecuentes
            </h2>
            <dl className="mt-4 space-y-6">
              {faq.map((f) => (
                <div key={f.question} className="max-w-2xl">
                  <dt className="font-medium">{f.question}</dt>
                  <dd className="mt-2 text-sm text-muted-foreground">{f.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section aria-labelledby="mifuturo" className="mt-12 rounded-xl border border-dashed p-6">
          <h2 id="mifuturo" className="text-xl font-semibold">
            Empleabilidad e ingreso por carrera: sin dato
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Esos indicadores vienen de mifuturo.cl y aún no tenemos permiso para reutilizarlos.
          </p>
          {programbiHref && (
            <a
              href={programbiHref}
              target="_blank"
              rel="noopener"
              data-track="click_programbi"
              data-section="carreras"
              className="mt-4 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4 hover:no-underline"
            >
              Arancel y empleabilidad por institución
              <span className="sr-only"> (abre ProgramBI en una pestaña nueva)</span>
            </a>
          )}
        </section>

        <p className="mt-12 border-t pt-8 text-sm text-muted-foreground">
          Mira también el{" "}
          <Link href="/datos/desempleo" className="text-foreground underline underline-offset-4 hover:no-underline">
            desempleo por región y ocupación
          </Link>
          .
        </p>
      </div>
    </>
  )
}

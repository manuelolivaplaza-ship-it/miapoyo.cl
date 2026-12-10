import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  BriefcaseIcon,
  FileTextIcon,
  GraduationCapIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"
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
import { CvFrame } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { careers, getCareer, isPublishable, lastUpdated, longDate } from "@/lib/data/official"
import {
  employedFor,
  employedSourceNote,
  formatSignedNumber,
  formatSignedPct,
} from "@/lib/data/views"
import { formatNumber } from "@/lib/format"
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
    noindex: true,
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
  const path = careerPath(career)
  const tips = careerTips(groups)
  const faq = careerFaq(career, cargoItems)
  const updated = lastUpdated(["/carreras"])
  const firstCargo = cargoItems[0]
  const programbiHref = career.programbiSlug
    ? `https://www.programbi.com/datos/carreras/${career.programbiSlug}`
    : null

  return (
    <>
      <JsonLd data={careerLd(career, faq)} />

      {/* Cabecera editorial */}
      <section
        aria-labelledby="carrera-titulo"
        data-hero-wash className="border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-10 pb-12 sm:pt-14 sm:pb-14 lg:pt-16 lg:pb-16"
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
                <span>{career.name}</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-end gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-12">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <GraduationCapIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>Salidas laborales y campo ocupacional</span>
              </div>

              <h1
                id="carrera-titulo"
                className="display mt-4 text-[clamp(2.25rem,5.6vw,3.95rem)] leading-[0.98] tracking-[-0.025em] text-foreground"
              >
                Trabajar de {career.name} en Chile: cargos y qué piden
              </h1>

              {updated && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Actualizado el {longDate(updated)}. Correspondencia propia entre carrera, cargos y grupos ocupacionales del INE.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white shadow-[0_24px_55px_-28px_rgb(0_0_0/0.55)] sm:p-6">
              <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                Resumen ocupacional
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-neutral-400">Cargos asociados</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{cargoItems.length}</dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400">
                    En {groups.length} {groups.length === 1 ? "grupo CIUO" : "grupos CIUO"}
                  </dd>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <dt className="text-xs text-neutral-400">Empleabilidad e ingresos</dt>
                  <dd className="mt-1.5 text-sm font-medium text-neutral-100">
                    {programbiHref ? (
                      <a
                        href={programbiHref}
                        target="_blank"
                        rel="noopener"
                        data-track="click_programbi"
                        data-section="carreras"
                        className="inline-flex items-center gap-1 underline decoration-white/35 underline-offset-4 hover:decoration-white"
                      >
                        Ver ficha en ProgramBI
                        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      "Según grupos CIUO"
                    )}
                  </dd>
                  <dd className="mt-1 text-[0.6875rem] text-neutral-400">
                    Datos institucionales Mi Futuro
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        <section aria-labelledby="cargos" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <BriefcaseIcon className="size-3.5" aria-hidden="true" />
            <span>Campo laboral</span>
          </div>
          <h2 id="cargos" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cargos donde trabajan sus titulados
          </h2>
          {cargoItems.length === 0 ? (
            <p className="mt-3 text-muted-foreground">Todavía no tenemos cargos asociados a esta carrera.</p>
          ) : (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cargoItems.map((cargo) => (
                <li key={cargo.slug}>
                  <div className="flex h-full flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/45 hover:bg-[#FAFAFA]">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        <Link
                          href={`/sueldos/grupo/${cargo.dataGroup.code}`}
                          className="underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                        >
                          Grupo {cargo.dataGroup.name} (CIUO {cargo.dataGroup.code})
                        </Link>
                      </p>
                      <p className="mt-1.5 text-base font-semibold tracking-tight text-foreground">
                        <Link href={`/sueldos/${cargo.slug}`} className="hover:underline underline-offset-4">
                          {cargo.name}
                        </Link>
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3 text-sm">
                      <Link
                        href={`/sueldos/${cargo.slug}`}
                        className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        Ver perfil del cargo
                      </Link>
                      <ArrowUpRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted-foreground">
            No existe una tabla oficial que una carrera con cargos. Esta correspondencia es propia de MiApoyo y se
            explica en la{" "}
            <Link href="/metodologia#carreras" className="text-foreground underline underline-offset-4 hover:no-underline">
              metodología
            </Link>
            .
          </p>
        </section>

        {path && (
          <section aria-labelledby="ruta" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <TrendingUpIcon className="size-3.5" aria-hidden="true" />
              <span>Progresión habitual</span>
            </div>
            <h2 id="ruta" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Ruta de carrera: de {path.from.cargo.name.toLowerCase()} a {path.to.cargo.name.toLowerCase()}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Es un paso habitual dentro de esta carrera. Puedes revisar las tareas y el grupo ocupacional de cada cargo en su ficha.
            </p>

            <div className="mt-6 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr]">
              {[
                { step: "01", label: "Cargo de entrada", ...path.from },
                { step: "02", label: "Cargo senior", ...path.to },
              ].map(({ step, label, cargo }, idx) => (
                <div key={cargo.slug} className="contents">
                  <div className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">{label}</span>
                        <span className="rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                          Paso {step}
                        </span>
                      </div>
                      <p className="mt-2 text-lg font-semibold tracking-tight text-foreground">
                        <Link href={`/sueldos/${cargo.slug}`} className="underline-offset-4 hover:underline">
                          {cargo.name}
                        </Link>
                      </p>
                    </div>
                    <div className="mt-5 border-t border-black/[0.07] pt-3">
                      <p className="text-xs text-muted-foreground">
                        Grupo:{" "}
                        <Link
                          href={`/sueldos/grupo/${cargo.dataGroup.code}`}
                          className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                        >
                          {cargo.dataGroup.name} (CIUO {cargo.dataGroup.code})
                        </Link>
                      </p>
                    </div>
                  </div>
                  {idx === 0 && (
                    <div className="flex items-center justify-center py-1 lg:px-1" aria-hidden="true">
                      <span className="inline-flex size-10 items-center justify-center rounded-full border border-black/[0.1] bg-background text-foreground">
                        <ArrowRightIcon className="size-4 rotate-90 lg:rotate-0" />
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {groups.length > 0 && (
          <section aria-labelledby="grupos-asociados" className="p-4 py-10 md:p-8 md:py-14">
            <h2 id="grupos-asociados" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Grupos ocupacionales donde se insertan
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              El INE mide los sueldos e indicadores laborales por gran grupo ocupacional CIUO, no por carrera. Consulta cada grupo oficial o revisa las cifras institucionales de la carrera en ProgramBI.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
              {groups.map((g) => (
                <li key={g.code} className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3 py-2">
                  <Link
                    href={`/sueldos/grupo/${g.code}`}
                    className="font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                  >
                    {g.name} (CIUO {g.code})
                  </Link>
                  : {g.cargos.map((c) => c.name).join(", ")}.
                </li>
              ))}
            </ul>
            {programbiHref && (
              <div className="mt-5">
                <a
                  href={programbiHref}
                  target="_blank"
                  rel="noopener"
                  data-track="click_programbi"
                  data-section="carreras"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-black/25"
                >
                  <span>Ver empleabilidad e ingresos de {career.name} en ProgramBI</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </section>
        )}

        {groups.length > 0 && (
          <section aria-labelledby="ocupados" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <UsersIcon className="size-3.5" aria-hidden="true" />
              <span>Ocupación nacional</span>
            </div>
            <h2 id="ocupados" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Cuántas personas trabajan en esos grupos y cómo cambió en 12 meses
            </h2>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-black/[0.09]">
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
                      <tr key={g.code} className="border-b last:border-0 hover:bg-muted/20">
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
              <Link href="/datos/desempleo" className="text-foreground underline underline-offset-4 hover:no-underline">
                Ver el cambio por región
              </Link>
              .
            </p>
            <SourceNote note={employedSourceNote(groups[0].code)} className="mt-2" />
          </section>
        )}

        <section aria-labelledby="postular" className="p-4 py-10 md:p-8 md:py-14">
          <h2 id="postular" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Cómo postular a estos cargos
          </h2>
          {tips.length > 0 && (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {tips.map((t) => (
                <li key={t.code} className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5 text-sm leading-relaxed">
                  <p className="font-semibold text-foreground">{t.name}</p>
                  <p className="mt-1.5 text-muted-foreground">{t.text}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Antes de enviar, ajusta el título del currículum al nombre del cargo del aviso y revisa que cada logro tenga
            un número.
          </p>
          <ul className="mt-5 flex flex-wrap gap-2.5 text-sm">
            <li>
              <Link
                href="/guias/como-hacer-un-curriculum"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
              >
                <BookOpenIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Cómo hacer un currículum</span>
              </Link>
            </li>
            <li>
              <Link
                href="/guias/entrevista-de-trabajo"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
              >
                <BookOpenIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Prepara la entrevista de trabajo</span>
              </Link>
            </li>
            {firstCargo && (
              <li>
                <Link
                  href={`/curriculum?cargo=${firstCargo.slug}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-foreground px-4 font-medium text-background transition-colors hover:bg-foreground/85"
                >
                  <FileTextIcon className="size-3.5" aria-hidden="true" />
                  <span>Revisa tu currículum para {firstCargo.name.toLowerCase()}</span>
                </Link>
              </li>
            )}
          </ul>
        </section>

        {faq.length > 0 && (
          <section aria-labelledby="faq" className="p-4 py-10 md:p-8 md:py-14">
            <h2 id="faq" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Preguntas frecuentes
            </h2>
            <dl className="mt-5 divide-y divide-black/[0.08] border-y border-black/[0.08]">
              {faq.map((f) => (
                <div key={f.question} className="py-5">
                  <dt className="font-semibold text-foreground">{f.question}</dt>
                  <dd className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{f.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section aria-label="Nota metodológica sobre fuentes de educación superior" className="p-4 py-8 md:p-8 md:py-10">
          <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            <p>
              Nota metodológica: los aranceles y la empleabilidad por institución corresponden a fuentes externas de educación superior (mifuturo.cl) y la demanda de habilidades en avisos proviene de SENCE SABE; MiApoyo no los reproduce hasta contar con autorización expresa.
              {programbiHref && (
                <>
                  {" "}
                  Puedes consultar la referencia institucional en{" "}
                  <a
                    href={programbiHref}
                    target="_blank"
                    rel="noopener"
                    data-track="click_programbi"
                    data-section="carreras"
                    className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                  >
                    Arancel y empleabilidad por institución
                    <span className="sr-only"> (abre ProgramBI en una pestaña nueva)</span>
                  </a>
                  .
                </>
              )}
            </p>
            <p className="mt-2">
              Mira también el{" "}
              <Link href="/datos/desempleo" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
                desempleo por región y ocupación
              </Link>
              .
            </p>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AwardIcon,
  BookOpenIcon,
  BriefcaseIcon,
  Building2Icon,
  FileTextIcon,
  GraduationCapIcon,
  MapPinIcon,
  SparklesIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  cargoPrimarySueldoHref,
  careerCargos,
  careerDescription,
  careerFaq,
  careerGroups,
  careerPath,
  careerPrimaryJobsLink,
  careerRankingsFor,
  careerTips,
  careerTitle,
  careerTopDemandRegion,
  isEmpleosCargoFacetIndexable,
  relatedIndexableCareers,
  siesSourceNote,
} from "@/components/careers/career-data"
import { CourseLink } from "@/components/site/course-link"
import { CvFrame } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { loadCachedCarrerasState } from "../_cache"
import {
  matchCareerActiveJobs,
  matchCareerCourses,
  matchCareerEneOccupied,
  matchCareerToSies,
  summarizeCareerSies,
} from "@/lib/data/carreras-sies"
import {
  careers,
  getCareer,
  isPublishable,
  lastUpdated,
  longDate,
  siesDataset,
} from "@/lib/data/official"
import {
  employedFor,
  employedSourceNote,
  formatSignedNumber,
  formatSignedPct,
} from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatNumber, formatRate } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import { careerLd } from "@/lib/structured-data/carreras"

export function generateStaticParams() {
  return careers.map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: PageProps<"/carreras/[slug]">) {
  const { slug } = await params
  const career = getCareer(slug)
  if (!career) return {}
  const cargoItems = careerCargos(career)
  const siesCareer = matchCareerToSies(career)
  const summary = summarizeCareerSies(siesCareer)
  const { careerIndexableBySlug } = await loadCachedCarrerasState()
  return buildMetadata({
    title: careerTitle(career),
    description: careerDescription(cargoItems, career, summary),
    path: `/carreras/${career.slug}`,
    noindex: !careerIndexableBySlug[career.slug],
    ogKicker: "Carreras",
  })
}

const th = "px-4 py-3 font-medium"

function formatSemesters(val: number | null): string | null {
  if (val === null) return null
  return `${val.toFixed(1).replace(".", ",")} sem.`
}

export default async function CareerPage({ params }: PageProps<"/carreras/[slug]">) {
  const { slug } = await params
  const career = getCareer(slug)
  if (!career) notFound()

  const cargoItems = careerCargos(career)
  const groups = careerGroups(cargoItems)
  const path = careerPath(career)
  const tips = careerTips(groups)

  const siesCareer = matchCareerToSies(career)
  const summary = summarizeCareerSies(siesCareer)
  const siesNote = siesSourceNote()
  const activeJobs = matchCareerActiveJobs(career)
  const jobsLink = careerPrimaryJobsLink(career, cargoItems)
  const matchedCourses = matchCareerCourses(career)
  const eneMatch = matchCareerEneOccupied(career)
  const topRegion = careerTopDemandRegion(groups)
  const { rankings, careerIndexableBySlug } = await loadCachedCarrerasState()
  const careerRankings = careerRankingsFor(career.slug, rankings)
  const relatedCareers = relatedIndexableCareers(
    career,
    careers,
    4,
    (cSlug) => Boolean(careerIndexableBySlug[cSlug]),
  )

  const faq = careerFaq(career, cargoItems, summary, activeJobs.count)
  const updated = lastUpdated(["/carreras"]) ?? siesDataset.downloadedAt
  const firstCargo = cargoItems[0]
  const programbiHref = career.programbiSlug
    ? `https://www.programbi.com/datos/carreras/${career.programbiSlug}`
    : null

  const tuition = siesCareer?.tuition2026 ?? siesCareer?.byInstitutionType[0]?.tuition2026 ?? null
  const analysisParagraphs = career.analysisText
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const siesInstitutions = siesCareer?.institutions ?? []
  const description = careerDescription(cargoItems, career, summary)

  return (
    <>
      <JsonLd
        data={careerLd(career, faq, {
          description,
          summary,
          sourceUrl: siesNote.sourceUrl,
        })}
      />

      {/* Cabecera editorial */}
      <section
        aria-labelledby="carrera-titulo"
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
                <span>{career.name}</span>
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid items-end gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-12">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <GraduationCapIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>{career.siesArea ? `${career.siesArea} · SIES ${siesDataset.edition}` : `Salidas laborales · SIES ${siesDataset.edition}`}</span>
              </div>

              <h1
                id="carrera-titulo"
                className="display mt-4 text-[clamp(2.25rem,5.6vw,3.95rem)] leading-[0.98] tracking-[-0.025em] text-foreground"
              >
                {career.name} en Chile: empleabilidad, ingresos y campo laboral
              </h1>

              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Fuente: SIES {siesDataset.edition} (mifuturo.cl, Mineduc), aranceles {siesDataset.tuitionEdition} y pesos de{" "}
                {siesDataset.pricesMonthLabel}. Revisado el {longDate(siesDataset.downloadedAt)} (actualizado el{" "}
                {longDate(updated)}).
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white shadow-[0_24px_55px_-28px_rgb(0_0_0/0.55)] sm:p-6">
              <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                Resumen SIES {siesDataset.edition} y MiApoyo
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-neutral-400">Empleabilidad 1.er año</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">
                    {summary?.employability1yPct != null ? formatRate(summary.employability1yPct) : "Sin dato"}
                  </dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400 tabular-nums">
                    {summary?.employability2yPct != null
                      ? `2.º año: ${formatRate(summary.employability2yPct)}`
                      : "Dato oficial SIES"}
                  </dd>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <dt className="text-xs text-neutral-400">Ingreso bruto 4.º año</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">
                    {summary?.income4yClp != null ? formatCLPShort(summary.income4yClp) : "Sin dato"}
                  </dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400 tabular-nums">
                    {summary?.income1yClp != null
                      ? `1.er año: ${formatCLPShort(summary.income1yClp)} · sept. 2026`
                      : `Pesos de ${siesDataset.pricesMonthLabel}`}
                  </dd>
                </div>
                <div className="border-t border-white/12 pt-3">
                  <dt className="text-xs text-neutral-400">Arancel anual mediano</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums">
                    {summary?.tuitionMedian2026Clp != null ? formatCLP(summary.tuitionMedian2026Clp) : "Sin dato"}
                  </dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400">
                    Edición {siesDataset.tuitionEdition}
                  </dd>
                </div>
                <div className="border-t border-l border-white/12 pt-3 pl-4">
                  <dt className="text-xs text-neutral-400">Avisos activos Chile</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums">
                    {formatNumber(activeJobs.count)}
                  </dd>
                  <dd className="mt-0.5 text-[0.6875rem] text-neutral-400">
                    En {cargoItems.length} {cargoItems.length === 1 ? "cargo asociado" : "cargos asociados"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        {/* 1. Cifras oficiales SIES 2026-2027 por tipo de institución */}
        {siesCareer && siesCareer.byInstitutionType.length > 0 && (
          <section aria-labelledby="sies-cifras" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <GraduationCapIcon className="size-3.5" aria-hidden="true" />
              <span>Indicadores oficiales SIES {siesDataset.edition}</span>
            </div>
            <h2 id="sies-cifras" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Empleabilidad, ingresos, duración y arancel por tipo de institución
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Cifras agregadas de mifuturo.cl (Mineduc) en pesos brutos mensuales de {siesDataset.pricesMonthLabel}.
              {tuition?.minClp != null && tuition?.maxClp != null
                ? ` Arancel anual ${siesDataset.tuitionEdition}: mediana ${tuition.medianClp != null ? formatCLP(tuition.medianClp) : "sin dato"} (rango de ${formatCLP(tuition.minClp)} a ${formatCLP(tuition.maxClp)}).`
                : ""}
            </p>

            <div className="mt-5 overflow-x-auto rounded-2xl border border-black/[0.09]">
              <table className="w-full min-w-[780px] text-sm">
                <caption className="sr-only">
                  Indicadores SIES {siesDataset.edition} de {career.name} por tipo de institución
                </caption>
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th scope="col" className={th}>Tipo</th>
                    <th scope="col" className={`${th} text-right`}>Emp. 1.er año</th>
                    <th scope="col" className={`${th} text-right`}>Emp. 2.º año</th>
                    <th scope="col" className={`${th} text-right`}>Ing. 1.er año</th>
                    <th scope="col" className={`${th} text-right`}>Ing. 4.º año</th>
                    <th scope="col" className={`${th} text-right`}>Duración formal / real</th>
                    <th scope="col" className={`${th} text-right`}>Arancel mediano</th>
                    <th scope="col" className={`${th} text-right`}>Retención 1.er año</th>
                    <th scope="col" className={`${th} text-right`}>Titulados 2025</th>
                    <th scope="col" className={`${th} text-right`}>Matrícula 2026</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {siesCareer.byInstitutionType.map((row) => {
                    const rowTuition = row.tuition2026?.medianClp ?? null
                    const formal = formatSemesters(row.formalDurationSemesters)
                    const real = formatSemesters(row.realDurationSemesters)
                    return (
                      <tr key={row.institutionType} className="border-b last:border-0 hover:bg-muted/20">
                        <th scope="row" className="px-4 py-3 text-left font-medium text-foreground">
                          {row.institutionTypeLabel}
                        </th>
                        <td className="px-4 py-3 text-right">
                          {row.employability1y != null ? formatRate(row.employability1y * 100) : <NoData label="Sin dato" />}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.employability2y != null ? formatRate(row.employability2y * 100) : <NoData label="Sin dato" />}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.incomeAvgGrossMonthlyClp.year1 != null ? (
                            formatCLP(row.incomeAvgGrossMonthlyClp.year1)
                          ) : (
                            <NoData label="Sin dato" />
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {row.incomeAvgGrossMonthlyClp.year4 != null ? (
                            formatCLP(row.incomeAvgGrossMonthlyClp.year4)
                          ) : (
                            <NoData label="Sin dato" />
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          {formal || real ? `${formal ?? "s/d"} / ${real ?? "s/d"}` : <NoData label="Sin dato" />}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {rowTuition != null ? formatCLP(rowTuition) : <NoData label="Sin dato" />}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.retention1yCohort2024 != null ? (
                            formatRate(row.retention1yCohort2024 * 100)
                          ) : (
                            <NoData label="Sin dato" />
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.graduates2025.total != null ? (
                            formatNumber(row.graduates2025.total)
                          ) : (
                            <NoData label="Sin dato" />
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.enrollmentTotal2026.total != null ? (
                            formatNumber(row.enrollmentTotal2026.total)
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

            {tuition && (tuition.minClp != null || tuition.maxClp != null) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 tabular-nums">
                  <p className="text-xs text-muted-foreground">Arancel anual mediano ({tuition.edition})</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">
                    {tuition.medianClp != null ? formatCLP(tuition.medianClp) : <NoData label="Sin dato" />}
                  </p>
                </div>
                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 tabular-nums">
                  <p className="text-xs text-muted-foreground">Arancel mínimo observado</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">
                    {tuition.minClp != null ? formatCLP(tuition.minClp) : <NoData label="Sin dato" />}
                  </p>
                </div>
                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 tabular-nums">
                  <p className="text-xs text-muted-foreground">Arancel máximo observado</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">
                    {tuition.maxClp != null ? formatCLP(tuition.maxClp) : <NoData label="Sin dato" />}
                  </p>
                </div>
              </div>
            )}

            <SourceNote note={siesNote} className="mt-4" />
          </section>
        )}

        {/* 2. Análisis editorial original */}
        <section aria-labelledby="analisis-carrera" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            <FileTextIcon className="size-3.5" aria-hidden="true" />
            <span>Lectura de mercado</span>
          </div>
          <h2 id="analisis-carrera" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Qué dicen los números sobre estudiar {career.name}
          </h2>
          <div className="mt-4 max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {analysisParagraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
          {career.mappingNote && (
            <p className="mt-4 max-w-3xl rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              Criterio de correspondencia ({career.mappingConfidence}): {career.mappingNote}
            </p>
          )}
        </section>

        {/* 3. Campo laboral y avisos activos en MiApoyo */}
        <section aria-labelledby="cargos" className="p-4 py-10 md:p-8 md:py-14">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <BriefcaseIcon className="size-3.5" aria-hidden="true" />
                <span>Campo laboral y demanda activa</span>
              </div>
              <h2 id="cargos" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Cargos donde trabajan sus titulados
              </h2>
            </div>

            <Link
              href={jobsLink.href}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-foreground/40"
            >
              <span>{jobsLink.label}</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 tabular-nums">
              <p className="text-xs text-muted-foreground">Ofertas activas en MiApoyo (Chile)</p>
              <p className="mt-1 text-lg font-semibold text-foreground">{formatNumber(activeJobs.count)} avisos</p>
            </div>
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 tabular-nums">
              <p className="text-xs text-muted-foreground">Ocupados INE ENE en sus grupos</p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {eneMatch.totalEmployed > 0 ? formatNumber(eneMatch.totalEmployed) : <NoData label="Sin dato" />}
              </p>
            </div>
            <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 tabular-nums">
              <p className="text-xs text-muted-foreground">Región con mayor ocupación ENE</p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {topRegion ? (
                  topRegion.href ? (
                    <Link href={topRegion.href} className="underline decoration-border underline-offset-4 hover:decoration-foreground">
                      {topRegion.regionName} ({formatNumber(topRegion.employed)})
                    </Link>
                  ) : (
                    `${topRegion.regionName} (${formatNumber(topRegion.employed)})`
                  )
                ) : (
                  <NoData label="Sin dato" />
                )}
              </p>
            </div>
          </div>

          {cargoItems.length === 0 ? (
            <p className="mt-4 text-muted-foreground">Todavía no tenemos cargos asociados a esta carrera.</p>
          ) : (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cargoItems.map((cargo) => {
                const primarySueldo = cargoPrimarySueldoHref(cargo)
                const jobsFacet = isEmpleosCargoFacetIndexable(cargo.slug)
                return (
                  <li key={cargo.slug}>
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/45 hover:bg-[#FAFAFA]">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          <Link
                            href={`/sueldos/grupo/${cargo.dataGroup.code}`}
                            className="underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                          >
                            {cargo.dataGroup.name} (CIUO {cargo.dataGroup.code})
                          </Link>
                        </p>
                        <p className="mt-1.5 text-base font-semibold tracking-tight text-foreground">
                          <Link href={primarySueldo.href} className="hover:underline underline-offset-4">
                            {cargo.name}
                          </Link>
                        </p>
                        {jobsFacet.count > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                            {formatNumber(jobsFacet.count)} {jobsFacet.count === 1 ? "aviso activo" : "avisos activos"} en Chile
                          </p>
                        )}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3 text-xs">
                        <Link
                          href={primarySueldo.href}
                          className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                        >
                          {primarySueldo.isCargoPage ? "Ver sueldo del cargo" : `Ver sueldos CIUO ${cargo.dataGroup.code}`}
                          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                        </Link>
                        {jobsFacet.indexable && (
                          <Link
                            href={`/empleos/${cargo.slug}`}
                            className="font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                          >
                            Ver empleos ({jobsFacet.count})
                          </Link>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted-foreground">
            No existe una tabla oficial que una carrera con cargos. Esta correspondencia es propia de MiApoyo y se explica en la{" "}
            <Link href="/metodologia#carreras" className="text-foreground underline underline-offset-4 hover:no-underline">
              metodología
            </Link>
            .
          </p>
        </section>

        {/* 4. Instituciones en SIES */}
        {siesInstitutions.length > 0 && (
          <section aria-labelledby="instituciones-sies" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <Building2Icon className="size-3.5" aria-hidden="true" />
              <span>Oferta por institución</span>
            </div>
            <h2 id="instituciones-sies" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Instituciones que dictan {career.name} ({siesInstitutions.length})
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Detalle oficial por institución según SIES {siesDataset.edition}: acreditación, empleabilidad, tramo de ingreso al 4.º año y retención de primer año.
            </p>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-black/[0.09]">
              <table className="w-full min-w-[720px] text-sm">
                <caption className="sr-only">Instituciones que imparten {career.name} en Chile</caption>
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th scope="col" className={th}>Institución</th>
                    <th scope="col" className={th}>Acreditación</th>
                    <th scope="col" className={`${th} text-right`}>Emp. 1.er año</th>
                    <th scope="col" className={th}>Tramo ingreso 4.º año</th>
                    <th scope="col" className={`${th} text-right`}>Retención 1.er año</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {siesInstitutions.map((inst, idx) => (
                    <tr
                      key={`${inst.institutionCode}-${inst.programTitle}-${idx}`}
                      className="border-b last:border-0 hover:bg-muted/20"
                    >
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <span className="font-medium text-foreground">{inst.institutionName}</span>
                        <span className="block text-xs text-muted-foreground">
                          {inst.institutionTypeLabel} · {inst.programTitle}
                        </span>
                      </th>
                      <td className="px-4 py-3 text-muted-foreground">
                        {inst.accreditation ? (
                          <span>
                            {inst.accreditation}
                            {inst.accreditationStatus ? ` (${inst.accreditationStatus})` : ""}
                          </span>
                        ) : (
                          <NoData label="Sin dato" />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {inst.employability1y != null ? formatRate(inst.employability1y * 100) : <NoData label="Sin dato" />}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {inst.income4yBracket?.label ?? <NoData label="Sin dato" />}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {inst.retention1y != null ? formatRate(inst.retention1y * 100) : <NoData label="Sin dato" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SourceNote note={siesNote} className="mt-3" />
          </section>
        )}

        {/* 5. Progresión habitual */}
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
              Es un paso habitual dentro de esta carrera. Puedes revisar las referencias salariales del grupo ocupacional de cada cargo.
            </p>

            <div className="mt-6 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr]">
              {[
                { step: "01", label: "Cargo de entrada", ...path.from },
                { step: "02", label: "Cargo senior", ...path.to },
              ].map(({ step, label, cargo }, idx) => {
                const sueldoHref = cargoPrimarySueldoHref(cargo).href
                return (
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
                          <Link href={sueldoHref} className="underline-offset-4 hover:underline">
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
                )
              })}
            </div>
          </section>
        )}

        {/* 6. Grupos ocupacionales y ENE */}
        {groups.length > 0 && (
          <section aria-labelledby="ocupados" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <UsersIcon className="size-3.5" aria-hidden="true" />
              <span>Ocupación nacional INE ENE</span>
            </div>
            <h2 id="ocupados" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Grupos ocupacionales donde se insertan y su tamaño en Chile
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              El INE mide los sueldos líquidos y la ocupación por gran grupo CIUO. Revisa cada grupo oficial o consulta la variación en 12 meses.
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
            <div className="mt-5 overflow-x-auto rounded-2xl border border-black/[0.09]">
              <table className="w-full min-w-[480px] text-sm">
                <caption className="sr-only">Personas ocupadas por grupo ocupacional, total nacional</caption>
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th scope="col" className={th}>Grupo ocupacional</th>
                    <th scope="col" className={`${th} text-right`}>Personas ocupadas</th>
                    <th scope="col" className={`${th} text-right`}>Cambio en 12 meses</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {groups.map((g) => {
                    const e = employedFor(g.code)
                    const ok = e && isPublishable(e.employed.quality)
                    return (
                      <tr key={g.code} className="border-b last:border-0 hover:bg-muted/20">
                        <th scope="row" className="px-4 py-3 text-left font-normal">
                          <Link href={`/sueldos/grupo/${g.code}`} className="underline decoration-border underline-offset-4 hover:decoration-foreground">
                            {g.name}
                          </Link>
                        </th>
                        <td className="px-4 py-3 text-right font-medium">
                          {ok ? formatNumber(e.employed.value) : <NoData />}
                        </td>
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
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>Total nacional frente al mismo trimestre del año anterior.</span>
              {topRegion && (
                <span className="inline-flex items-center gap-1">
                  <MapPinIcon className="size-3.5 text-foreground" aria-hidden="true" />
                  Mayor ocupación en {topRegion.regionName} ({formatNumber(topRegion.employed)}).
                </span>
              )}
              <Link href="/datos/desempleo" className="text-foreground underline underline-offset-4 hover:no-underline">
                Ver desempleo y empleo por región
              </Link>
            </p>
            <SourceNote note={employedSourceNote(groups[0].code)} className="mt-2" />
          </section>
        )}

        {/* 7. Cursos ProgramBI relacionados (solo si hay match en data/programbi/cursos.ts) */}
        {(matchedCourses.length > 0 || programbiHref) && (
          <section aria-labelledby="cursos-programbi" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <SparklesIcon className="size-3.5" aria-hidden="true" />
              <span>Habilidades y formación ProgramBI</span>
            </div>
            <h2 id="cursos-programbi" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Cursos de ProgramBI recomendados para {career.name}
            </h2>
            {matchedCourses.length > 0 && (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {matchedCourses.map((course) => (
                  <li key={course.id} className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase">{course.skill}</p>
                      <h3 className="mt-1 text-base font-semibold text-foreground">{course.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{course.useCase}</p>
                    </div>
                    <div className="mt-4 border-t border-black/[0.07] pt-3 text-xs">
                      <CourseLink courseId={course.id} section="carreras" className="font-semibold text-foreground">
                        Ver curso {course.title} en ProgramBI
                      </CourseLink>
                    </div>
                  </li>
                ))}
              </ul>
            )}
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
                  <span>Ver ficha institucional de {career.name} en ProgramBI</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </section>
        )}

        {/* 8. Rankings A5 donde aparece esta carrera */}
        {careerRankings.length > 0 && (
          <section aria-labelledby="rankings-carrera" className="p-4 py-10 md:p-8 md:py-14">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <AwardIcon className="size-3.5" aria-hidden="true" />
              <span>Rankings donde aparece</span>
            </div>
            <h2 id="rankings-carrera" className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Posición de {career.name} en los rankings nacionales
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {careerRankings.map(({ ranking, item }) => (
                <li key={ranking.slug}>
                  <Link
                    href={`/carreras/rankings/${ranking.slug}`}
                    className="flex h-full items-center justify-between gap-3 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-4 transition-colors hover:border-foreground/45 hover:bg-background"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">{ranking.metricLabel}</p>
                      <p className="mt-1 text-sm font-semibold text-foreground">{ranking.title}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-foreground px-3 py-1 text-xs font-bold text-background tabular-nums">
                      #{item.rank}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 9. Cómo postular y guías */}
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
            Antes de enviar, ajusta el título del currículum al nombre del cargo del aviso y revisa que cada logro tenga un número.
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
            <li>
              <Link
                href="/guias/que-estudiar"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-background px-4 font-medium text-foreground transition-colors hover:border-black/25"
              >
                <BookOpenIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Guía Qué estudiar</span>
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

        {/* 10. Carreras relacionadas (solo fichas indexables) */}
        {relatedCareers.length > 0 && (
          <section aria-labelledby="carreras-relacionadas" className="p-4 py-10 md:p-8 md:py-14">
            <h2 id="carreras-relacionadas" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Otras carreras afines en Chile
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {relatedCareers.map((other) => (
                <li key={other.slug}>
                  <Link
                    href={`/carreras/${other.slug}`}
                    className="flex h-full items-center justify-between gap-2 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-4 text-sm font-semibold text-foreground transition-colors hover:border-foreground/45 hover:bg-background"
                  >
                    <span className="truncate">{other.name}</span>
                    <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 11. Preguntas frecuentes */}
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

        {/* 12. Nota metodológica */}
        <section aria-label="Nota metodológica sobre fuentes de educación superior" className="p-4 py-8 md:p-8 md:py-10">
          <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            <p>
              Nota metodológica: las cifras de empleabilidad, ingresos brutos (pesos de {siesDataset.pricesMonthLabel}), duración, matrícula y titulación corresponden al Servicio de Información de Educación Superior (SIES, mifuturo.cl, Mineduc), edición {siesDataset.edition}, y los aranceles anuales a la edición {siesDataset.tuitionEdition}, revisados el {longDate(siesDataset.downloadedAt)}.
            </p>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/carreras" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
                Volver al catálogo de carreras
              </Link>
              <Link href="/datos/desempleo" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
                Desempleo por región y ocupación
              </Link>
              <Link href="/metodologia#carreras" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
                Metodología completa
              </Link>
            </p>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

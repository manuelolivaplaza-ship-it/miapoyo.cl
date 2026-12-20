import { ArrowRightIcon, ArrowUpRightIcon, MessagesSquareIcon } from "lucide-react"
import Link from "next/link"
import { preload } from "react-dom"
import { ChileStrip } from "@/components/home/chile-strip"
import { CvTemplatesMobile } from "@/components/home/cv-templates-mobile"
import { GroupRanges } from "@/components/home/group-ranges"
import { HomeHero } from "@/components/home/home-landing"
import { MobileHomeSearch } from "@/components/home/mobile-home-search"
import { MobileCollapse } from "@/components/home/mobile-collapse"
import { HomeDirectoryGroup, RadarHomeShowcase } from "@/components/home/radar-home-showcase"
import { SalarySearch } from "@/components/home/salary-search"
import { Section2ScrollReveal } from "@/components/home/section-parallax-props"
import type { ShowcaseCargo } from "@/components/home/tools-showcase"
import {
  CvFaq,
  CvFrame,
  CvStats,
  CvTemplates,
  Reveal,
  sectionTitle,
} from "@/components/site/editorial-frame"
import { CourseLink } from "@/components/site/course-link"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import { homeFaq } from "@/content/faq-inicio"
import { clusters, getGuide } from "@/content/guias"
import { courses } from "@/data/programbi/cursos"
import { careers, cargos, getCargo, isIndexable, regions } from "@/lib/data/official"
import { salaryCells, salarySourceNote, unemploymentFor } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { isRegionalPair } from "@/lib/seo/publicacion"
import { FEATURED_CARGOS as FEATURED, searchCareers, searchCargos } from "@/lib/search-cargos"
import { siteConfig } from "@/lib/site"
import { templateSchema } from "@reactive-resume/schema/templates"
import type { CourseId } from "@/types"

export const metadata = {
  ...buildMetadata({
    title: "Empleo, sueldos y orientación laboral en Chile",
    description: siteConfig.description,
    path: "/",
  }),
  title: { absolute: "MiApoyo · Empleo, sueldos y orientación laboral en Chile" },
}

const linkClass =
  "inline-flex min-h-10 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
const cleanName = (name: string) => name.replace(" (TENS)", "")

export default function HomePage() {
  preload("/media/hero-v2-papers-falling.webp", { as: "image", fetchPriority: "high", media: "(min-width: 48rem)" })
  const searchItems = searchCargos()
  const national = salaryCells("total")
  const nationalUnemployment = unemploymentFor("nacional")

  const showcaseRegions = [
    { slug: "nacional", name: "Todo Chile" },
    { slug: "metropolitana", name: "Metropolitana" },
    { slug: "antofagasta", name: "Antofagasta" },
    { slug: "valparaiso", name: "Valparaíso" },
    { slug: "biobio", name: "Biobío" },
  ]

  const featuredCargos: ShowcaseCargo[] = FEATURED.flatMap((slug) => {
    const cargo = getCargo(slug)
    if (!cargo) return []
    const byRegion = showcaseRegions.flatMap((reg) => {
      const cells = salaryCells(cargo.dataGroup.code, reg.slug)
      if (!cells?.p50) return []
      return [
        {
          slug: reg.slug,
          name: reg.name,
          p25: cells.p25,
          p50: cells.p50,
          p75: cells.p75,
          hasRegionalPage: reg.slug !== "nacional" && isRegionalPair(cargo.slug, reg.slug),
        },
      ]
    })
    if (byRegion.length === 0) return []
    return [{ slug, name: cleanName(cargo.name), group: cargo.dataGroup.name, byRegion }]
  })

  const related = (courseId: CourseId) => cargos.filter((c) => c.courses.includes(courseId)).slice(0, 2)
  const indexableCareers = careers.filter((c) => isIndexable(`/carreras/${c.slug}`))
  const pillarGuides = clusters.flatMap((c) => {
    const g = getGuide(c.pillar)
    return g && g.status !== "borrador" ? [{ slug: g.slug, label: c.name }] : []
  })

  const sampleAnalyst = featuredCargos[0]
  const sampleAnalystP50 = sampleAnalyst?.byRegion.find((r) => r.slug === "nacional")?.p50 ?? null

  const stats = [
    { id: "regiones", value: regions.length, label: "regiones con sueldo y desempleo" },
    { id: "cargos", value: cargos.length, label: "cargos con ficha de sueldo" },
    ...(nationalUnemployment
      ? [
          {
            id: "desocupacion",
            value: Math.round(nationalUnemployment.rate * 10) / 10,
            label: "% de desocupación nacional",
          },
        ]
      : []),
    { id: "plantillas", value: templateSchema.options.length, label: "plantillas de currículum" },
  ]

  return (
    <>
      <JsonLd data={faqSchema(homeFaq)} />

      {/* ACTO 0: PORTADA + BUSCADOR DIRECTO */}
      <HomeHero
        search={
          <>
            <MobileHomeSearch cargos={searchItems} careers={searchCareers()} featured={FEATURED} />
            <div className="hidden md:block">
              <SalarySearch variant="glass" cargos={searchItems} featured={FEATURED} />
            </div>
          </>
        }
      />

      <CvFrame className="max-md:px-0! max-md:[&>div]:border-x-0 max-md:[&>div>section]:px-5 max-md:[&>div>section]:py-7">
        {/* ACTO 1: RADAR AUTOMÁTICO DE EMPLEO Y ALERTAS */}
        <section
          id="herramientas"
          aria-labelledby="herramientas-titulo"
          className="p-4 pt-6 pb-10 sm:pt-8 sm:pb-14 md:p-8 md:pt-10 xl:pt-12 xl:pb-20"
        >
          <Section2ScrollReveal>
            <RadarHomeShowcase
              featuredCargos={featuredCargos}
              cargosCount={cargos.length}
              regionsCount={regions.length}
            />
          </Section2ScrollReveal>
        </section>

        {/* ACTO 2: CURRÍCULUM CONECTADO Y 14 PLANTILLAS */}
        <div className="border-t max-md:hidden">
          <CvTemplates
            title="Tu currículum, listo en 14 plantillas"
            text="Ármalo desde cero, importa tu PDF actual o rellénalo desde tu perfil. Descarga en PDF o Word sin marcas de agua."
          />
        </div>
        <CvTemplatesMobile
          title="Plantillas de currículum"
          text="Crea tu CV o importa el que ya tienes. Descárgalo en PDF o Word."
        />

        {/* ACTO 3: DATOS OFICIALES POR REGIÓN (COMPACTO EN CELULAR) */}
        <section
          aria-labelledby="pais-titulo"
          className="grid items-start gap-5 md:gap-7 p-4 py-10 sm:py-14 md:p-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12 xl:py-16"
        >
          <Reveal className="lg:sticky lg:top-28">
            <p className="mb-2 hidden text-xs font-semibold tracking-wide text-muted-foreground uppercase md:block">
              Territorio y mercado laboral
            </p>
            <h2 id="pais-titulo" className={sectionTitle}>
              <span className="md:hidden">Sueldos por <em>región</em></span>
              <span className="hidden md:inline">Donde vives también cambia <em className="italic">el sueldo</em>.</span>
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
              Compara la mediana líquida y la desocupación de las {regions.length} regiones frente al promedio de Chile.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link
                href="/datos/desempleo"
                className="inline-flex min-h-10 items-center gap-1.5 font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                Observatorio de desempleo <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/carreras"
                className="inline-flex min-h-10 items-center gap-1.5 font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground hover:no-underline"
              >
                Salidas por carrera
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.06} className="max-md:[&>section]:border-0 max-md:[&>section]:p-0 max-md:[&>section]:shadow-none">
            <ChileStrip />
          </Reveal>
        </section>

        {/* ACTO 4: RANGOS SALARIALES POR TIPO DE TRABAJO */}
        <section aria-labelledby="rangos-titulo" className="p-4 py-10 sm:py-14 md:p-8 xl:py-16">
          <Reveal className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Encuesta Suplementaria de Ingresos · INE
              </p>
              <h2 id="rangos-titulo" className={sectionTitle}>
                Cuánto paga cada tipo <em className="italic">de trabajo</em>.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Sueldo líquido mensual en Chile. La franja muestra dónde gana la mitad central (P25 a P75) y la marca indica la mediana.
              </p>
            </div>
            <div className="hidden items-center gap-5 text-sm text-muted-foreground sm:flex" aria-hidden="true">
              <span className="flex items-center gap-2">
                <span className="h-3 w-8 rounded-full bg-foreground/20" /> Mitad central
              </span>
              <span className="flex items-center gap-2">
                <span className="h-5 w-1 rounded-full bg-foreground" /> Mediana
              </span>
            </div>
          </Reveal>

          <div className="mt-7 sm:mt-10">
            <MobileCollapse limit={4} label="Ver los 9 grupos">
              <GroupRanges />
            </MobileCollapse>
          </div>

          <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            {national && <SourceNote note={salarySourceNote(national.estimate, false)} className="max-w-2xl" />}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/herramientas/calculadora-sueldo-liquido"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-black/[0.12] px-4 text-sm font-medium hover:border-foreground/40 hover:bg-muted"
              >
                Calculadora sueldo líquido
              </Link>
              <Link
                href="/herramientas/calculadora-finiquito"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-black/[0.12] px-4 text-sm font-medium hover:border-foreground/40 hover:bg-muted"
              >
                Calculadora finiquito
              </Link>
              <Link
                href="/sueldos"
                className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-full border border-black/[0.12] px-4 text-sm font-medium hover:border-foreground/40 hover:bg-muted"
              >
                Ver los {cargos.length} cargos <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <div className="max-md:hidden">
          <CvStats stats={stats} />
        </div>

        {/* ACTO 5: ASISTENTE DE ENTREVISTAS + HABILIDADES QUE SUBEN TU TRAMO */}
        <section
          aria-labelledby="orientacion-titulo"
          className="grid gap-7 md:gap-8 p-4 py-10 sm:py-14 md:p-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 xl:py-16"
        >
          {/* Tarjeta visual concisa del Asistente Laboral */}
          <Reveal className="flex flex-col justify-between rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white sm:p-6">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-neutral-300">
                <MessagesSquareIcon className="size-4 text-white" aria-hidden="true" />
                <span>Asistente laboral y simulador</span>
              </div>
              <h2 id="orientacion-titulo" className="display mt-3 text-3xl leading-[1.02] text-white sm:text-4xl">
                Practica entrevistas y consulta <em className="italic">con fuente oficial</em>.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-neutral-300">
                Ensaya preguntas reales para tu cargo una por una o resuelve dudas de sueldos y derechos laborales sin cifras inventadas.
              </p>

              <div className="mt-5 hidden space-y-2.5 rounded-xl md:block border border-white/12 bg-white/[0.04] p-3.5 text-xs">
                <p className="ml-auto w-fit rounded-lg rounded-br-xs bg-white px-3 py-1.5 font-medium text-[#121210]">
                  ¿Cuánto pedir para {sampleAnalyst?.name.toLowerCase() ?? "analista de datos"}?
                </p>
                <p className="rounded-lg rounded-bl-xs border border-white/10 bg-[#1B1B18] px-3 py-2 leading-relaxed text-neutral-200">
                  {sampleAnalystP50 !== null
                    ? `La mediana líquida nacional de ese grupo es ${formatCLP(sampleAnalystP50)} según la ESI del INE. Te muestro el detalle regional y ensayamos cómo defender tu rango.`
                    : "Consultamos la mediana líquida oficial del INE para tu región y practicamos cómo negociarla."}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4">
              <Link
                href="/asistente"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-[#121210] transition-colors hover:bg-neutral-200"
              >
                Conocer el asistente
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/guias/entrevista-de-trabajo"
                className="inline-flex min-h-10 items-center text-xs font-medium text-neutral-300 underline decoration-white/30 underline-offset-4 hover:text-white"
              >
                Guía de entrevistas
              </Link>
            </div>
          </Reveal>

          {/* Habilidades técnicas compactas y aireadas */}
          <Reveal delay={0.06} className="flex min-w-0 flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Formación complementaria
              </p>
              <h3 className="display mt-2 text-3xl leading-[1.02] text-foreground sm:text-4xl">
                Herramientas que impulsan <em className="italic">tu sueldo</em>.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Habilidades frecuentes en análisis, finanzas, administración y operaciones. Cursos dictados por ProgramBI.
              </p>
            </div>

            <ul className="no-scrollbar mt-5 divide-y border-y max-md:relative max-md:-mx-4 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4 max-md:gap-3 max-md:divide-y-0 max-md:overflow-x-auto max-md:border-y-0 max-md:px-4 max-md:pb-1">
              {courses.map((course) => (
                <li
                  key={course.id}
                  className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center sm:gap-4 max-md:w-[72%] max-md:shrink-0 max-md:snap-start max-md:flex-col! max-md:items-stretch! max-md:gap-3 max-md:border-l max-md:pl-4 max-md:first:border-l-0 max-md:first:pl-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{course.skill}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Útil en{" "}
                      {related(course.id).map((cargo, i, arr) => (
                        <span key={cargo.slug}>
                          {i > 0 && (i === arr.length - 1 ? " y " : ", ")}
                          <Link
                            href={`/sueldos/${cargo.slug}`}
                            className="underline decoration-border underline-offset-3 hover:text-foreground hover:decoration-foreground"
                          >
                            {cargo.name.toLowerCase()}
                          </Link>
                        </span>
                      ))}
                    </p>
                  </div>

                  <CourseLink
                    courseId={course.id}
                    section="aprender"
                    className="inline-flex min-h-10 w-fit shrink-0 items-center gap-1 rounded-lg border border-black/[0.1] bg-[#FAFAFA] px-3 text-xs max-md:min-h-11 font-medium text-foreground no-underline hover:border-foreground/40 hover:bg-background"
                  >
                    Curso<span className="sr-only"> de {course.skill}</span> en ProgramBI
                    <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                  </CourseLink>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* ACTO 6: DIRECTORIO EXPLORABLE (ACORDEÓN EN CELULAR, COLUMNAS EN ESCRITORIO) */}
        <section aria-labelledby="explora-titulo" className="p-4 py-10 sm:py-14 md:p-8 xl:py-16">
          <Reveal>
            <h2 id="explora-titulo" className={sectionTitle}>
              Explora por región, cargo o <em className="italic">carrera</em>.
            </h2>
          </Reveal>

          {/* Escritorio y tablet: grilla abierta; Celular: acordeón limpio manteniendo el 100% de enlaces en HTML */}
          <div className="mt-6 divide-y border-y md:mt-10 md:grid md:grid-cols-2 md:gap-10 md:divide-y-0 md:border-y-0 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
            <HomeDirectoryGroup title="Sueldos por región">
              <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                {regions.map((r) => (
                  <li key={r.slug}>
                    <Link href={`/sueldos/region/${r.slug}`} className={linkClass}>
                      {r.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </HomeDirectoryGroup>

            <HomeDirectoryGroup title="Cargos destacados">
              <ul className="space-y-0.5">
                {[...FEATURED, "analista-financiero", "asistente-contable", "guardia-de-seguridad"].map((slug) => {
                  const c = getCargo(slug)
                  return c ? (
                    <li key={slug}>
                      <Link href={`/sueldos/${slug}`} className={linkClass}>
                        Sueldo de {c.name.toLowerCase()}
                      </Link>
                    </li>
                  ) : null
                })}
              </ul>
            </HomeDirectoryGroup>

            <HomeDirectoryGroup title="Carreras y salidas">
              <ul className="space-y-0.5">
                {indexableCareers.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/carreras/${c.slug}`} className={linkClass}>
                      {c.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/carreras" className={`${linkClass} font-medium text-foreground`}>
                    Todas las carreras
                  </Link>
                </li>
              </ul>
            </HomeDirectoryGroup>

            <HomeDirectoryGroup title="Guías paso a paso">
              <ul className="space-y-0.5">
                {pillarGuides.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/guias/${g.slug}`} className={linkClass}>
                      {g.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/guias" className={`${linkClass} font-medium text-foreground`}>
                    Todas las guías
                  </Link>
                </li>
              </ul>
            </HomeDirectoryGroup>
          </div>
        </section>

        <CvFaq items={homeFaq} />
      </CvFrame>
    </>
  )
}

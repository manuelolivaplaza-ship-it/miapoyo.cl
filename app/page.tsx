import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react"
import Link from "next/link"
import { ChileStrip } from "@/components/home/chile-strip"
import { GroupRanges } from "@/components/home/group-ranges"
import { AlertsPreview, ChatPreview, CvPreview } from "@/components/home/previews"
import { SalarySearch } from "@/components/home/salary-search"
import { MediaSlot } from "@/components/media/media-slot"
import { CourseLink } from "@/components/site/course-link"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { homeFaq } from "@/content/faq-inicio"
import { clusters, getGuide } from "@/content/guias"
import type { MediaSlotKey } from "@/content/media"
import { courses } from "@/data/programbi/cursos"
import {
  careers,
  cargos,
  getCargo,
  isIndexable,
  pricesMonthLabel,
  regions,
  rollingQuarterLabel,
} from "@/lib/data/official"
import { salaryCells, salarySourceNote, unemploymentFor } from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatRate } from "@/lib/format"
import { faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { FEATURED_CARGOS as FEATURED, searchCargos, searchRegions } from "@/lib/search-cargos"
import { siteConfig } from "@/lib/site"
import { cn } from "@/lib/utils"
import type { CourseId } from "@/types"

export const metadata = {
  ...buildMetadata({
    title: "Empleo, sueldos y orientación laboral en Chile",
    description: siteConfig.description,
    path: "/",
  }),
  // La plantilla «%s · MiApoyo» no aplica a la página del mismo segmento que el layout.
  title: { absolute: "MiApoyo · Empleo, sueldos y orientación laboral en Chile" },
}

const linkClass = "underline underline-offset-4 hover:no-underline"
const h2Class = "display text-[2.75rem] sm:text-6xl"
const pillClass =
  "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium transition-[background-color,transform] active:translate-y-px"

// Tarjetas de herramientas: foto vertical con la vista previa en un panel de vidrio encima.
// En escritorio van levemente giradas, como fotos sobre una mesa, y se enderezan al pasar el cursor.
const tools: {
  slot: MediaSlotKey
  eyebrow: string
  title: string
  text: string
  href: string
  cta: string
  preview: React.ReactNode
  tilt: string
}[] = [
  {
    slot: "toolCv",
    eyebrow: "Analizador de currículum",
    title: "Revisa tu CV contra el cargo",
    text: "Te dice si se lee bien, propone una mejor redacción de tus logros con lo que ya escribiste y te muestra el sueldo oficial del cargo. Tu archivo no se guarda.",
    href: "/curriculum",
    cta: "Analizar mi CV",
    preview: <CvPreview />,
    tilt: "md:-rotate-2",
  },
  {
    slot: "toolAsistente",
    eyebrow: "Asistente de carrera",
    title: "Pregunta y recibe la cifra con su fuente",
    text: "Sueldos, entrevistas, cambio de rubro. Cuando la respuesta usa un dato, te dice de dónde sale.",
    href: "/asistente",
    cta: "Hacerle una pregunta",
    preview: <ChatPreview />,
    tilt: "md:translate-y-10 md:rotate-[1.5deg]",
  },
  {
    slot: "toolAlertas",
    eyebrow: "Alertas de empleo",
    title: "Deja guardado lo que buscas",
    text: "Revisa avisos de fuentes autorizadas según tu perfil y recibe un aviso en MiApoyo cuando haya un calce alto.",
    href: "/alertas",
    cta: "Crear una alerta",
    preview: <AlertsPreview />,
    tilt: "md:-rotate-1",
  },
]

export default function HomePage() {
  const national = salaryCells("total")
  const nationalUnemployment = unemploymentFor("nacional")

  const related = (courseId: CourseId) => cargos.filter((c) => c.courses.includes(courseId)).slice(0, 3)
  const indexableCareers = careers.filter((c) => isIndexable(`/carreras/${c.slug}`))
  const pillarGuides = clusters.flatMap((c) => {
    const g = getGuide(c.pillar)
    return g && g.status !== "borrador" ? [{ slug: g.slug, label: c.name }] : []
  })

  // Cifras del bloque oscuro: todas salen de los datos oficiales cargados, ninguna escrita a mano.
  const stats = [
    national?.p50 != null && { value: formatCLP(national.p50), label: "sueldo líquido mediano al mes en Chile" },
    nationalUnemployment && { value: formatRate(nationalUnemployment.rate), label: "tasa de desocupación nacional" },
    { value: String(regions.length), label: "regiones con sueldo y desempleo" },
    { value: String(cargos.length), label: "cargos con ficha de sueldo" },
  ].filter((s): s is { value: string; label: string } => Boolean(s))

  return (
    <>
      <JsonLd data={faqSchema(homeFaq)} />

      {/* ---------- Hero oscuro a sangre completa: video de fondo, titular serif y buscador de vidrio ---------- */}
      <section
        aria-labelledby="hero-titulo"
        data-header-tone="dark"
        className="dark relative -mt-[4.5rem] flex min-h-[max(40rem,94svh)] flex-col bg-background text-foreground"
      >
        <div className="absolute inset-0 overflow-hidden">
          <div className="hero-drift absolute inset-0">
            <MediaSlot slot="heroVideo" priority className="items-start justify-end pt-24 sm:pt-28" />
          </div>
          {/* Velo para que el texto blanco se lea sobre cualquier video. */}
          <div
            className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.85),rgb(0_0_0/0.45)_50%,rgb(0_0_0/0.2))]"
            aria-hidden="true"
          />
        </div>

        <div className="container-page relative flex flex-1 flex-col justify-end pt-32 pb-12 sm:pb-16 lg:pb-20">
          <h1 id="hero-titulo" className="display max-w-5xl text-[3.25rem] sm:text-[5.25rem] lg:text-[6.5rem]">
            Antes de postular, <em>mira cuánto se paga.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-foreground/80 sm:text-xl">
            El sueldo oficial de tu cargo en tu región, cómo está el empleo donde vives y una revisión de tu CV. Gratis y sin
            registro.
          </p>

          <div id="buscar" data-cta-anchor className="mt-10 max-w-3xl scroll-mt-28">
            <SalarySearch
              variant="glass"
              cargos={searchCargos()}
              regions={searchRegions()}
              featured={FEATURED}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-sm text-foreground/70">Prueba con</span>
            {FEATURED.slice(0, 4).map((slug) => {
              const c = getCargo(slug)
              return c ? (
                <Link
                  key={slug}
                  href={`/sueldos/${slug}`}
                  className="glass inline-flex h-9 items-center rounded-full px-3.5 text-sm transition-colors hover:bg-foreground/15"
                >
                  {c.name.replace(" (TENS)", "")}
                </Link>
              ) : null
            })}
          </div>
        </div>
      </section>

      {/* ---------- Franja de confianza: fuentes reales, sin cifras infladas ---------- */}
      <section aria-label="Cómo trabajamos los datos" className="border-b">
        <ul className="container-page grid gap-6 py-8 text-sm sm:grid-cols-3 sm:gap-10">
          <li>
            <p className="font-medium">Fuentes oficiales</p>
            <p className="mt-1 text-muted-foreground">
              Sueldos de la Encuesta Suplementaria de Ingresos y empleo de la Encuesta Nacional de Empleo, ambas del INE.
            </p>
          </li>
          <li>
            <p className="font-medium">Método a la vista</p>
            <p className="mt-1 text-muted-foreground">
              Publicamos solo lo que el INE considera fiable.{" "}
              <Link href="/metodologia" className={linkClass}>
                Así lo calculamos
              </Link>
              .
            </p>
          </li>
          <li>
            <p className="font-medium">Datos abiertos</p>
            <p className="mt-1 text-muted-foreground">
              Descarga las tablas y úsalas citando la fuente.{" "}
              <Link href="/datos/descargas" className={linkClass}>
                Ir a descargas
              </Link>
              .
            </p>
          </li>
        </ul>
      </section>

      {/* ---------- Regiones: imagen en arco con el panel de datos encima ---------- */}
      <section aria-labelledby="pais-titulo" className="py-20 sm:py-28">
        <div className="container-page reveal text-center">
          <p className="text-sm text-muted-foreground">Las 16 regiones</p>
          <h2 id="pais-titulo" className={cn(h2Class, "mx-auto mt-3 max-w-3xl")}>
            Donde vives también <em>cambia el sueldo.</em>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            Sueldo mediano y desempleo de cada región, con la cifra de Chile como referencia.
          </p>
        </div>
        <div className="container-page mt-14 grid items-center lg:grid-cols-12">
          <div className="arch relative aspect-[4/5] overflow-hidden bg-muted lg:col-span-6 lg:col-start-1 lg:row-start-1">
            <MediaSlot slot="chileArch" sizes="(min-width: 1024px) 36rem, 100vw" className="items-center justify-center p-10" />
          </div>
          <div className="reveal relative -mt-40 sm:px-6 lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:mt-0 lg:px-0">
            <ChileStrip glass />
          </div>
        </div>
      </section>

      {/* ---------- Cuánto paga cada tipo de trabajo ---------- */}
      <section aria-labelledby="rangos-titulo" className="border-t">
        <div className="container-page py-20 sm:py-28">
          <div className="reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 id="rangos-titulo" className={h2Class}>
                Cuánto paga cada <em>tipo de trabajo.</em>
              </h2>
              <p className="mt-5 text-lg text-muted-foreground">
                Sueldo líquido mensual en Chile. La barra muestra dónde gana la mitad de las personas; la marca, la mediana.
              </p>
            </div>
            <div className="flex items-center gap-5 text-sm text-muted-foreground" aria-hidden="true">
              <span className="flex items-center gap-2">
                <span className="h-3 w-8 rounded-full bg-foreground/20" /> Mitad central
              </span>
              <span className="flex items-center gap-2">
                <span className="h-5 w-1 rounded-full bg-foreground" /> Mediana
              </span>
            </div>
          </div>
          <div className="mt-12">
            <GroupRanges />
          </div>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            {national && <SourceNote note={salarySourceNote(national.estimate, false)} className="max-w-2xl" />}
            <Link href="/sueldos" className={cn(pillClass, "shrink-0 border hover:bg-muted")}>
              Ver los {cargos.length} cargos
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Herramientas: collage de tarjetas con foto ---------- */}
      <section aria-labelledby="herramientas-titulo" className="overflow-hidden border-t bg-muted/40">
        <div className="container-page py-20 sm:py-28 md:pb-36">
          <div className="reveal max-w-2xl">
            <h2 id="herramientas-titulo" className={h2Class}>
              Prepara tu postulación <em>antes de enviarla.</em>
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">Tres herramientas gratis que usan los mismos datos oficiales.</p>
          </div>

          <ul className="mt-14 grid gap-14 md:grid-cols-3 md:gap-6 lg:gap-8">
            {tools.map((tool) => (
              <li key={tool.slot} className="reveal">
                <article className="group flex h-full flex-col">
                  <div
                    className={cn(
                      "relative aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-muted shadow-[0_30px_60px_-30px_rgb(0_0_0/0.45)] transition-transform duration-500 ease-out md:group-hover:translate-y-0 md:group-hover:rotate-0 motion-reduce:transition-none",
                      tool.tilt,
                    )}
                  >
                    <MediaSlot slot={tool.slot} sizes="(min-width: 768px) 24rem, 100vw" className="items-start" />
                    <div className="glass glass-dense absolute inset-x-3 bottom-3 rounded-2xl p-4">{tool.preview}</div>
                  </div>
                  <p className="mt-8 text-sm text-muted-foreground md:mt-12">{tool.eyebrow}</p>
                  <h3 className="mt-1 text-xl font-semibold tracking-tight">{tool.title}</h3>
                  <p className="mt-2 flex-1 text-muted-foreground">{tool.text}</p>
                  <Link href={tool.href} className={cn(pillClass, "mt-5 w-fit bg-primary text-primary-foreground hover:bg-primary/85")}>
                    {tool.cta}
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Demo en video ---------- */}
      <section aria-labelledby="demo-titulo" className="border-t">
        <div className="container-page py-20 sm:py-28">
          <div className="reveal mx-auto max-w-2xl text-center">
            <h2 id="demo-titulo" className={h2Class}>
              Míralo <em>funcionar.</em>
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Cómo buscar un cargo, abrir su ficha de sueldo y revisar tu CV con el analizador.
            </p>
          </div>
          <div className="reveal relative mt-12 aspect-video overflow-hidden rounded-[2rem] border bg-muted shadow-[0_40px_80px_-40px_rgb(0_0_0/0.45)]">
            <MediaSlot
              slot="demoVideo"
              background={false}
              sizes="(min-width: 1152px) 72rem, 100vw"
              className="items-center justify-center"
            />
          </div>
        </div>
      </section>

      {/* ---------- Bloque oscuro con cifras grandes ---------- */}
      <section
        aria-labelledby="cifras-titulo"
        data-header-tone="dark"
        className="dark bg-background text-foreground"
      >
        <div className="container-page grid gap-14 py-20 sm:py-28 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div className="reveal">
            <h2 id="cifras-titulo" className={h2Class}>
              Chile en <em>cifras oficiales.</em>
            </h2>
            <dl className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse gap-2 border-t pt-5">
                  <dt className="text-sm text-muted-foreground">{s.label}</dt>
                  <dd className="display text-[3.25rem] tabular-nums sm:text-6xl">{s.value}</dd>
                </div>
              ))}
            </dl>
            {national && nationalUnemployment && (
              <p className="mt-10 max-w-xl text-xs leading-relaxed text-muted-foreground">
                Sueldo: INE, Encuesta Suplementaria de Ingresos 2025, pesos de {pricesMonthLabel(national.estimate.pricesMonth)}.
                Desocupación: INE, Encuesta Nacional de Empleo, trimestre {rollingQuarterLabel(nationalUnemployment.period)}.{" "}
                <Link href="/metodologia" className="underline underline-offset-2 hover:text-foreground">
                  Metodología
                </Link>
              </p>
            )}
          </div>
          <div className="reveal relative aspect-square overflow-hidden rounded-[2rem] bg-muted">
            <MediaSlot slot="statsImage" sizes="(min-width: 1024px) 30rem, 100vw" />
          </div>
        </div>
      </section>

      {/* ---------- Qué aprender: cursos de ProgramBI ligados a cargos ---------- */}
      <section aria-labelledby="aprender-titulo">
        <div className="container-page grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="aprender-titulo" className={h2Class}>
              Qué aprender para <em>subir tu sueldo.</em>
            </h2>
            <p className="mt-5 text-muted-foreground">
              Herramientas que aparecen en cargos de análisis, finanzas, administración y logística. Los cursos son de
              ProgramBI, el equipo detrás de MiApoyo.
            </p>
          </div>
          <ul className="reveal divide-y rounded-[1.75rem] border bg-background">
            {courses.map((course) => (
              <li key={course.id} className="grid gap-3 p-6 sm:grid-cols-[1fr_1.2fr] sm:gap-8">
                <div>
                  <h3 className="text-lg font-semibold">{course.skill}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{course.useCase}</p>
                </div>
                <div className="flex flex-col gap-3">
                  <p className="text-sm">
                    <span className="text-muted-foreground">Se relaciona con </span>
                    {related(course.id).map((cargo, i, arr) => (
                      <span key={cargo.slug}>
                        {i > 0 && (i === arr.length - 1 ? " y " : ", ")}
                        <Link href={`/sueldos/${cargo.slug}`} className={linkClass}>
                          {cargo.name.toLowerCase()}
                        </Link>
                      </span>
                    ))}
                    .
                  </p>
                  <CourseLink
                    courseId={course.id}
                    section="aprender"
                    className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full border px-4 text-sm font-medium no-underline hover:border-foreground/40 hover:bg-muted"
                  >
                    Ver curso<span className="sr-only"> de {course.skill}</span> en ProgramBI
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </CourseLink>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Directorio: por región, cargo, carrera y guía ---------- */}
      <section aria-labelledby="explora-titulo" className="border-t">
        <div className="container-page py-20 sm:py-28">
          <h2 id="explora-titulo" className={cn(h2Class, "reveal")}>
            Explora por región, <em>cargo o carrera.</em>
          </h2>
          <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <nav aria-labelledby="explora-regiones">
              <h3 id="explora-regiones" className="text-sm font-medium text-muted-foreground">
                Sueldos por región
              </h3>
              <ul className="mt-3 grid grid-cols-2 gap-x-6">
                {regions.map((r) => (
                  <li key={r.slug}>
                    <Link href={`/sueldos/region/${r.slug}`} className="inline-flex min-h-9 items-center text-sm hover:underline underline-offset-4">
                      {r.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-labelledby="explora-cargos">
              <h3 id="explora-cargos" className="text-sm font-medium text-muted-foreground">
                Cargos
              </h3>
              <ul className="mt-3">
                {[...FEATURED, "analista-financiero", "asistente-contable", "guardia-de-seguridad"].map((slug) => {
                  const c = getCargo(slug)
                  return c ? (
                    <li key={slug}>
                      <Link href={`/sueldos/${slug}`} className="inline-flex min-h-9 items-center text-sm hover:underline underline-offset-4">
                        Sueldo de {c.name.toLowerCase()}
                      </Link>
                    </li>
                  ) : null
                })}
              </ul>
            </nav>
            <nav aria-labelledby="explora-carreras">
              <h3 id="explora-carreras" className="text-sm font-medium text-muted-foreground">
                Carreras
              </h3>
              <ul className="mt-3">
                {indexableCareers.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/carreras/${c.slug}`} className="inline-flex min-h-9 items-center text-sm hover:underline underline-offset-4">
                      {c.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/carreras" className="inline-flex min-h-9 items-center text-sm font-medium hover:underline underline-offset-4">
                    Todas las carreras
                  </Link>
                </li>
              </ul>
            </nav>
            <nav aria-labelledby="explora-guias">
              <h3 id="explora-guias" className="text-sm font-medium text-muted-foreground">
                Guías
              </h3>
              <ul className="mt-3">
                {pillarGuides.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/guias/${g.slug}`} className="inline-flex min-h-9 items-center text-sm hover:underline underline-offset-4">
                      {g.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/guias" className="inline-flex min-h-9 items-center text-sm font-medium hover:underline underline-offset-4">
                    Todas las guías
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </section>

      {/* ---------- Preguntas frecuentes ---------- */}
      <section aria-labelledby="faq-titulo" className="border-t">
        <div className="container-page grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 id="faq-titulo" className={h2Class}>
              Preguntas <em>frecuentes.</em>
            </h2>
            <p className="mt-5 text-muted-foreground">
              ¿Algo más? Pregúntale al{" "}
              <Link href="/asistente" className={`text-foreground ${linkClass}`}>
                asistente
              </Link>
              .
            </p>
          </div>
          <Accordion type="single" collapsible className="border-t">
            {homeFaq.map((item, i) => (
              <AccordionItem key={item.question} value={`faq-${i}`} className="border-b">
                <AccordionTrigger className="py-5 text-base">{item.question}</AccordionTrigger>
                <AccordionContent className="pb-5 text-[0.9375rem] text-muted-foreground">{item.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* ---------- Cierre a sangre completa con imagen de fondo ---------- */}
      <section
        aria-labelledby="cierre-titulo"
        data-header-tone="dark"
        className="dark relative isolate overflow-hidden bg-background text-foreground"
      >
        <MediaSlot slot="closingImage" className="items-start justify-end pt-6" />
        <div
          className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.8),rgb(0_0_0/0.3)_60%,rgb(0_0_0/0.15))]"
          aria-hidden="true"
        />
        <div className="container-page relative flex min-h-[34rem] flex-col justify-end gap-8 py-20 sm:min-h-[40rem] sm:py-28 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h2 id="cierre-titulo" className="display text-[3rem] sm:text-7xl lg:text-[5.5rem]">
              Empieza por tu cargo <em>y tu región.</em>
            </h2>
            <p className="mt-5 max-w-xl text-lg text-foreground/80">
              {national?.p50 ? `La mediana líquida en Chile es ${formatCLPShort(national.p50)} al mes. ` : ""}
              Revisa la de tu cargo y tu región.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <a href="#buscar" className={cn(pillClass, "h-12 bg-primary px-6 text-primary-foreground hover:bg-primary/85")}>
              Buscar mi cargo
            </a>
            <Link href="/registro" className={cn(pillClass, "glass h-12 px-6 hover:bg-foreground/15")}>
              Crear cuenta gratis
            </Link>
          </div>
        </div>
      </section>

    </>
  )
}

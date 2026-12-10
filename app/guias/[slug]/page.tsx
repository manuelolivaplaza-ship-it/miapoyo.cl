import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellIcon,
  BookOpenIcon,
  CalendarIcon,
  ClockIcon,
  FileDownIcon,
  FileTextIcon,
  ScaleIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { AuthorCard } from "@/components/guides/author-card"
import { longDateEs } from "@/components/guides/format"
import { GuideBlocks } from "@/components/guides/guide-blocks"
import { GuideFaqList } from "@/components/guides/guide-faq"
import { JsonLd } from "@/components/site/json-ld"
import { getAuthor } from "@/content/autores"
import { clusters, getGuide, visibleGuides } from "@/content/guias"
import { getCourse } from "@/data/programbi/cursos"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { guideArticleSchema, guideBreadcrumbItems } from "@/lib/structured-data/guias"

export function generateStaticParams() {
  return visibleGuides().map((g) => ({ slug: g.slug }))
}

const isIndexable = (g: NonNullable<ReturnType<typeof getGuide>>) =>
  g.status === "publicada" && Boolean(getAuthor(g.authorSlug))

export async function generateMetadata({ params }: PageProps<"/guias/[slug]">) {
  const { slug } = await params
  const guide = getGuide(slug)
  if (!guide || guide.status === "borrador") return {}
  return buildMetadata({
    title: guide.title,
    description: guide.description,
    path: `/guias/${guide.slug}`,
    ogKicker: "Guías",
    noindex: !isIndexable(guide),
  })
}

const linkClass = "underline decoration-border underline-offset-4 hover:decoration-foreground"

export default async function GuidePage({ params }: PageProps<"/guias/[slug]">) {
  const { slug } = await params
  const guide = getGuide(slug)
  if (!guide || guide.status === "borrador") notFound()

  const author = getAuthor(guide.authorSlug)
  const reviewer = getAuthor(guide.reviewerSlug)
  const cluster = clusters.find((c) => c.id === guide.cluster)

  // Pilar primero (si no es esta guía), luego las relacionadas; solo guías visibles.
  const relatedSlugs = [...(guide.pillar || !cluster ? [] : [cluster.pillar]), ...guide.related]
  const related = [...new Set(relatedSlugs)]
    .filter((s) => s !== guide.slug)
    .flatMap((s) => {
      const g = getGuide(s)
      return g && g.status !== "borrador" ? [g] : []
    })

  return (
    <article>
      <JsonLd
        data={[
          guideArticleSchema(guide),
          breadcrumbSchema(guideBreadcrumbItems(guide)),
          ...(guide.faq.length > 0 ? [faqSchema(guide.faq)] : []),
        ]}
      />

      {/* Cabecera editorial limpia */}
      <header data-hero-wash className="border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-10 pb-10 sm:pt-14 sm:pb-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Ruta de navegación">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/guias" className="hover:text-foreground hover:underline underline-offset-4">
                  Guías
                </Link>
              </li>
              {cluster && (
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true">/</span>
                  <span>{cluster.name}</span>
                </li>
              )}
            </ol>
          </nav>

          <h1 className="display mt-4 max-w-3xl text-[clamp(2.2rem,5.2vw,3.65rem)] leading-[1.02] tracking-[-0.025em] text-foreground">
            {guide.h1}
          </h1>

          {/* Metadatos editoriales */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {!author && (
              <span>
                Por{" "}
                <Link href="/politica-editorial" className={`font-medium text-foreground ${linkClass}`}>
                  Equipo editorial de MiApoyo
                </Link>
              </span>
            )}
            {guide.datePublished && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarIcon className="size-3.5" aria-hidden="true" />
                <span>Publicada: {longDateEs(guide.datePublished)}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <CalendarIcon className="size-3.5" aria-hidden="true" />
              <span>Actualizada: {longDateEs(guide.dateModified)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <ClockIcon className="size-3.5" aria-hidden="true" />
              <span>{guide.readingMinutes} min de lectura</span>
            </span>
          </div>

          {(author || reviewer) && (
            <div className="mt-5 grid max-w-2xl gap-3 sm:grid-cols-2">
              {author && <AuthorCard author={author} label="Autor" />}
              {reviewer && <AuthorCard author={reviewer} label="Revisado por" />}
            </div>
          )}

          {/* Recuadro destacado para la respuesta directa */}
          <div className="mt-6 max-w-3xl rounded-2xl border border-black/[0.1] bg-background/95 p-5 shadow-[0_12px_32px_-22px_rgb(0_0_0/0.22)] sm:p-6">
            <p className="text-[0.6875rem] font-semibold tracking-wider text-muted-foreground uppercase">
              En breve
            </p>
            <p className="mt-2 text-base leading-relaxed text-foreground sm:text-[1.0625rem]">
              {guide.answer}
            </p>
          </div>

          {guide.ymyl && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-black/[0.08] bg-background/80 px-3.5 py-2 text-xs text-muted-foreground">
              <ScaleIcon className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>Información referencial; no reemplaza asesoría legal.</span>
            </p>
          )}
        </div>
      </header>

      {/* Grilla de lectura de 2 columnas */}
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[15.5rem_minmax(0,42rem)] lg:justify-between lg:gap-12">
          {/* Columna izquierda: índice sticky */}
          <aside className="min-w-0">
            <nav
              aria-labelledby="toc"
              className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5 lg:sticky lg:top-24"
            >
              <h2 id="toc" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                En esta guía
              </h2>
              <ol className="mt-3 space-y-1 text-sm">
                {guide.sections.map((s, idx) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="flex min-h-8 items-start gap-2 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                    >
                      <span className="mt-0.5 text-xs font-medium text-foreground/75 tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="leading-snug">{s.heading}</span>
                    </a>
                  </li>
                ))}
                {guide.faq.length > 0 && (
                  <li>
                    <a
                      href="#preguntas-frecuentes"
                      className="flex min-h-8 items-start gap-2 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                    >
                      <span className="mt-0.5 text-xs font-medium text-foreground/75 tabular-nums">
                        {String(guide.sections.length + 1).padStart(2, "0")}
                      </span>
                      <span className="leading-snug">Preguntas frecuentes</span>
                    </a>
                  </li>
                )}
              </ol>

              {guide.downloads.length > 0 && (
                <div className="mt-4 border-t border-black/[0.08] pt-3">
                  <a
                    href="#descargas"
                    className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                  >
                    <FileDownIcon className="size-3.5" aria-hidden="true" />
                    <span>Ir a plantillas descargables</span>
                  </a>
                </div>
              )}
            </nav>
          </aside>

          {/* Columna derecha: cuerpo editorial */}
          <div className="min-w-0">
            <div className="space-y-12 text-[1.0625rem] leading-[1.72] text-foreground/90">
              {guide.sections.map((s) => (
                <section key={s.id} id={s.id} className="scroll-mt-24 border-b border-black/[0.06] pb-10 last:border-b-0 last:pb-0">
                  <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {s.heading}
                  </h2>
                  <div className="mt-1 space-y-1 [&_figcaption]:text-foreground/80 [&_figure]:rounded-2xl [&_figure]:border-black/[0.09] [&_figure]:bg-[#FAFAFA] [&_table]:text-sm [&_th]:text-foreground">
                    <GuideBlocks blocks={s.blocks} />
                  </div>
                </section>
              ))}

              {guide.faq.length > 0 && (
                <section id="preguntas-frecuentes" className="scroll-mt-24 border-t border-black/[0.08] pt-10">
                  <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Preguntas frecuentes
                  </h2>
                  <GuideFaqList items={guide.faq} />
                </section>
              )}
            </div>

            {guide.downloads.length > 0 && (
              <section
                aria-labelledby="descargas-titulo"
                id="descargas"
                className="mt-12 scroll-mt-24 rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="descargas-titulo" className="text-lg font-semibold tracking-tight text-foreground">
                    Plantillas y descargas gratuitas
                  </h2>
                  <span className="text-xs text-muted-foreground">Sin registro. Edítalas con tus datos.</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {guide.downloads.map((d) => (
                    <a
                      key={d.href}
                      href={d.href}
                      download
                      className="group flex items-center justify-between gap-3 rounded-xl border border-black/[0.09] bg-background p-4 transition-colors hover:border-black/25"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground group-hover:underline underline-offset-4">
                          {d.label}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Formato {d.format}</p>
                      </div>
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] text-foreground transition-colors group-hover:bg-foreground group-hover:text-background">
                        <FileDownIcon className="size-4" aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            )}

            {guide.courses.length > 0 && (
              <section aria-labelledby="que-aprender" className="mt-12">
                <h2 id="que-aprender" className="text-xl font-semibold tracking-tight text-foreground">
                  Qué aprender
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Formación práctica de ProgramBI relacionada con los temas de esta guía.
                </p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {guide.courses.map((id) => {
                    const course = getCourse(id)
                    return (
                      <li key={id} className="rounded-2xl border border-black/[0.09] bg-background p-4 transition-colors hover:border-foreground/35">
                        <p className="text-sm font-semibold text-foreground">{course.skill}</p>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{course.useCase}</p>
                        <a
                          href={programbiUrl("guias", course.path, guide.slug)}
                          target="_blank"
                          rel="noopener"
                          data-track="click_programbi"
                          data-section="guias"
                          data-course={course.id}
                          className={`mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-foreground ${linkClass}`}
                        >
                          <span>Ver curso en ProgramBI</span>
                          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                          <span className="sr-only"> (abre en una pestaña nueva)</span>
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            {(related.length > 0 || guide.internalLinks.length > 0) && (
              <section aria-labelledby="sigue-leyendo" className="mt-12 border-t border-black/[0.08] pt-10">
                <h2 id="sigue-leyendo" className="text-xl font-semibold tracking-tight text-foreground">
                  Sigue leyendo
                </h2>
                {related.length > 0 && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {related.map((g) => (
                      <Link
                        key={g.slug}
                        href={`/guias/${g.slug}`}
                        className="group flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-4 transition-colors hover:border-foreground/40"
                      >
                        <div>
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <BookOpenIcon className="size-3" aria-hidden="true" />
                            <span>{g.pillar ? "Guía principal" : "Guía relacionada"}</span>
                          </span>
                          <p className="mt-2 text-sm font-semibold text-foreground group-hover:underline underline-offset-4">
                            {g.h1}
                          </p>
                        </div>
                        <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground">
                          <span>{g.readingMinutes} min de lectura</span>
                          <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {guide.internalLinks.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {guide.internalLinks.map((l) => (
                      <Link
                        key={l.href}
                        href={l.href}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#FAFAFA] px-3.5 text-sm font-medium text-foreground transition-colors hover:border-black/25"
                      >
                        <span>{l.label}</span>
                        <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {guide.sources.length > 0 && (
              <section aria-labelledby="fuentes" className="mt-12 border-t border-black/[0.08] pt-10">
                <h2 id="fuentes" className="text-lg font-semibold tracking-tight text-foreground">
                  Fuentes oficiales consultadas
                </h2>
                <ul className="mt-4 divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] bg-[#FAFAFA] px-4 text-sm">
                  {guide.sources.map((s) => (
                    <li key={s.url} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <a href={s.url} target="_blank" rel="noopener" className={`font-medium text-foreground ${linkClass}`}>
                        {s.label}
                        <span className="sr-only"> (abre en una pestaña nueva)</span>
                      </a>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        Consultada el {longDateEs(s.consultedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="cambios" className="mt-10 border-t border-black/[0.08] pt-8">
              <h2 id="cambios" className="text-sm font-semibold text-foreground">
                Registro de cambios
              </h2>
              <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                {guide.changelog.map((c) => (
                  <li key={c.date + c.summary}>
                    <span className="font-medium text-foreground tabular-nums">{longDateEs(c.date)}:</span> {c.summary}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-muted-foreground">
                Cómo escribimos y revisamos las guías:{" "}
                <Link href="/politica-editorial" className={`text-foreground ${linkClass}`}>
                  política editorial
                </Link>
                .
              </p>
            </section>

            {/* Invitación final a las herramientas de MiApoyo */}
            <section
              aria-labelledby="herramientas-miapoyo"
              className="mt-12 rounded-2xl border border-neutral-800 bg-[#121210] p-6 text-white shadow-[0_24px_55px_-28px_rgb(0_0_0/0.55)] sm:p-8"
            >
              <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                Herramientas gratuitas de MiApoyo
              </p>
              <h2 id="herramientas-miapoyo" className="display mt-2 text-2xl leading-tight sm:text-3xl">
                Pon en práctica esta guía en tu búsqueda laboral
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-300">
                Arma un currículum compatible con filtros ATS, revisa sueldos reales por cargo y región según el INE o activa alertas de avisos compatibles.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link
                  href="/curriculum"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-200"
                >
                  <FileTextIcon className="size-4" aria-hidden="true" />
                  <span>Crear o revisar CV</span>
                </Link>
                <Link
                  href="/sueldos"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15"
                >
                  <span>Consultar sueldos INE</span>
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/alertas"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15"
                >
                  <BellIcon className="size-3.5" aria-hidden="true" />
                  <span>Activar alertas</span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </article>
  )
}

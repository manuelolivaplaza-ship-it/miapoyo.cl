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
  g.status === "publicada" && getAuthor(g.authorSlug) !== undefined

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

const linkClass = "underline underline-offset-4 hover:no-underline"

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
    <article className="container-page py-10 sm:py-14">
      <JsonLd
        data={[
          guideArticleSchema(guide),
          breadcrumbSchema(guideBreadcrumbItems(guide)),
          ...(guide.faq.length > 0 ? [faqSchema(guide.faq)] : []),
        ]}
      />
      <div className="mx-auto max-w-2xl">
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

        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{guide.h1}</h1>

        <p className="mt-5 text-lg leading-relaxed">{guide.answer}</p>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {guide.datePublished && <span>Publicada: {longDateEs(guide.datePublished)}</span>}
          <span>Actualizada: {longDateEs(guide.dateModified)}</span>
          <span>{guide.readingMinutes} min de lectura</span>
        </div>
        {guide.status === "revision" && (
          <p className="mt-2 text-sm text-muted-foreground">Guía en revisión editorial</p>
        )}

        {(author || reviewer) && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {author && <AuthorCard author={author} label="Autor" />}
            {reviewer && <AuthorCard author={reviewer} label="Revisado por" />}
          </div>
        )}

        {guide.ymyl && (
          <p className="mt-5 rounded-lg border px-4 py-3 text-sm">
            Información referencial; no reemplaza asesoría legal.
          </p>
        )}

        <nav aria-labelledby="toc" className="mt-8 rounded-lg border p-4">
          <h2 id="toc" className="text-sm font-semibold">
            En esta guía
          </h2>
          <ol className="mt-2 space-y-1 text-sm">
            {guide.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className={`inline-flex min-h-8 items-center ${linkClass}`}>
                  {s.heading}
                </a>
              </li>
            ))}
            {guide.faq.length > 0 && (
              <li>
                <a href="#preguntas-frecuentes" className={`inline-flex min-h-8 items-center ${linkClass}`}>
                  Preguntas frecuentes
                </a>
              </li>
            )}
          </ol>
        </nav>

        <div className="mt-10 space-y-10 text-[1.0625rem] leading-relaxed">
          {guide.sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-20">
              <h2 className="text-xl font-semibold">{s.heading}</h2>
              <GuideBlocks blocks={s.blocks} />
            </section>
          ))}

          {guide.faq.length > 0 && (
            <section id="preguntas-frecuentes" className="scroll-mt-20">
              <h2 className="text-xl font-semibold">Preguntas frecuentes</h2>
              <GuideFaqList items={guide.faq} />
            </section>
          )}
        </div>

        {guide.downloads.length > 0 && (
          <section aria-labelledby="descargas" className="mt-12 rounded-xl border p-5">
            <h2 id="descargas" className="font-semibold">
              Descargas
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {guide.downloads.map((d) => (
                <li key={d.href}>
                  <a href={d.href} download className={`inline-flex min-h-10 items-center ${linkClass}`}>
                    {d.label} ({d.format})
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Sin registro. Edítalas con tus datos.</p>
          </section>
        )}

        {guide.courses.length > 0 && (
          <section aria-labelledby="que-aprender" className="mt-10">
            <h2 id="que-aprender" className="text-xl font-semibold">
              Qué aprender
            </h2>
            <ul className="mt-3 space-y-3 text-[1.0625rem] leading-relaxed">
              {guide.courses.map((id) => {
                const course = getCourse(id)
                return (
                  <li key={id}>
                    <a
                      href={programbiUrl("guias", course.path, guide.slug)}
                      target="_blank"
                      rel="noopener"
                      data-track="click_programbi"
                      data-section="guias"
                      data-course={course.id}
                      className={linkClass}
                    >
                      {course.skill}: curso en ProgramBI
                      <span className="sr-only"> (abre en una pestaña nueva)</span>
                    </a>
                    <span className="text-muted-foreground"> {course.useCase}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {(related.length > 0 || guide.internalLinks.length > 0) && (
          <section aria-labelledby="sigue-leyendo" className="mt-10">
            <h2 id="sigue-leyendo" className="text-xl font-semibold">
              Sigue leyendo
            </h2>
            {related.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {related.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/guias/${g.slug}`} className={`inline-flex min-h-9 items-center ${linkClass}`}>
                      {g.h1}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {guide.internalLinks.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {guide.internalLinks.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={`inline-flex min-h-9 items-center ${linkClass}`}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {guide.sources.length > 0 && (
          <section aria-labelledby="fuentes" className="mt-10">
            <h2 id="fuentes" className="text-xl font-semibold">
              Fuentes
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {guide.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener" className={linkClass}>
                    {s.label}
                    <span className="sr-only"> (abre en una pestaña nueva)</span>
                  </a>
                  <span className="text-muted-foreground">, consultada el {longDateEs(s.consultedAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="cambios" className="mt-10 border-t pt-6">
          <h2 id="cambios" className="text-sm font-semibold">
            Registro de cambios
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {guide.changelog.map((c) => (
              <li key={c.date + c.summary}>
                {longDateEs(c.date)}: {c.summary}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">
            Cómo escribimos y revisamos las guías:{" "}
            <Link href="/politica-editorial" className={linkClass}>
              política editorial
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  )
}

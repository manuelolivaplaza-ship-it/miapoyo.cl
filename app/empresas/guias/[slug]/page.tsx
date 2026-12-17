import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { getAuthor } from "@/content/autores"
import { EMPRESA_GUIAS, getEmpresaGuia } from "@/content/empresas-guias"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return EMPRESA_GUIAS.map((g) => ({ slug: g.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const guide = getEmpresaGuia(slug)
  if (!guide) return {}
  const base = buildMetadata({
    title: guide.title,
    description: guide.description,
    path: `/empresas/guias/${guide.slug}`,
    ogKicker: "Guía para empresas",
  })
  return {
    ...base,
    title: { absolute: guide.title },
    openGraph: { ...base.openGraph, title: guide.title },
    twitter: { ...base.twitter, title: guide.title },
  }
}

export default async function EmpresaGuiaPage({ params }: Props) {
  const { slug } = await params
  const guide = getEmpresaGuia(slug)
  if (!guide) notFound()

  const author = getAuthor(guide.authorSlug)
  const url = `${siteConfig.url}/empresas/guias/${guide.slug}`

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.h1,
    description: guide.description,
    datePublished: guide.datePublished,
    dateModified: guide.dateModified,
    mainEntityOfPage: url,
    author: author
      ? {
          "@type": "Person",
          name: author.name,
          url: `${siteConfig.url}/autores/${author.slug}`,
        }
      : { "@type": "Organization", name: siteConfig.name },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
  }

  const breadcrumbLd = breadcrumbSchema([
    { name: "Inicio", path: "/" },
    { name: "Empresas", path: "/empresas" },
    { name: guide.h1, path: `/empresas/guias/${guide.slug}` },
  ])
  const faqLd = guide.faqs && guide.faqs.length > 0 ? faqSchema(guide.faqs) : null

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={articleLd} />
      <JsonLd data={breadcrumbLd} />
      {faqLd && <JsonLd data={faqLd} />}

      <header className="space-y-4 border-b border-black/[0.08] pb-7">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Guía para empleadores · Actualizado {guide.dateModified}
        </p>
        <h1 className="display text-[clamp(1.9rem,4.5vw,2.8rem)] leading-[1.05] tracking-[-0.02em] text-foreground">
          {guide.h1}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{guide.description}</p>
        {author && (
          <p className="text-xs text-muted-foreground">
            Por{" "}
            <Link href={`/autores/${author.slug}`} className="font-medium text-foreground underline underline-offset-2">
              {author.name}
            </Link>{" "}
            · {author.jobTitle}
          </p>
        )}
      </header>

      <article className="mt-8 space-y-8">
        {guide.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
            {section.paragraphs.map((p) => (
              <p key={p} className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>

      {guide.faqs && guide.faqs.length > 0 && (
        <section className="mt-10 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Preguntas frecuentes</h2>
          <div className="divide-y divide-black/[0.08] rounded-2xl border border-black/[0.09] bg-background">
            {guide.faqs.map((item) => (
              <div key={item.question} className="space-y-1.5 p-5">
                <h3 className="text-sm font-semibold text-foreground sm:text-base">{item.question}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex flex-wrap gap-3 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5">
        {guide.links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground hover:border-black/25"
          >
            {l.label}
          </Link>
        ))}
      </div>

      <ContextualLinksBar excludePath={`/empresas/guias/${guide.slug}`} />
    </main>
  )
}

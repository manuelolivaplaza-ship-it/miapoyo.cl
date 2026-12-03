import Link from "next/link"
import { notFound } from "next/navigation"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { authors, getAuthor } from "@/content/autores"
import { guides } from "@/content/guias"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

export function generateStaticParams() {
  return authors.map((a) => ({ slug: a.slug }))
}

export async function generateMetadata({ params }: PageProps<"/autores/[slug]">) {
  const { slug } = await params
  const a = getAuthor(slug)
  if (!a) return {}
  return buildMetadata({
    title: a.name,
    description: `${a.jobTitle} en ${a.worksFor}. Guías que escribe o revisa en MiApoyo.`,
    path: `/autores/${a.slug}`,
    ogKicker: "Autores",
  })
}

export default async function AutorPage({ params }: PageProps<"/autores/[slug]">) {
  const { slug } = await params
  const a = getAuthor(slug)
  if (!a) notFound()
  const written = guides.filter(
    (g) => g.status !== "borrador" && (g.authorSlug === a.slug || g.reviewerSlug === a.slug),
  )
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: a.name,
    jobTitle: a.jobTitle,
    url: `${siteConfig.url}/autores/${a.slug}`,
    worksFor: { "@type": "Organization", name: a.worksFor },
    ...(a.sameAs.length > 0 ? { sameAs: a.sameAs } : {}),
  }
  return (
    <>
      <JsonLd
        data={[
          person,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Autores", path: "/autores" },
            { name: a.name, path: `/autores/${a.slug}` },
          ]),
        ]}
      />
      <PageHeader
        title={a.name}
        description={`${a.jobTitle}, ${a.worksFor}`}
        crumbs={[{ href: "/autores", label: "Autores" }]}
      />
      <div className="container-page py-10">
        <div className="mx-auto max-w-2xl space-y-8">
          <p className="text-lg">{a.bio}</p>
          {a.experience.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Experiencia</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5">
                {a.experience.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </section>
          )}
          {a.sameAs.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Perfiles</h2>
              <ul className="mt-3 space-y-1">
                {a.sameAs.map((u) => (
                  <li key={u}>
                    <a
                      href={u}
                      target="_blank"
                      rel="noopener me"
                      className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                    >
                      {u}
                      <span className="sr-only"> (abre en una pestaña nueva)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {written.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Guías</h2>
              <ul className="mt-3 space-y-1">
                {written.map((g) => (
                  <li key={g.slug}>
                    <Link
                      href={`/guias/${g.slug}`}
                      className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                    >
                      {g.h1}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  )
}

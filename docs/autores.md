# Autores: cómo activar `/autores/[slug]`

Hoy `content/autores.ts` está vacío porque no se entregó ningún autor real. Con `cacheComponents: true`, `generateStaticParams` no puede devolver un arreglo vacío, así que la ruta dinámica no existe todavía. `/autores` (lista, noindex) sí existe.

## Cuando exista el primer autor

1. Agrega la persona a `content/autores.ts` (ver comentarios del archivo).
2. Crea `app/autores/[slug]/page.tsx` con este código:

```tsx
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
      <PageHeader title={a.name} description={`${a.jobTitle}, ${a.worksFor}`} crumbs={[{ href: "/autores", label: "Autores" }]} />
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
                    <a href={u} target="_blank" rel="noopener me" className="underline underline-offset-4 hover:no-underline">
                      {u}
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
                    <Link href={`/guias/${g.slug}`} className="underline underline-offset-4 hover:no-underline">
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
```

3. En `lib/sitemaps/segments/guias.ts` agrega las URLs `/autores/{slug}` solo si la página es indexable y tiene contenido real; `/autores` (lista) sigue en noindex hasta tener autores publicados, y al quitar el `noindex` de `app/autores/page.tsx` se puede sumar al sitemap.
4. Marca la guía como `publicada` con `authorSlug` y `datePublished` reales. Sin autor real, la guía sigue en `noindex`.

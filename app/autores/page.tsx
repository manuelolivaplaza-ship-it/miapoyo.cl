import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { AuthorCard } from "@/components/guides/author-card"
import { PageHeader } from "@/components/site/page-header"
import { authors } from "@/content/autores"
import { buildMetadata } from "@/lib/seo"

// noindex solo mientras no haya autores reales publicados.
export const metadata = buildMetadata({
  title: "Autores",
  description:
    "Conoce al equipo editorial que redacta, verifica y actualiza las guías laborales y salariales de MiApoyo en Chile con respaldo de fuentes oficiales.",
  path: "/autores",
  ogKicker: "MiApoyo",
  noindex: authors.length === 0,
})

export default function AutoresPage() {
  return (
    <>
      <PageHeader title="Autores" description="Quienes escriben y revisan las guías de MiApoyo." crumbs={[{ href: "/guias", label: "Guías" }]} />
      <div className="container-page py-10">
        {authors.length === 0 ? (
          <div className="max-w-xl">
            <p className="text-lg font-medium">Aún no hay autores publicados</p>
            <p className="mt-2 text-muted-foreground">
              No mostramos autores hasta tener personas reales con experiencia comprobable. Mientras tanto, las guías
              se marcan como «en revisión editorial».{" "}
              <Link href="/politica-editorial" className="underline underline-offset-4 hover:no-underline">
                Lee la política editorial
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {authors.map((a) => (
              <li key={a.slug}>
                <AuthorCard author={a} label={a.role === "revisor" ? "Revisor" : "Autor"} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <ContextualLinksBar />
    </>
  )
}

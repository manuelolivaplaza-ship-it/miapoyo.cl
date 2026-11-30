import Link from "next/link"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { drafts } from "@/content/guias/borradores"
import { clusters, getGuide, visibleGuides } from "@/content/guias"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Guías para buscar trabajo en Chile",
  description:
    "Guías para postular en Chile: currículum, carta de presentación, entrevista, primer empleo, trabajo remoto, finiquito y cursos.",
  path: "/guias",
  ogKicker: "Guías",
})

const linkClass = "underline underline-offset-4 hover:no-underline"

export default function GuiasPage() {
  const visible = visibleGuides()

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Guías", path: "/guias" },
        ])}
      />
      <PageHeader
        title="Guías para buscar trabajo en Chile"
        description="Siete temas, cada uno con una guía principal y guías que profundizan. Los ejemplos son nuestros y las normas citan fuentes oficiales."
      />
      <div className="container-page py-10">
        <div className="space-y-12">
          {clusters.map((cluster) => {
            const pillar = getGuide(cluster.pillar)
            const satellites = visible.filter((g) => g.cluster === cluster.id && g.slug !== cluster.pillar)
            const upcoming = drafts.filter((d) => d.cluster === cluster.id)
            const pillarVisible = pillar && pillar.status !== "borrador"
            return (
              <section key={cluster.id} aria-labelledby={`c-${cluster.id}`}>
                <h2 id={`c-${cluster.id}`} className="text-2xl font-semibold">
                  {cluster.name}
                </h2>
                {pillarVisible ? (
                  <div className="mt-4 rounded-lg border p-4">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Guía principal</p>
                    <h3 className="mt-1 text-lg font-semibold">
                      <Link href={`/guias/${pillar.slug}`} className={linkClass}>
                        {pillar.h1}
                      </Link>
                    </h3>
                    <p className="mt-1 text-muted-foreground">{pillar.description}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{pillar.readingMinutes} min de lectura</p>
                  </div>
                ) : (
                  <p className="mt-4 text-muted-foreground">Guía principal: próximamente.</p>
                )}

                {satellites.length > 0 && (
                  <ul className="mt-4 divide-y border-y">
                    {satellites.map((g) => (
                      <li key={g.slug} className="py-3">
                        <Link href={`/guias/${g.slug}`} className={`font-medium ${linkClass}`}>
                          {g.h1}
                        </Link>
                        <p className="mt-0.5 text-sm text-muted-foreground">{g.description}</p>
                      </li>
                    ))}
                  </ul>
                )}

                {upcoming.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-medium text-muted-foreground">Próximamente</h3>
                    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {upcoming.map((d) => (
                        <li key={d.slug}>{d.title}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )
          })}
        </div>
        <p className="mt-12 text-sm text-muted-foreground">
          Cómo escribimos y revisamos cada guía:{" "}
          <Link href="/politica-editorial" className={linkClass}>
            política editorial
          </Link>
          .
        </p>
      </div>
    </>
  )
}

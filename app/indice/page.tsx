import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { edicionPath, ediciones, LICENSE, PUBLICATION_RULE } from "@/content/indice/ediciones"
import { longDate } from "@/lib/data/official"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Índice MiApoyo: sueldos y desempleo",
  description:
    "Edición mensual con sueldos por región, desempleo y personas ocupadas por grupo ocupacional, con datos del INE. Datos y gráficos abiertos.",
  path: "/indice",
  ogKicker: "Índice MiApoyo",
})

const link = "underline underline-offset-4 hover:no-underline"

export default function IndicePage() {
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Índice MiApoyo", path: "/indice" },
        ])}
      />
      <PageHeader
        title="Índice MiApoyo"
        description="Una edición al mes con las cifras del mercado laboral chileno que sí podemos respaldar con datos oficiales."
      />
      <div className="container-page grid gap-10 py-10 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="ediciones">
          <h2 id="ediciones" className="text-xl font-semibold">
            Ediciones
          </h2>
          <ul className="mt-4 divide-y rounded-xl border">
            {ediciones.map((e, i) => (
              <li key={e.slug}>
                <Link href={edicionPath(e.slug)} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 hover:bg-muted/40">
                  <span className="font-medium capitalize">Edición de {e.mes}</span>
                  <span className="text-sm text-muted-foreground">
                    {i === 0 ? "Última · " : ""}
                    Publicada el {longDate(e.publishedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-8 text-sm">
          <section aria-labelledby="calendario">
            <h2 id="calendario" className="text-base font-semibold">
              Cuándo sale
            </h2>
            <p className="mt-2 text-muted-foreground">{PUBLICATION_RULE}</p>
          </section>
          <section aria-labelledby="uso">
            <h2 id="uso" className="text-base font-semibold">
              Cómo usar los datos
            </h2>
            <p className="mt-2 text-muted-foreground">
              Los CSV y los gráficos insertables tienen licencia{" "}
              <a href={LICENSE.url} target="_blank" rel="noopener" className={link}>
                {LICENSE.name}
                <span className="sr-only"> (abre en una pestaña nueva)</span>
              </a>
              . Cita «Fuente: MiApoyo.cl» con enlace a la edición. Más detalle para medios en{" "}
              <Link href="/prensa" className={link}>
                Prensa
              </Link>
              .
            </p>
          </section>
          <section aria-labelledby="metodo">
            <h2 id="metodo" className="text-base font-semibold">
              Método
            </h2>
            <p className="mt-2 text-muted-foreground">
              Solo publicamos estimaciones que cumplen el estándar de calidad del INE. Lo que falta aparece como «sin dato».{" "}
              <Link href="/metodologia" className={link}>
                Ver metodología
              </Link>
              .
            </p>
          </section>
        </aside>
      </div>
      <ContextualLinksBar />
    </>
  )
}

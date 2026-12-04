import { ContextualLinksBar } from "./contextual-links-bar"

export interface LegalSection {
  id?: string
  heading: string
  body: string[]
}

export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: LegalSection[] }) {
  return (
    <article className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Última actualización: {updated}</p>
        <p className="mt-6 rounded-lg border border-dashed border-foreground/30 px-4 py-3 text-sm text-muted-foreground">
          Borrador para la versión de prueba. Debe revisarlo un abogado antes del lanzamiento.
        </p>
        <div className="mt-10 space-y-8 leading-relaxed">
          {sections.map((s) => (
            <section key={s.heading} id={s.id} className="scroll-mt-24">
              <h2 className="text-lg font-semibold">{s.heading}</h2>
              {s.body.map((p) => (
                <p key={p} className="mt-2 text-muted-foreground">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
      <ContextualLinksBar />
    </article>
  )
}

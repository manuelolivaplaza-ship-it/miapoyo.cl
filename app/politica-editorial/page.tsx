import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Política editorial",
  description:
    "Cómo escribimos, revisamos y corregimos las guías de MiApoyo: fuentes oficiales, fechas, correcciones y uso de inteligencia artificial.",
  path: "/politica-editorial",
  ogKicker: "MiApoyo",
})

const linkClass = "underline underline-offset-4 hover:no-underline"

const OFFICIAL = [
  { host: "bcn.cl", what: "textos de leyes y del Código del Trabajo" },
  { host: "dt.gob.cl", what: "orientación de la Dirección del Trabajo" },
  { host: "sence.gob.cl", what: "capacitación y franquicia tributaria" },
  { host: "afc.cl", what: "seguro de cesantía" },
  { host: "ine.gob.cl", what: "empleo, ingresos y desempleo" },
  { host: "spensiones.cl", what: "pensiones y seguro de cesantía" },
]

export default function PoliticaEditorialPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Política editorial", path: "/politica-editorial" },
        ])}
      />
      <PageHeader
        title="Política editorial"
        description="Qué hacemos para que una guía sea útil y confiable, y qué haremos si nos equivocamos."
        crumbs={[{ href: "/guias", label: "Guías" }]}
      />
      <article className="container-page py-10">
        <div className="mx-auto max-w-2xl space-y-10 text-[1.0625rem] leading-relaxed">
          <section aria-labelledby="como-escribimos">
            <h2 id="como-escribimos" className="text-xl font-semibold">
              Cómo se escribe una guía
            </h2>
            <p className="mt-3">
              Cada guía parte de una pregunta real de quien busca trabajo en Chile y responde primero, en pocas líneas.
              Después viene el detalle, con ejemplos propios hechos por MiApoyo para el contexto chileno. No usamos
              testimonios, casos de éxito, cifras de usuarios ni valoraciones inventadas.
            </p>
            <p className="mt-3">
              Una guía tiene tres estados. Un borrador es solo un plan y no se muestra. Una guía en revisión está
              escrita completa, se puede leer, pero no se indexa en buscadores. Una guía publicada fue revisada contra
              fuentes oficiales chilenas por el Equipo Editorial de MiApoyo.
            </p>
          </section>

          <section aria-labelledby="fuentes">
            <h2 id="fuentes" className="text-xl font-semibold">
              Fuentes
            </h2>
            <p className="mt-3">
              Toda norma, cifra o requisito enlaza a la fuente oficial y muestra la fecha en que la consultamos. Estas
              son las que usamos:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              {OFFICIAL.map((o) => (
                <li key={o.host}>
                  {o.host}: {o.what}.
                </li>
              ))}
            </ul>
            <p className="mt-3">
              Los consejos de redacción de CV, cartas y entrevistas son criterio editorial; no los presentamos como
              datos. No usamos estadísticas sin fuente. Las cifras de sueldos no van en las guías: viven en las{" "}
              <Link href="/sueldos" className={linkClass}>
                fichas de sueldos
              </Link>
              , con su fuente y método en la{" "}
              <Link href="/metodologia" className={linkClass}>
                metodología
              </Link>
              .
            </p>
          </section>

          <section aria-labelledby="fechas">
            <h2 id="fechas" className="text-xl font-semibold">
              Fechas
            </h2>
            <p className="mt-3">
              «Publicada» y «Actualizada» son fechas reales. Solo cambiamos «Actualizada» cuando cambia el contenido,
              no por retocar una coma. Cada guía termina con un registro de cambios. Las guías sobre cursos, normas y
              montos se revisan cada mes.
            </p>
          </section>

          <section aria-labelledby="autores">
            <h2 id="autores" className="text-xl font-semibold">
              Autores y revisión
            </h2>
            <p className="mt-3">
              Las guías publicadas son redactadas y revisadas contra fuentes oficiales chilenas por el Equipo Editorial
              de MiApoyo. Cuando participa un especialista con nombre y experiencia comprobable (como un abogado laboral,
              contador o psicólogo laboral), su firma individual aparece de forma adicional en la guía y en{" "}
              <Link href="/autores" className={linkClass}>
                autores
              </Link>
              . Nunca inventamos nombres ni credenciales.
            </p>
            <p className="mt-3">
              Las guías de derechos laborales llevan el aviso «Información referencial; no reemplaza asesoría legal».
            </p>
          </section>

          <section aria-labelledby="ia">
            <h2 id="ia" className="text-xl font-semibold">
              Uso de inteligencia artificial
            </h2>
            <p className="mt-3">
              Los borradores de las guías pueden prepararse con ayuda de inteligencia artificial. Antes de publicarse, el
              Equipo Editorial de MiApoyo comprueba los datos contra la fuente oficial, corrige el texto y decide si se
              publica. Mientras esa revisión no ocurre, la guía queda en revisión y fuera de buscadores.
            </p>
          </section>

          <section aria-labelledby="correcciones">
            <h2 id="correcciones" className="text-xl font-semibold">
              Correcciones
            </h2>
            <p className="mt-3">
              Si encuentras un error o un dato desactualizado, avísanos desde{" "}
              <Link href="/quienes-somos" className={linkClass}>
                quiénes somos
              </Link>
              . Corregimos, actualizamos la fecha y dejamos escrito qué cambió en el registro de la guía.
            </p>
          </section>

          <section aria-labelledby="programbi">
            <h2 id="programbi" className="text-xl font-semibold">
              Relación con ProgramBI
            </h2>
            <p className="mt-3">
              MiApoyo es una iniciativa de{" "}
              <a
                href={programbiUrl("politica-editorial", "/")}
                target="_blank"
                rel="noopener"
                data-track="click_programbi"
                data-section="politica-editorial"
                className={linkClass}
              >
                ProgramBI
                <span className="sr-only"> (abre en una pestaña nueva)</span>
              </a>
              , una plataforma de cursos. Cuando una guía menciona un curso suyo, lo hacemos solo si tiene relación real
              con el tema y el enlace dice que es un curso de ProgramBI. Ningún curso influye en lo que recomendamos en
              CV, cartas o entrevistas.
            </p>
          </section>
        </div>
      </article>
      <ContextualLinksBar />
    </>
  )
}

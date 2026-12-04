import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema, organizationSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

export const metadata = buildMetadata({
  title: "Quiénes somos",
  description:
    "MiApoyo.cl es una iniciativa gratuita de ProgramBI para buscar empleo en Chile con datos oficiales. Qué hacemos, qué no hacemos y cómo contactarnos.",
  path: "/quienes-somos",
  ogKicker: "MiApoyo",
})

const linkClass = "underline underline-offset-4 hover:no-underline"

function ProgramBiLink({ section, path = "/", children }: { section: string; path?: string; children: React.ReactNode }) {
  return (
    <a
      href={programbiUrl(section, path)}
      target="_blank"
      rel="noopener"
      data-track="click_programbi"
      data-section={section}
      className={linkClass}
    >
      {children}
      <span className="sr-only"> (abre en una pestaña nueva)</span>
    </a>
  )
}

export default function QuienesSomosPage() {
  return (
    <>
      <JsonLd
        data={[
          organizationSchema(),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Quiénes somos", path: "/quienes-somos" },
          ]),
        ]}
      />
      <PageHeader
        title="Quiénes somos"
        description="MiApoyo.cl es gratis y es una iniciativa de ProgramBI. Te ayuda a buscar trabajo en Chile con datos oficiales."
        crumbs={[{ href: "/", label: "Inicio" }]}
      />
      <div className="container-page max-w-3xl space-y-12 py-10 leading-relaxed">
        <section aria-labelledby="que-es" className="space-y-4">
          <h2 id="que-es" className="text-2xl font-semibold tracking-tight">
            Qué es MiApoyo
          </h2>
          <p>
            Es una plataforma gratuita para quienes buscan empleo en Chile. Reúne sueldos por cargo y región,
            desempleo, informalidad y orientación para elegir carrera, con la fuente y la fecha de cada cifra a la vista.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border p-5">
              <h3 className="font-medium">Lo que hace</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                <li>Radar de empleos con puntaje de compatibilidad y seguimiento de postulaciones.</li>
                <li>Creador y Analizador de CV con 14 plantillas exportables en PDF y Word.</li>
                <li>Asistente de entrevistas y orientación laboral guiada según tu perfil.</li>
                <li>Datos abiertos del INE sobre sueldos, desempleo e informalidad en CSV con metodología transparente.</li>
              </ul>
            </div>
            <div className="rounded-xl border p-5">
              <h3 className="font-medium">Lo que no hace</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                <li>No postula a empleos por ti de forma automática.</li>
                <li>No comparte tu currículum con empresas.</li>
                <li>No rellena datos que no tiene: pone «sin dato».</li>
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="programbi" className="space-y-4">
          <h2 id="programbi" className="text-2xl font-semibold tracking-tight">
            Cómo se relaciona con ProgramBI
          </h2>
          <p>
            MiApoyo es una iniciativa de <ProgramBiLink section="quienes-somos">ProgramBI</ProgramBiLink> y la desarrolla
            su equipo. Son sitios distintos, con cifras distintas.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>MiApoyo muestra sueldo por cargo y región, habilidades demandadas, trayectoria y consejos para postular.</li>
            <li>ProgramBI muestra sueldo por carrera, empleabilidad, aranceles y cursos.</li>
          </ul>
          <p>
            Si después de ver un sueldo quieres aprender una habilidad, en{" "}
            <ProgramBiLink section="quienes-somos">
              los cursos de ProgramBI
            </ProgramBiLink>{" "}
            puedes hacerlo. No es necesario para usar MiApoyo.
          </p>
        </section>

        <section aria-labelledby="principios" className="space-y-4">
          <h2 id="principios" className="text-2xl font-semibold tracking-tight">
            Principios con los datos
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Usamos fuentes oficiales con permiso de reutilización. Están en la página de fuentes.</li>
            <li>Si una estimación no cumple el estándar de calidad del INE, mostramos «sin dato suficiente» en vez de adivinar.</li>
            <li>No extraemos datos de portales privados de empleo.</li>
            <li>Cada cifra lleva su fuente, periodo y fecha de descarga.</li>
          </ul>
          <p>
            <Link href="/fuentes" className={linkClass}>
              Ver las fuentes
            </Link>{" "}
            ·{" "}
            <Link href="/metodologia" className={linkClass}>
              Leer la metodología
            </Link>{" "}
            ·{" "}
            <Link href="/datos/descargas" className={linkClass}>
              Descargar los datos
            </Link>
          </p>
        </section>

        <section aria-labelledby="equipo" className="space-y-4">
          <h2 id="equipo" className="text-2xl font-semibold tracking-tight">
            Equipo y contacto
          </h2>
          <p>
            MiApoyo lo desarrolla el equipo de ProgramBI. Para escribirnos, usa los canales de contacto de{" "}
            <ProgramBiLink section="quienes-somos-contacto">ProgramBI</ProgramBiLink>
            {siteConfig.contactEmail ? (
              <>
                {" "}
                o escríbenos directamente a{" "}
                <a href={`mailto:${siteConfig.contactEmail}`} className={linkClass}>
                  {siteConfig.contactEmail}
                </a>
              </>
            ) : null}
            .
          </p>
          <p>
            Si encuentras un error en una cifra, indícanos la página y la fuente que usaste para compararla, y lo
            revisamos.
          </p>
        </section>
      </div>
      <ContextualLinksBar />
    </>
  )
}

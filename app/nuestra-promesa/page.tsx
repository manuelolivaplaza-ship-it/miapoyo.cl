import type { Metadata } from "next"
import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

const baseMeta = buildMetadata({
  title: "Nuestra promesa",
  description:
    "Cero avisos pagados, orden cronológico o por calce, tus datos de invitado en el navegador, GA4 solo con permiso e iniciativa de ProgramBI.",
  path: "/nuestra-promesa",
  ogKicker: "Transparencia",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: "Nuestra promesa | MiApoyo" },
}

const webPageSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "Nuestra promesa | MiApoyo",
  url: `${siteConfig.url}/nuestra-promesa`,
  inLanguage: "es-CL",
  description:
    "Compromisos públicos de MiApoyo.cl: cero avisos pagados, orden sin dinero de por medio, privacidad de datos de invitados, analítica con permiso y financiamiento transparente.",
  isPartOf: { "@id": `${siteConfig.url}/#website` },
  publisher: { "@id": `${siteConfig.url}/#organization` },
}

export default function NuestraPromesaPage() {
  return (
    <>
      <JsonLd
        data={[
          webPageSchema,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Nuestra promesa", path: "/nuestra-promesa" },
          ]),
        ]}
      />
      <PageHeader
        title="Nuestra promesa"
        description="Reglas claras sobre cómo ordenamos los avisos, qué hacemos con tus datos y cómo se financia MiApoyo.cl."
        crumbs={[{ href: "/", label: "Inicio" }]}
      />
      <div className="container-page max-w-3xl space-y-10 py-10 leading-relaxed">
        <section aria-labelledby="sin-pagos" className="space-y-3">
          <h2 id="sin-pagos" className="text-2xl font-semibold tracking-tight">
            Cero avisos pagados ni puestos destacados por dinero
          </h2>
          <p className="text-muted-foreground">
            Ninguna empresa puede pagar para aparecer primero en MiApoyo.cl. No vendemos espacios patrocinados,
            destacados ni posicionamiento preferente en el buscador ni en las alertas.
          </p>
        </section>

        <section aria-labelledby="orden" className="space-y-3">
          <h2 id="orden" className="text-2xl font-semibold tracking-tight">
            Orden cronológico o por compatibilidad real
          </h2>
          <p className="text-muted-foreground">
            Cuando buscas empleos sin perfil activo, los avisos se ordenan por fecha de publicación. Cuando activas tu
            radar o comparas tu perfil, el orden responde únicamente al puntaje de compatibilidad (cargo, ubicación,
            jornada, experiencia, habilidades y sueldo declarado) y a la fecha del aviso.
          </p>
        </section>

        <section aria-labelledby="invitados" className="space-y-3">
          <h2 id="invitados" className="text-2xl font-semibold tracking-tight">
            Tus datos de invitado se quedan en tu navegador
          </h2>
          <p className="text-muted-foreground">
            Si usas el creador de CV, las calculadoras o el radar sin iniciar sesión, tu información se guarda en el
            almacenamiento local de tu navegador. No creamos perfiles ocultos en la nube ni compartimos tu currículum
            con terceros.
          </p>
        </section>

        <section aria-labelledby="servidor" className="space-y-3">
          <h2 id="servidor" className="text-2xl font-semibold tracking-tight">
            Qué viaja al servidor y cuándo
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            <li>
              <strong className="text-foreground">Asistente e IA:</strong> solo cuando envías una consulta o analizas un
              CV, se procesa el texto necesario para responderte y aplicar los límites de uso.
            </li>
            <li>
              <strong className="text-foreground">Cuenta opcional:</strong> si decides registrarte, guardamos tu
              perfil, postulaciones y alertas en tu cuenta para que puedas acceder desde otros dispositivos o borrarlos
              cuando quieras.
            </li>
            <li>
              <strong className="text-foreground">Postulación directa y directorio de talento:</strong> solo enviamos tus
              datos a una empresa cuando tú postulas explícitamente a un aviso o activas de forma voluntaria tu perfil
              anónimo de talento (apagado por defecto).
            </li>
            <li>
              <strong className="text-foreground">Alertas por correo:</strong> requieren doble confirmación y se pueden
              dar de baja en un clic sin iniciar sesión.
            </li>
          </ul>
        </section>

        <section aria-labelledby="analitica" className="space-y-3">
          <h2 id="analitica" className="text-2xl font-semibold tracking-tight">
            Medición GA4 solo con tu consentimiento
          </h2>
          <p className="text-muted-foreground">
            No cargamos Google Analytics 4 mientras no aceptes el aviso de cookies analíticas. Si rechazas o no
            respondes, solo se mantiene la cookie técnica estrictamente necesaria para el funcionamiento básico del
            sitio.
          </p>
        </section>

        <section aria-labelledby="financiamiento" className="space-y-3">
          <h2 id="financiamiento" className="text-2xl font-semibold tracking-tight">
            Financiado como una iniciativa de ProgramBI
          </h2>
          <p className="text-muted-foreground">
            MiApoyo.cl es gratuito para quienes buscan empleo y se financia como una iniciativa de{" "}
            <a
              href={programbiUrl("nuestra-promesa", "/")}
              target="_blank"
              rel="noopener"
              className="text-foreground underline underline-offset-4 hover:no-underline"
            >
              ProgramBI
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
            . Cuando un curso de ProgramBI se relaciona con una habilidad que falta en un cargo, lo mostramos como
            opción 1:1 transparente, sin bloquear ninguna herramienta de MiApoyo.
          </p>
        </section>

        <div className="flex flex-wrap gap-4 border-t pt-6 text-sm">
          <Link href="/privacidad" className="underline underline-offset-4 hover:no-underline">
            Política de privacidad
          </Link>
          <Link href="/politica-editorial" className="underline underline-offset-4 hover:no-underline">
            Política editorial
          </Link>
          <Link href="/metodologia" className="underline underline-offset-4 hover:no-underline">
            Metodología de datos
          </Link>
          <Link href="/quienes-somos" className="underline underline-offset-4 hover:no-underline">
            Quiénes somos
          </Link>
        </div>
      </div>
      <ContextualLinksBar excludePath="/nuestra-promesa" />
    </>
  )
}

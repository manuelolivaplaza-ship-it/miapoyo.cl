import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

export const metadata = buildMetadata({
  title: "MiApoyoBot: rastreador transparente",
  description:
    "Información técnica de MiApoyoBot/1.0: frecuencia de consulta, respeto a robots.txt, cómo bloquearlo y retiro inmediato de avisos.",
  path: "/bot",
  ogKicker: "Transparencia técnica",
})

export default function BotPage() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "contacto@miapoyo.cl"

  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "MiApoyoBot: rastreador transparente de vacantes públicas",
    description:
      "Documentación técnica de MiApoyoBot/1.0, frecuencias de consulta, reglas de robots.txt y retiro inmediato de dominios.",
    url: `${siteConfig.url}/bot`,
    inLanguage: "es-CL",
    isPartOf: { "@id": `${siteConfig.url}/#website` },
    publisher: { "@id": `${siteConfig.url}/#organization` },
  }

  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Fuentes", path: "/fuentes" },
            { name: "MiApoyoBot", path: "/bot" },
          ]),
        ]}
      />
      <PageHeader
        title="MiApoyoBot"
        description="Rastreador transparente de vacantes públicas en sitios oficiales de empresas en Chile. Respeta robots.txt, limita la frecuencia de consulta y ofrece retiro inmediato."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/fuentes", label: "Fuentes" },
        ]}
      />

      <div className="container-page max-w-4xl space-y-10 py-10">
        <section aria-labelledby="identidad-t" className="space-y-3">
          <h2 id="identidad-t" className="text-2xl font-semibold">
            Identificación del agente
          </h2>
          <p className="leading-relaxed text-muted-foreground">
            Todas las solicitudes automatizadas de MiApoyo.cl se identifican con el siguiente encabezado{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-sm text-foreground">User-Agent</code>:
          </p>
          <pre className="overflow-x-auto rounded-xl border bg-[#FAFAFA] p-4 text-sm text-foreground">
            <code>MiApoyoBot/1.0 (+https://miapoyo.cl/bot)</code>
          </pre>
        </section>

        <section aria-labelledby="frecuencia-t" className="space-y-3">
          <h2 id="frecuencia-t" className="text-2xl font-semibold">
            Frecuencia y alcance de las consultas
          </h2>
          <dl className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-foreground">Endpoints públicos de ATS y APIs</dt>
              <dd className="mt-1 text-sm text-muted-foreground">
                Máximo cada 6 horas, respetando encabezados <code className="text-foreground">ETag</code>,{" "}
                <code className="text-foreground">Last-Modified</code> y <code className="text-foreground">Retry-After</code>.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-foreground">Páginas de carreras (HTML)</dt>
              <dd className="mt-1 text-sm text-muted-foreground">
                Máximo cada 24 horas por dominio, con pausa mínima entre solicitudes y respeto estricto a{" "}
                <code className="text-foreground">Crawl-delay</code>.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-foreground">Datos extraídos (nivel público)</dt>
              <dd className="mt-1 text-sm text-muted-foreground">
                Solo título del cargo, empresa, ubicación, modalidad, habilidades detectadas y un resumen de hasta 280
                caracteres. Nunca mostramos la descripción completa sin autorización expresa.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-foreground">Enlace a la postulación</dt>
              <dd className="mt-1 text-sm text-muted-foreground">
                Cada aviso enlaza directamente a la página oficial de la empresa para postular. No recopilamos datos de
                postulantes en nombre de terceros.
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="bloquear-t" className="space-y-3">
          <h2 id="bloquear-t" className="text-2xl font-semibold">
            Cómo bloquear MiApoyoBot en robots.txt
          </h2>
          <p className="leading-relaxed text-muted-foreground">
            MiApoyoBot consulta el archivo <code className="text-foreground">robots.txt</code> antes de acceder a
            cualquier dominio. Si prefieres excluir tu sitio o una ruta específica, agrega estas líneas:
          </p>
          <pre className="overflow-x-auto rounded-xl border bg-[#FAFAFA] p-4 text-sm text-foreground">
            <code>{`User-agent: MiApoyoBot\nDisallow: /`}</code>
          </pre>
        </section>

        <section aria-labelledby="retiro-t" className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6 sm:p-8">
          <h2 id="retiro-t" className="text-xl font-semibold text-foreground">
            Retiro inmediato o conexión directa
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Si representas a una empresa y quieres retirar de inmediato todas las vacantes asociadas a tu dominio,
            puedes solicitarlo en línea con verificación automática por correo corporativo, registro DNS o archivo.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/empresas/retirar"
              className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
            >
              Solicitar retiro de avisos
            </Link>
            <Link
              href="/empresas/conectar"
              className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-5 text-sm font-medium text-foreground hover:border-foreground"
            >
              Conectar ATS con autorización
            </Link>
            <Link
              href="/fuentes"
              className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-5 text-sm font-medium text-foreground hover:border-foreground"
            >
              Ver registro de fuentes
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            Contacto técnico y de cumplimiento:{" "}
            <a href={`mailto:${contactEmail}`} className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
              {contactEmail}
            </a>
            .
          </p>
        </section>
      </div>

      <ContextualLinksBar excludePath="/bot" />
    </>
  )
}

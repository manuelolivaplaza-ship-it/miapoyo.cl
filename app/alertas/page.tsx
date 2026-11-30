import Link from "next/link"
import { Suspense } from "react"
import { AlertsManager } from "@/components/alerts/alerts-manager"
import { GuideFaqList } from "@/components/guides/guide-faq"
import { SourcesStatus } from "@/components/jobs/sources-status"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { LoadingRows } from "@/components/site/states"
import { cargoOptions, regionOptions } from "@/lib/alerts/options"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { alertasWebApplicationSchema } from "@/lib/structured-data/alertas"

export const metadata = buildMetadata({
  title: "Alertas de empleo gratis en Chile",
  description:
    "Guarda qué cargo, región y sueldo buscas y recibe avisos en MiApoyo cuando aparezcan ofertas con calce alto.",
  path: "/alertas",
  ogKicker: "Alertas de empleo",
})

const faq = [
  {
    question: "¿Las alertas cuestan algo?",
    answer: "No. Crear y guardar alertas es gratis y no pedimos tarjeta.",
  },
  {
    question: "¿Me llegan correos o notificaciones?",
    answer:
      "Los avisos de calce alto aparecen en la campana y la bandeja de MiApoyo. Correo y push están en preparación.",
  },
  {
    question: "¿De dónde salen las ofertas?",
    answer:
      "Solo de fuentes que permiten reutilizar sus avisos. Jobicy aporta avisos remotos y la tabla muestra el estado de las otras fuentes.",
  },
  {
    question: "¿Postulan por mí?",
    answer: "No. Te avisamos y tú postulas en el sitio donde se publicó la oferta.",
  },
  {
    question: "¿Dónde se guardan mis alertas?",
    answer:
      "En este navegador. Si cambias de equipo o borras los datos del sitio, se pierden. Puedes exportarlas o borrarlas desde Mis ofertas.",
  },
  {
    question: "¿Por qué no sacan avisos de Computrabajo, Indeed o LinkedIn?",
    answer:
      "Porque sus términos no lo permiten y MiApoyo no extrae avisos de sitios que lo prohíben.",
  },
]

export default function AlertasPage() {
  return (
    <>
      <JsonLd
        data={[
          alertasWebApplicationSchema(),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Alertas de empleo", path: "/alertas" },
          ]),
          faqSchema(faq),
        ]}
      />
      <PageHeader
        crumbs={[{ href: "/", label: "Inicio" }]}
        title="Alertas de empleo gratis en Chile"
        description="Guarda tu perfil de búsqueda y recibe avisos dentro de MiApoyo cuando detectemos ofertas con calce alto."
      >
        <Link href="/empleos/mis-ofertas" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/85">Configurar mi búsqueda</Link>
        <Link href="/empleos/avisos" className="mt-4 ml-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Ver mis avisos</Link>
      </PageHeader>
      <div className="container-page grid gap-14 py-10">
        <section aria-labelledby="estado" className="grid gap-6 md:grid-cols-2">
          <h2 id="estado" className="sr-only">
            Qué funciona hoy y qué viene
          </h2>
          <div className="rounded-xl border p-5">
            <h3 className="font-semibold">Funciona hoy</h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
              <li>Guardar un perfil con cargo, región, modalidad, jornada y sueldo mínimo.</li>
              <li>Detectar coincidencias de calce alto desde fuentes autorizadas.</li>
              <li>Revisar la campana y la bandeja dentro de la app.</li>
              <li>Exportar o borrar tus datos cuando quieras.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-dashed p-5">
            <h3 className="font-semibold">
              Próximamente
            </h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
              <li>Avisos por correo.</li>
              <li>Notificaciones en el navegador.</li>
              <li>Guardar tus alertas en una cuenta, para verlas desde cualquier equipo.</li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="crear" className="scroll-mt-24">
          <h2 id="crear" className="mb-6 text-2xl font-semibold tracking-tight">
            Preferencias anteriores
          </h2>
          <details className="rounded-xl border p-4">
            <summary className="min-h-10 text-sm font-medium">Ver mis preferencias anteriores</summary>
            <p className="mb-3 text-sm text-muted-foreground">Los avisos nuevos se configuran desde Mis ofertas.</p>
            <Suspense fallback={<LoadingRows rows={3} label="Cargando alertas" />}>
              <AlertsManager cargos={cargoOptions()} regions={regionOptions()} />
            </Suspense>
          </details>
        </section>

        <section aria-labelledby="fuentes" className="max-w-3xl">
          <h2 id="fuentes" className="text-2xl font-semibold tracking-tight">
            De dónde vienen las ofertas
          </h2>
          <p className="mt-3 text-muted-foreground">
            Solo usamos fuentes que permiten reutilizar sus avisos por escrito: una API pública con términos que lo
            admitan, un feed autorizado o un acuerdo con el empleador.
          </p>
          <div className="mt-5">
            <SourcesStatus />
          </div>
        </section>

        <section aria-labelledby="privacidad" className="max-w-3xl">
          <h2 id="privacidad" className="text-2xl font-semibold tracking-tight">
            Privacidad
          </h2>
          <p className="mt-3 text-muted-foreground">
            Tus alertas se guardan solo en tu navegador. No las vemos y no las medimos con datos personales: los
            eventos de uso registran el cargo, la región y la frecuencia, nunca quién eres. Puedes exportarlas o
            borrarlas desde tu{" "}
            <Link href="/panel" className="underline underline-offset-4 hover:no-underline">
              panel
            </Link>
            . Más detalle en la{" "}
            <Link href="/privacidad" className="underline underline-offset-4 hover:no-underline">
              política de privacidad
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="faq" className="max-w-3xl">
          <h2 id="faq" className="text-2xl font-semibold tracking-tight">
            Preguntas frecuentes
          </h2>
          <GuideFaqList items={faq} />
        </section>
      </div>
    </>
  )
}

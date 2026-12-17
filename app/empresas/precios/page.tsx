import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import {
  buildMiApoyoComparisonRow,
  factLabel,
  getEmployerCompetitorsData,
  getLatestCompetitorsVerifiedDate,
  getPublishedFacts,
} from "@/lib/empresas/competitors"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

const PAGE_TITLE = "Cuánto cuesta publicar un aviso de trabajo en Chile"
const PAGE_DESC =
  "Compara opciones gratuitas y pagadas para publicar empleo en Chile: MiApoyo, LinkedIn, Get on Board, Laborum, Computrabajo, Trabajando.com, Chiletrabajos, Redte, Ulvior, CazVid y BNE."

const baseMeta = buildMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/empresas/precios",
  ogKicker: "Comparativa de costos",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: PAGE_TITLE },
  openGraph: {
    ...baseMeta.openGraph,
    title: PAGE_TITLE,
  },
  twitter: {
    ...baseMeta.twitter,
    title: PAGE_TITLE,
  },
}

const FAQS = [
  {
    question: "¿Qué portales permiten publicar avisos de trabajo gratis en Chile?",
    answer:
      "MiApoyo.cl (100 % gratis para las empresas), la Bolsa Nacional de Empleo (BNE), Chiletrabajos, Redte, Ulvior y CazVid permiten publicar avisos sin costo; LinkedIn, Laborum y Computrabajo ofrecen publicaciones gratuitas con límites de avisos o postulaciones visibles, mientras que Trabajando.com y Get on Board operan con planes pagos.",
  },
  {
    question: "¿Por qué MiApoyo no cobra por ver postulaciones ni por publicar?",
    answer:
      "MiApoyo es 100 % gratis para las empresas y está orientado a la transparencia laboral en Chile. Las empresas verificadas publican directamente, cargan planillas o conectan su ATS sin tope de postulaciones visibles.",
  },
  {
    question: "¿De dónde salen los precios y condiciones de los otros portales?",
    answer:
      "Cada dato proviene exclusivamente de las páginas públicas oficiales de cada portal en la fecha de verificación indicada junto al enlace de fuente.",
  },
]

export default function EmpresasPreciosPage() {
  const data = getEmployerCompetitorsData()
  const miapoyo = buildMiApoyoComparisonRow()
  const lastVerified = getLatestCompetitorsVerifiedDate()
  const monthYear = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" }).format(
    new Date(`${lastVerified}T12:00:00Z`),
  )

  const faqLd = faqSchema(FAQS)
  const breadcrumbLd = breadcrumbSchema([
    { name: "Inicio", path: "/" },
    { name: "Empresas", path: "/empresas" },
    { name: "Precios para publicar empleo", path: "/empresas/precios" },
  ])

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={faqLd} />
      <JsonLd data={breadcrumbLd} />

      <header className="space-y-4 border-b border-black/[0.08] pb-8">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Actualizado {monthYear} · Verificado al {lastVerified}
        </p>
        <h1 className="display text-[clamp(2rem,4.5vw,3rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Cuánto cuesta publicar un aviso de trabajo en Chile ({monthYear})
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          MiApoyo es 100 % gratis para las empresas. Revisa la comparativa basada únicamente en páginas públicas de cada
          portal: qué ofrece el plan gratuito, qué límites aplica y qué precios públicos informa.
        </p>
      </header>

      <section className="mt-8 overflow-x-auto rounded-2xl border border-black/[0.09] bg-background">
        <table className="w-full min-w-[760px] text-left text-xs sm:text-sm">
          <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Portal</th>
              <th className="px-4 py-3 font-medium">¿Publicar gratis?</th>
              <th className="px-4 py-3 font-medium">Límites del plan gratis</th>
              <th className="px-4 py-3 font-medium">Planes pagos / precio público</th>
              <th className="px-4 py-3 font-medium">Fuente verificada</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            <tr className="bg-[#FAFAFA]/60">
              <td className="px-4 py-3 font-semibold text-foreground">{miapoyo.nombre}</td>
              <td className="px-4 py-3 text-foreground">{miapoyo.publicacionGratis}</td>
              <td className="px-4 py-3 text-muted-foreground">{miapoyo.limitePlanGratis}</td>
              <td className="px-4 py-3 text-muted-foreground">{miapoyo.planesPagos}</td>
              <td className="px-4 py-3 text-xs text-muted-foreground">
                <Link href="/empresas/publicar" className="underline underline-offset-2">
                  Condiciones MiApoyo
                </Link>
              </td>
            </tr>
            {data.portales.map((portal) => {
              const publishedFacts = getPublishedFacts(portal)
              if (publishedFacts.length === 0) return null
              const gratis = factLabel(portal, "publicacionGratis")
              const limite = factLabel(portal, "limitePlanGratis") ?? factLabel(portal, "condicionesGratis")
              const duracion = factLabel(portal, "duracionGratis")
              const pago = factLabel(portal, "planesPagos")
              const uniqueSources = Array.from(
                new Map(publishedFacts.map((f) => [`${f.fuente}::${f.verificadoEl}`, f])).values(),
              )

              return (
                <tr key={portal.id}>
                  <td className="px-4 py-3 font-medium text-foreground">{portal.nombre}</td>
                  <td className="px-4 py-3 text-foreground">{gratis?.valor ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {[limite?.valor, duracion?.valor].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{pago?.valor ?? "—"}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    <div className="flex flex-col gap-1">
                      {uniqueSources.map((src) => (
                        <a
                          key={`${src.fuente}-${src.verificadoEl}`}
                          href={src.fuente}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-track="competitor_source_click"
                          data-section={`precios-${portal.id}`}
                          className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                        >
                          <span>Verificado {src.verificadoEl}</span>
                          <ExternalLinkIcon className="size-3" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section className="mt-10 space-y-4 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-6">
        <h2 className="text-lg font-semibold text-foreground">Cómo elegir dónde publicar según tu empresa</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>
            <strong className="text-foreground">Presupuesto acotado o pymes:</strong> prioriza canales sin pago por
            desbloqueo de CV como MiApoyo.cl o la BNE para no quedar bloqueado al recibir más de 5 o 10 postulaciones.
          </li>
          <li>
            <strong className="text-foreground">Volumen alto de vacantes o uso de ATS:</strong> si ya utilizas
            Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR o Buk, puedes conectarlos gratis
            en MiApoyo o subir planillas Excel/CSV.
          </li>
          <li>
            <strong className="text-foreground">Búsquedas masivas con base histórica cerrada:</strong> algunos portales
            pagos cuentan con bases de CV cerradas y servicios de difusión adicionales si tu presupuesto lo contempla.
          </li>
        </ul>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Publicar gratis en MiApoyo</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/empresas/portales-de-empleo-chile"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Ver guía de portales para empresas
          </Link>
          <Link
            href="/empresas/alternativa-a-laborum"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Alternativa a Laborum
          </Link>
          <Link
            href="/empresas/alternativa-a-computrabajo"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Alternativa a Computrabajo
          </Link>
          <Link
            href="/empresas/guias/como-publicar-una-oferta-de-trabajo"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Guía: cómo publicar oferta
          </Link>
          <Link
            href="/empresas/guias/como-redactar-un-aviso-de-trabajo"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Guía: cómo redactar aviso
          </Link>
          <Link
            href="/empresas/guias/como-reclutar-personal"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Guía: cómo reclutar personal
          </Link>
        </div>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Preguntas frecuentes sobre costos</h2>
        <div className="divide-y divide-black/[0.08] rounded-2xl border border-black/[0.09] bg-background">
          {FAQS.map((item) => (
            <div key={item.question} className="space-y-1.5 p-5">
              <h3 className="text-sm font-semibold text-foreground sm:text-base">{item.question}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">{data.avisoMarcas}</p>
      <ContextualLinksBar excludePath="/empresas/precios" />
    </main>
  )
}

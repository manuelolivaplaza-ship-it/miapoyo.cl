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
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

const PAGE_TITLE = "Portales de empleo en Chile para empresas · MiApoyo"
const PAGE_DESC =
  "Guía de portales de empleo para empresas en Chile: dónde publicar ofertas de trabajo gratis o pagadas según presupuesto, volumen y uso de ATS."

const baseMeta = buildMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/empresas/portales-de-empleo-chile",
  ogKicker: "Empresas",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: PAGE_TITLE },
  openGraph: { ...baseMeta.openGraph, title: PAGE_TITLE },
  twitter: { ...baseMeta.twitter, title: PAGE_TITLE },
}

const COMPARE_PATHS: Record<string, string> = {
  laborum: "/empresas/alternativa-a-laborum",
  computrabajo: "/empresas/alternativa-a-computrabajo",
  trabajando: "/empresas/alternativa-a-trabajando",
  chiletrabajos: "/empresas/alternativa-a-chiletrabajos",
}

export default function PortalesEmpleoChileEmpresasPage() {
  const data = getEmployerCompetitorsData()
  const miapoyo = buildMiApoyoComparisonRow()
  const lastVerified = getLatestCompetitorsVerifiedDate()
  const monthYear = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" }).format(
    new Date(`${lastVerified}T12:00:00Z`),
  )

  const breadcrumbLd = breadcrumbSchema([
    { name: "Inicio", path: "/" },
    { name: "Empresas", path: "/empresas" },
    { name: "Portales de empleo para empresas", path: "/empresas/portales-de-empleo-chile" },
  ])

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={breadcrumbLd} />

      <header className="space-y-4 border-b border-black/[0.08] pb-8">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Guía comparativa · {monthYear}
        </p>
        <h1 className="display text-[clamp(2rem,4.5vw,3rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Portales de empleo en Chile para empresas: dónde publicar ofertas de trabajo ({monthYear})
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          MiApoyo es 100 % gratis para las empresas. Revisa los principales sitios para publicar ofertas de trabajo en
          Chile, sus condiciones gratuitas o pagadas verificadas en fuentes públicas y cuándo conviene cada opción.
        </p>
      </header>

      <section className="mt-8 overflow-x-auto rounded-2xl border border-black/[0.09] bg-background">
        <table className="w-full min-w-[740px] text-left text-xs sm:text-sm">
          <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Portal</th>
              <th className="px-4 py-3 font-medium">Publicación gratis</th>
              <th className="px-4 py-3 font-medium">Condición clave o planes</th>
              <th className="px-4 py-3 font-medium">Comparativa / Fuente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            <tr className="bg-[#FAFAFA]/60">
              <td className="px-4 py-3 font-semibold text-foreground">{miapoyo.nombre}</td>
              <td className="px-4 py-3 text-foreground">{miapoyo.publicacionGratis}</td>
              <td className="px-4 py-3 text-muted-foreground">{miapoyo.limitePlanGratis}</td>
              <td className="px-4 py-3 text-xs">
                <Link href="/empresas/publicar" className="font-medium underline underline-offset-2">
                  Publicar gratis
                </Link>
              </td>
            </tr>
            {data.portales.map((portal) => {
              const publishedFacts = getPublishedFacts(portal)
              if (publishedFacts.length === 0) return null
              const gratis = factLabel(portal, "publicacionGratis")
              const detail =
                factLabel(portal, "limitePlanGratis") ??
                factLabel(portal, "planesPagos") ??
                factLabel(portal, "condicionesGratis")
              const comparePath = COMPARE_PATHS[portal.id]
              const uniqueSources = Array.from(
                new Map(publishedFacts.map((f) => [`${f.fuente}::${f.verificadoEl}`, f])).values(),
              )

              return (
                <tr key={portal.id}>
                  <td className="px-4 py-3 font-medium text-foreground">{portal.nombre}</td>
                  <td className="px-4 py-3 text-foreground">{gratis?.valor ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{detail?.valor ?? "—"}</td>
                  <td className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      {comparePath && (
                        <Link href={comparePath} className="font-medium underline underline-offset-2">
                          MiApoyo vs {portal.nombre}
                        </Link>
                      )}
                      {uniqueSources.map((src) => (
                        <a
                          key={`${src.fuente}-${src.verificadoEl}`}
                          href={src.fuente}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-track="competitor_source_click"
                          data-section={`portales-${portal.id}`}
                          className="inline-flex items-center gap-1 text-muted-foreground underline underline-offset-2 hover:text-foreground"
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

      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5">
          <h2 className="text-base font-semibold text-foreground">Portales gratuitos y estatales</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            MiApoyo es 100 % gratis para las empresas (con carga Excel/CSV, conexión de 8 ATS y referencia salarial INE).
            En el ecosistema chileno también existen la Bolsa Nacional de Empleo (BNE, portal público del Estado) y
            portales gratuitos emergentes como Redte, Ulvior y CazVid, además de Chiletrabajos.
          </p>
        </div>
        <div className="space-y-2 rounded-2xl border border-black/[0.09] bg-background p-5">
          <h2 className="text-base font-semibold text-foreground">Portales freemium, tech y corporativos</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            LinkedIn, Laborum y Computrabajo ofrecen publicaciones gratuitas con límites de vacantes activas o CV
            visibles; Get on Board se enfoca en tecnología con planes pagos, y Trabajando.com requiere pago por Webpay o
            planes corporativos.
          </p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/empresas/precios"
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
        >
          <span>Ver comparativa detallada de precios</span>
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/empresas/publicar"
          className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
        >
          Publicar ofertas de empleo gratis
        </Link>
        <Link
          href="/empresas/guias/como-publicar-una-oferta-de-trabajo"
          className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
        >
          Cómo publicar una oferta
        </Link>
        <Link
          href="/empresas/guias/como-redactar-un-aviso-de-trabajo"
          className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
        >
          Cómo redactar un aviso
        </Link>
        <Link
          href="/empresas/guias/como-reclutar-personal"
          className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
        >
          Cómo reclutar personal
        </Link>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">{data.avisoMarcas}</p>
      <ContextualLinksBar excludePath="/empresas/portales-de-empleo-chile" />
    </main>
  )
}

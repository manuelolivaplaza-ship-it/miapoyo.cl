import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import {
  buildMiApoyoComparisonRow,
  factLabel,
  getEmployerCompetitor,
  getEmployerCompetitorsData,
  getLatestCompetitorsVerifiedDate,
  isCompetitorComparisonIndexable,
} from "@/lib/empresas/competitors"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export interface ComparisonPageConfig {
  competitorId: string
  path: string
  shortBrand: string
  h2Topics: Array<{ heading: string; body: string }>
  whenCompetitorFits: string
  whenMiApoyoFits: string
  faqs: Array<{ question: string; answer: string }>
}

export function buildComparisonMetadata(config: ComparisonPageConfig): Metadata {
  const portal = getEmployerCompetitor(config.competitorId)
  const indexable = portal ? isCompetitorComparisonIndexable(portal) : false
  const fullTitle = `Alternativa gratis a ${config.shortBrand}: MiApoyo vs ${config.shortBrand}`
  const title =
    fullTitle.length <= 60
      ? fullTitle
      : `Alternativa gratis a ${config.shortBrand} · MiApoyo`
  const description = `Compara MiApoyo.cl vs ${config.shortBrand} para publicar ofertas de trabajo en Chile: costos públicos, límites del plan gratis y conexión ATS.`

  const base = buildMetadata({
    title,
    description: description.slice(0, 155),
    path: config.path,
    noindex: !indexable,
    ogKicker: "Comparativa empleadores",
  })

  return {
    ...base,
    title: { absolute: title },
    openGraph: { ...base.openGraph, title },
    twitter: { ...base.twitter, title },
  }
}

export function CompetitorComparisonPage({ config }: { config: ComparisonPageConfig }) {
  const data = getEmployerCompetitorsData()
  const portal = getEmployerCompetitor(config.competitorId)
  if (!portal) return null

  const miapoyo = buildMiApoyoComparisonRow()
  const lastVerified = portal.hechos[0]?.verificadoEl ?? getLatestCompetitorsVerifiedDate()
  const monthYear = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" }).format(
    new Date(`${lastVerified}T12:00:00Z`),
  )

  const gratis = factLabel(portal, "publicacionGratis")
  const limite = factLabel(portal, "limitePlanGratis") ?? factLabel(portal, "condicionesGratis")
  const duracion = factLabel(portal, "duracionGratis")
  const pagos = factLabel(portal, "planesPagos")

  const rows = [
    ...(gratis
      ? [
          {
            criterio: "Publicación gratuita",
            miapoyo: miapoyo.publicacionGratis,
            competidor: gratis.valor,
            fact: gratis,
          },
        ]
      : []),
    ...(limite || duracion
      ? [
          {
            criterio: "Límites del plan gratis",
            miapoyo: miapoyo.limitePlanGratis,
            competidor: [limite?.valor, duracion?.valor].filter(Boolean).join(" · "),
            fact: limite ?? duracion,
          },
        ]
      : []),
    ...(pagos
      ? [
          {
            criterio: "Planes pagos / precios públicos",
            miapoyo: miapoyo.planesPagos,
            competidor: pagos.valor,
            fact: pagos,
          },
        ]
      : []),
    {
      criterio: "Verificación de empresa",
      miapoyo: miapoyo.verificacionEmpresa,
      competidor: "Según condiciones del portal",
      fact: undefined,
    },
    {
      criterio: "Conexión de ATS y feeds",
      miapoyo: miapoyo.atsSoportados,
      competidor: "Según plan del portal",
      fact: undefined,
    },
    {
      criterio: "Referencia salarial INE",
      miapoyo: miapoyo.referenciaSalarial,
      competidor: "No incluida de forma estándar",
      fact: undefined,
    },
  ]

  const faqLd = faqSchema(config.faqs)
  const breadcrumbLd = breadcrumbSchema([
    { name: "Inicio", path: "/" },
    { name: "Empresas", path: "/empresas" },
    { name: `Alternativa a ${config.shortBrand}`, path: config.path },
  ])

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={faqLd} />
      <JsonLd data={breadcrumbLd} />

      <header className="space-y-4 border-b border-black/[0.08] pb-8">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Comparativa verificada · {monthYear}
        </p>
        <h1 className="display text-[clamp(2rem,4.5vw,3rem)] leading-[1.04] tracking-[-0.02em] text-foreground">
          Alternativa gratis a {portal.nombre} para publicar avisos: MiApoyo vs {portal.nombre} ({monthYear})
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          MiApoyo es 100 % gratis para las empresas. Comparación directa con datos públicos verificados sobre publicación
          gratuita, límites y condiciones para empresas en Chile.
        </p>
      </header>

      <section className="mt-8 overflow-x-auto rounded-2xl border border-black/[0.09] bg-background">
        <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
          <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Criterio</th>
              <th className="px-4 py-3 font-medium">MiApoyo.cl</th>
              <th className="px-4 py-3 font-medium">{portal.nombre}</th>
              <th className="px-4 py-3 font-medium">Fuente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            {rows.map((r) => (
              <tr key={r.criterio}>
                <td className="px-4 py-3 font-medium text-foreground">{r.criterio}</td>
                <td className="px-4 py-3 text-foreground">{r.miapoyo}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.competidor}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {r.fact ? (
                    <a
                      href={r.fact.fuente}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-track="competitor_source_click"
                      data-section={`alt-${portal.id}`}
                      className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                    >
                      <span>{r.fact.verificadoEl}</span>
                      <ExternalLinkIcon className="size-3" aria-hidden="true" />
                    </a>
                  ) : (
                    "Sin enlace"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        <article className="space-y-2 rounded-2xl border border-black/[0.09] bg-background p-5">
          <h2 className="text-base font-semibold text-foreground">Cuándo conviene {portal.nombre}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{config.whenCompetitorFits}</p>
        </article>
        <article className="space-y-2 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5">
          <h2 className="text-base font-semibold text-foreground">Cuándo conviene MiApoyo.cl</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{config.whenMiApoyoFits}</p>
        </article>
      </section>

      <section className="mt-10 space-y-5">
        {config.h2Topics.map((topic) => (
          <div key={topic.heading} className="space-y-1.5 rounded-2xl border border-black/[0.09] bg-background p-5">
            <h2 className="text-base font-semibold text-foreground">{topic.heading}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{topic.body}</p>
          </div>
        ))}
      </section>

      <section className="mt-10 space-y-4 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-6">
        <h2 className="text-lg font-semibold text-foreground">Cómo empezar gratis en MiApoyo en 3 pasos</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Ingresa a /empresas/publicar o conecta tu tablero ATS desde /empresas/conectar.</li>
          <li>Valida tu empresa con RUT chileno (módulo 11) o correo corporativo y pasa la verificación anti-estafa.</li>
          <li>Gestiona postulaciones, cargas masivas Excel/CSV y cierres desde /empresas/panel.</li>
        </ol>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Publicar ofertas de empleo gratis</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/empresas/precios"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Ver tabla de precios completa
          </Link>
        </div>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Preguntas frecuentes</h2>
        <div className="divide-y divide-black/[0.08] rounded-2xl border border-black/[0.09] bg-background">
          {config.faqs.map((item) => (
            <div key={item.question} className="space-y-1.5 p-5">
              <h3 className="text-sm font-semibold text-foreground sm:text-base">{item.question}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">{data.avisoMarcas}</p>
      <ContextualLinksBar excludePath={config.path} />
    </main>
  )
}

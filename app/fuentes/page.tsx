import fs from "node:fs/promises"
import path from "node:path"
import Link from "next/link"
import { Suspense } from "react"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { Badge } from "@/components/ui/badge"
import { getDefaultSeedSources, SEED_VERIFIED_AT } from "@/lib/jobs/seed-sources"
import fuentesCandidatasV8cJson from "@/data/config/fuentes-candidatas-v8c.json"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { resolveCompanyProfileSlug } from "@/lib/jobs/company-eligibility"
import { getSource, longDate, rollingQuarterLabel, sources } from "@/lib/data/official"
import type { Source } from "@/lib/data/schema"
import { offerSources } from "@/lib/jobs/sources"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { humanFacetLinkLabel } from "@/lib/seo/facet-labels"
import { empleosFacetasWithHysteresis } from "@/lib/sitemaps/segments/empleos-facetas"
import { empresasFromOffersWithHysteresis } from "@/lib/sitemaps/segments/empresas"

export const metadata = buildMetadata({
  title: "Fuentes y licencias de los datos",
  description:
    "Qué fuentes usa MiApoyo, con qué licencia, cuándo se descargaron por última vez y cuáles quedan fuera hasta tener permiso de reutilización.",
  path: "/fuentes",
  ogKicker: "Transparencia",
})

const STATUS_LABEL: Record<Source["status"], string> = {
  activa: "Activa",
  pendiente: "Pendiente",
  excluida: "Excluida",
}

const OFFER_STATUS_LABEL: Record<string, string> = {
  activa: "Activa",
  pendiente: "Pendiente",
  excluida: "Excluida",
}

const GRANULARITY_LABEL: Record<Source["id"], string> = {
  "ine-esi": "Gran grupo ocupacional CIUO (1 dígito) y total regional",
  "ine-ene": "Gran grupo ocupacional CIUO (1 dígito) y región",
  "ine-ipc": "Índice nacional mensual",
  "bcentral-bde": "Índice nacional mensual",
  "mdsf-casen": "Ocupación CIUO-08 a 4 dígitos (oficio4_08) y región",
  "empleos-publicos": "Cargo específico público con renta publicada",
  "transparencia-eus": "Cargo, estamento y grado (Escala Única de Sueldos)",
  bne: "Aviso individual (renta declarada cuando el empleador la informa)",
  "sence-sabe": "Ocupación CIUO-08 a 4 dígitos (habilidades y demanda)",
  "mifuturo-sies": "Carrera genérica e institución de educación superior",
  "sp-afc": "Rama de actividad, tamaño de empresa y región (sin cargo)",
}

function statusReason(s: Source) {
  if (s.status === "activa") return "Su licencia permite reutilizar los datos y ya alimenta las cifras publicadas."
  if (s.status === "excluida")
    return "No pudimos confirmar que sus términos permitan reutilizar los datos, así que no se usa."
  if (s.id === "bcentral-bde") return "Sirve como alternativa para el IPC. Todavía no se usa."
  return "No publica una licencia de reutilización. Sus datos aparecen como «sin dato» hasta tener permiso."
}

// El campo `notes` de la fuente del Banco Central es una nota interna de trabajo.
const hideNotes: Source["id"][] = ["bcentral-bde"]

function period(s: Source) {
  if (!s.latestPeriod) return "sin dato"
  return /^\d{4}-\d{2}\/\d{4}-\d{2}$/.test(s.latestPeriod) ? rollingQuarterLabel(s.latestPeriod) : s.latestPeriod
}

async function loadPublicJobRegistrySummary() {
  const hiddenDomains = new Set<string>()
  const retiredDomains = new Set<string>()

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  let dbActiveSources: Array<{
    id: string
    nombre: string
    ats: string | null
    dominio_empresa: string | null
    estado: string
    avisos_vigentes_chile: number
    ultima_corrida: string | null
  }> = []

  if (supabaseUrl && serviceKey) {
    try {
      const headers = {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Accept: "application/json",
      }
      const [optoutRes, sourcesRes] = await Promise.all([
        fetch(
          `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_source_optouts?select=domain,hide_name,status&status=in.(pending,confirmed)`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3500) },
        ),
        fetch(
          `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/miapoyo_job_sources?select=id,nombre,ats,dominio_empresa,estado,avisos_vigentes_chile,ultima_corrida&limit=300`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3500) },
        ),
      ])

      if (optoutRes.ok) {
        const rows = (await optoutRes.json()) as Array<{ domain?: string; hide_name?: boolean }>
        if (Array.isArray(rows)) {
          for (const row of rows) {
            if (!row.domain) continue
            const dom = row.domain.toLowerCase().replace(/^www\./, "")
            retiredDomains.add(dom)
            if (row.hide_name) hiddenDomains.add(dom)
          }
        }
      }

      if (sourcesRes.ok) {
        const rows = (await sourcesRes.json()) as typeof dbActiveSources
        if (Array.isArray(rows)) dbActiveSources = rows
      }
    } catch {
      // Fallback a archivo semilla local.
    }
  }

  interface SnapshotLocationMetrics {
    nonRemoteTotal: number
    nonRemoteWithRegion: number
    pctNonRemoteWithRegion: number
    nonRemoteWithRecognizableCity: number
    nonRemoteWithComuna: number
    pctNonRemoteWithComuna: number
  }

  let snapshotCheckedAt: string | null = null
  let snapshotCount = 0
  let locationMetrics: SnapshotLocationMetrics | null = null
  const snapshotBySource = new Map<string, number>()

  try {
    const raw = await fs.readFile(path.join(process.cwd(), "data/generated/jobs-snapshot.json"), "utf8")
    const parsed = JSON.parse(raw) as
      | {
          generatedAt?: string
          checkedAt?: string
          offers?: Array<{ sourceId?: string }>
          locationMetrics?: SnapshotLocationMetrics
        }
      | Array<{ sourceId?: string }>
    if (Array.isArray(parsed)) {
      snapshotCount = parsed.length
      for (const item of parsed) {
        if (item.sourceId) snapshotBySource.set(item.sourceId, (snapshotBySource.get(item.sourceId) ?? 0) + 1)
      }
    } else if (parsed && typeof parsed === "object") {
      snapshotCheckedAt = parsed.generatedAt ?? parsed.checkedAt ?? null
      const offersList = Array.isArray(parsed.offers) ? parsed.offers : []
      snapshotCount = offersList.length
      for (const item of offersList) {
        if (item.sourceId) snapshotBySource.set(item.sourceId, (snapshotBySource.get(item.sourceId) ?? 0) + 1)
      }
      if (parsed.locationMetrics && typeof parsed.locationMetrics.nonRemoteTotal === "number") {
        locationMetrics = parsed.locationMetrics
      }
    }
  } catch {
    // Snapshot local opcional.
  }

  const publishedBySource = new Map<string, number>()
  let publishedTotal = 0
  let indexableFacets: { path: string; lastmod: string }[] = []
  let indexableEmpresas: { path: string; lastmod: string }[] = []
  const companyNames = new Map<string, string>()
  try {
    const liveCatalog = await getSearchCatalog({ includeInternational: false })
    publishedTotal = liveCatalog.offers.length
    for (const offer of liveCatalog.offers) {
      publishedBySource.set(offer.source.id, (publishedBySource.get(offer.source.id) ?? 0) + 1)
    }
    const chileOffers = liveCatalog.offers.filter(
      (o) => o.availability !== "closed" && !o.isInternationalRemote && o.source.id !== "jobicy",
    )
    for (const offer of chileOffers) {
      const slug = resolveCompanyProfileSlug(offer)
      const name = offer.company?.trim()
      if (slug && name && !companyNames.has(slug)) {
        companyNames.set(slug, name)
      }
    }
    indexableFacets = await empleosFacetasWithHysteresis(chileOffers)
    indexableEmpresas = await empresasFromOffersWithHysteresis(chileOffers)
    const aggs = await publishedJobAggregates()
    const aggLinks = aggs.flatMap((agg) => [
      { path: `/empleos/${agg.cargoSlug}`, lastmod: agg.through },
      { path: `/empleos/${agg.cargoSlug}/${agg.regionSlug}`, lastmod: agg.through },
    ])
    const seen = new Set(indexableFacets.map((f) => f.path))
    for (const item of aggLinks) {
      if (!seen.has(item.path)) {
        seen.add(item.path)
        indexableFacets.push(item)
      }
    }
  } catch {
    // Catalogo en vivo opcional.
  }

  const seedList = getDefaultSeedSources({ includePublicApis: true })
  const combined =
    dbActiveSources.length > 0
      ? dbActiveSources.map((s) => ({
          id: s.id,
          name: s.nombre,
          ats: s.ats ?? "ats",
          domain: s.dominio_empresa?.toLowerCase().replace(/^www\./, "") ?? "",
          estado: s.estado,
          chileCount: s.avisos_vigentes_chile,
          snapshotCount: snapshotBySource.get(s.id) ?? s.avisos_vigentes_chile,
          publishedCount: publishedBySource.get(s.id) ?? 0,
          lastRun: s.ultima_corrida,
        }))
      : seedList.map((s) => ({
          id: s.id,
          name: s.nombre,
          ats: s.ats,
          domain: s.dominioEmpresa.toLowerCase().replace(/^www\./, ""),
          estado: s.estado,
          chileCount: s.chileReportado ?? 0,
          snapshotCount: snapshotBySource.get(s.id) ?? 0,
          publishedCount: publishedBySource.get(s.id) ?? 0,
          lastRun: SEED_VERIFIED_AT,
        }))

  const visibleActive = combined.filter(
    (item) =>
      item.estado === "activa" &&
      (!item.domain || (!hiddenDomains.has(item.domain) && !retiredDomains.has(item.domain))),
  )
  const lastRunDate =
    snapshotCheckedAt ??
    visibleActive.map((s) => s.lastRun).filter((v): v is string => Boolean(v)).sort().reverse()[0] ??
    SEED_VERIFIED_AT

  return {
    activeCompanies: visibleActive,
    activeTotalChile: visibleActive.reduce((sum, s) => sum + (s.chileCount || 0), 0),
    blockedOrExcludedCount: combined.filter((s) => s.estado !== "activa").length,
    retiredHiddenCount: hiddenDomains.size,
    snapshotCount,
    publishedTotal,
    locationMetrics,
    indexableFacets,
    indexableEmpresas,
    companyNames,
    lastRunDate,
  }
}

async function JobSourcesRegistrySection() {
  const summary = await loadPublicJobRegistrySummary()
  const formattedLastRun = summary.lastRunDate ? longDate(summary.lastRunDate.slice(0, 10)) : "sin registro"

  return (
    <section aria-labelledby="ofertas-fuentes-t" className="mt-14 border-t pt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="ofertas-fuentes-t" className="text-2xl font-semibold">
            Fuentes de ofertas de empleo
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            MiApoyo solo indexa vacantes desde portales oficiales de empresas (ATS públicos), APIs con licencia
            explícita y publicación directa de empleadores. Excluimos bolsas privadas y agregadores externos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/bot"
            className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-4 text-sm font-medium text-foreground hover:border-black/25"
          >
            Sobre MiApoyoBot
          </Link>
          <Link
            href="/empresas/retirar"
            className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-4 text-sm font-medium text-white hover:bg-[#121210]/85"
          >
            Retirar avisos de mi empresa
          </Link>
        </div>
      </div>

      <dl className="mt-6 grid gap-4 rounded-xl border bg-[#FAFAFA] p-5 text-sm sm:grid-cols-4">
        <div>
          <dt className="font-medium text-foreground">Portales de empresas activos</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{summary.activeCompanies.length}</dd>
        </div>
        <div>
          <dt className="font-medium text-foreground">En snapshot / publicados</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">
            {summary.snapshotCount} / {summary.publishedTotal}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-foreground">Cobertura de ubicación (no remotos)</dt>
          <dd className="mt-1 text-sm text-muted-foreground tabular-nums">
            {summary.locationMetrics
              ? `${summary.locationMetrics.pctNonRemoteWithRegion} % región · ${summary.locationMetrics.pctNonRemoteWithComuna} % comuna`
              : "sin medición"}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-foreground">Última verificación</dt>
          <dd className="mt-1 text-sm text-muted-foreground">{formattedLastRun}</dd>
        </div>
      </dl>

      <ul className="mt-6 space-y-4">
        {offerSources.map((src) => (
          <li key={src.id} className="rounded-xl border p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-foreground">{src.name}</h3>
                {src.url && (
                  <p className="mt-0.5 text-xs text-muted-foreground break-all">{src.url}</p>
                )}
              </div>
              <Badge variant={src.status === "activa" ? "default" : "outline"}>
                {OFFER_STATUS_LABEL[src.status] ?? src.status}
              </Badge>
            </div>
            {src.notes && <p className="mt-2 text-sm text-muted-foreground">{src.notes}</p>}
            {src.attribution && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Atribución: </span>
                {src.attribution}
              </p>
            )}
          </li>
        ))}
      </ul>

      {summary.activeCompanies.length > 0 && (
        <div className="mt-8 space-y-3">
          <h3 className="text-base font-semibold text-foreground">
            Empresas con portal público activo ({summary.activeCompanies.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Si una empresa solicita su retiro con reserva de nombre, omitimos su razón social de este listado público.
          </p>
          <ul className="flex flex-wrap gap-2">
            {summary.activeCompanies.map((company) => (
              <li
                key={company.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#FAFAFA] px-3 py-1 text-xs text-foreground"
              >
                <span>{company.name}</span>
                <span className="text-muted-foreground">
                  · {company.ats} · {company.snapshotCount}/{company.publishedCount}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(summary.indexableFacets.length > 0 || summary.indexableEmpresas.length > 0) && (
        <nav
          aria-label="Directorios de empleo y empresas activos"
          className="mt-8 rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5"
        >
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Directorios verificados en Chile
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.indexableFacets.map((f) => (
              <Link
                key={f.path}
                href={f.path}
                className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-background px-3 text-xs text-foreground hover:border-black/25"
              >
                {humanFacetLinkLabel(f.path, summary.companyNames)}
              </Link>
            ))}
            {summary.indexableEmpresas.map((e) => (
              <Link
                key={e.path}
                href={e.path}
                className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-background px-3 text-xs text-foreground hover:border-black/25"
              >
                {humanFacetLinkLabel(e.path, summary.companyNames)}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </section>
  )
}

export default function FuentesPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Fuentes", path: "/fuentes" },
        ])}
      />
      <PageHeader
        title="Fuentes y licencias de los datos"
        description="Cada cifra de MiApoyo viene de una fuente oficial con permiso de reutilización. Aquí está el registro completo, incluidas las fuentes que no usamos."
        crumbs={[{ href: "/", label: "Inicio" }]}
      />
      <div className="container-page max-w-4xl py-10">
        <p className="leading-relaxed">
          No extraemos datos de portales privados de empleo. Si una fuente no publica una licencia que permita
          reutilizar sus datos, la dejamos fuera o mostramos «sin dato».{" "}
          <Link href="/metodologia#fuentes" className="underline underline-offset-4 hover:no-underline">
            Cómo usamos cada fuente en la metodología
          </Link>
          .
        </p>

        <ul className="mt-8 space-y-6">
          {sources.map((s) => {
            const src = getSource(s.id)
            return (
              <li key={s.id}>
                <article aria-labelledby={`${s.id}-t`} className="rounded-xl border p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 id={`${s.id}-t`} className="text-xl font-semibold">
                        {s.name}
                      </h2>
                      <p className="text-sm text-muted-foreground">{s.publisher}</p>
                    </div>
                    <Badge variant={s.status === "activa" ? "default" : "outline"}>{STATUS_LABEL[s.status]}</Badge>
                  </div>
                  <p className="mt-3">{statusReason(s)}</p>

                  <dl className="mt-5 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-medium">Fuente</dt>
                      <dd className="mt-1 break-words">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener"
                          className="underline underline-offset-4 hover:no-underline"
                        >
                          Sitio de la fuente<span className="sr-only"> (abre en una pestaña nueva)</span>
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Licencia</dt>
                      <dd className="mt-1">
                        {s.license.url ? (
                          <a
                            href={s.license.url}
                            target="_blank"
                            rel="noopener"
                            className="underline underline-offset-4 hover:no-underline"
                          >
                            {s.license.name}
                            <span className="sr-only"> (abre en una pestaña nueva)</span>
                          </a>
                        ) : (
                          s.license.name
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Reutilización permitida</dt>
                      <dd className="mt-1">{s.license.reuseAllowed ? "Sí" : "No confirmada"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Términos de uso</dt>
                      <dd className="mt-1">
                        <a
                          href={s.termsUrl}
                          target="_blank"
                          rel="noopener"
                          className="underline underline-offset-4 hover:no-underline"
                        >
                          Ver términos<span className="sr-only"> (abre en una pestaña nueva)</span>
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Última descarga</dt>
                      <dd className="mt-1">{s.lastDownload ? longDate(s.lastDownload) : "sin descarga"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Último periodo</dt>
                      <dd className="mt-1">{period(s)}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Frecuencia</dt>
                      <dd className="mt-1">{s.cadence}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Próxima publicación</dt>
                      <dd className="mt-1">{s.nextExpectedRelease ?? "sin fecha publicada"}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="font-medium">Nivel de granularidad</dt>
                      <dd className="mt-1">{GRANULARITY_LABEL[s.id]}</dd>
                    </div>
                  </dl>

                  {s.license.conditions && (
                    <p className="mt-5 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Condiciones: </span>
                      {s.license.conditions}
                    </p>
                  )}
                  {s.notes && !hideNotes.includes(s.id) && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Notas: </span>
                      {s.notes}
                    </p>
                  )}
                </article>
              </li>
            )
          })}
        </ul>

        <Suspense fallback={<div className="mt-14 h-48 animate-pulse rounded-xl border bg-[#FAFAFA]" />}>
          <JobSourcesRegistrySection />
        </Suspense>

        {Array.isArray((fuentesCandidatasV8cJson as { descartadas?: unknown[] }).descartadas) &&
          (fuentesCandidatasV8cJson as { descartadas: Array<{ fuente: string; motivo: string }> }).descartadas.length > 0 && (
            <section aria-labelledby="descartadas-t" className="mt-12 space-y-4">
              <h2 id="descartadas-t" className="text-xl font-semibold">
                Fuentes evaluadas y no usadas
              </h2>
              <p className="text-sm text-muted-foreground">
                Estas plataformas fueron revisadas y quedaron fuera del catálogo por restricciones técnicas, de{" "}
                <code>robots.txt</code> o de términos de uso. No enlazamos ni extraemos avisos de ellas.
              </p>
              <ul className="divide-y rounded-2xl border bg-background">
                {(fuentesCandidatasV8cJson as { descartadas: Array<{ fuente: string; motivo: string }> }).descartadas.map(
                  (item) => (
                    <li key={item.fuente} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3 text-sm">
                      <span className="font-medium text-foreground">{item.fuente}</span>
                      <span className="text-xs text-muted-foreground">{item.motivo}</span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          )}
      </div>
      <ContextualLinksBar excludePath="/fuentes" />
    </>
  )
}

import Link from "next/link"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { OtherPortalsBlock } from "@/components/jobs/other-portals-block"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { SourceNote } from "@/components/site/source-note"
import { cargos, groupName, regionName } from "@/lib/data/official"
import { salaryCells, salarySourceNote } from "@/lib/data/views"
import { formatCLP, formatNumber } from "@/lib/format"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { salaryLabel, slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { modalityLabels } from "@/lib/jobs/types"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { comunaNameBySlug } from "@/lib/seo/facet-labels"
import { siteConfig } from "@/lib/site"
import { isPublicoOrGetonboard } from "@/lib/structured-data/empleos"
import type { FaqItem } from "@/types"

export interface FacetChildLink {
  label: string
  href: string
}

interface FacetPageViewProps {
  title: string
  description: string
  intro: string
  path: string
  crumbLabel: string
  offers: CatalogOffer[]
  indexable: boolean
  searchHref: string
  childFacets: FacetChildLink[]
  faqs: FaqItem[]
  defaultGroupCode?: string
  omitPageHeader?: boolean
}

export function filterActiveChileOffers(offers: CatalogOffer[]): CatalogOffer[] {
  return offers.filter(
    (o) =>
      o.availability !== "closed" &&
      o.source.id !== "jobicy" &&
      !o.isInternationalRemote,
  )
}

export function fitFacetTitle(options: string[]): string {
  const ok = options.find((t) => t.length <= 50)
  if (ok) return ok
  const last = options[options.length - 1]
  if (last.length <= 50) return last
  const slice = last.slice(0, 50)
  const lastSpace = slice.lastIndexOf(" ")
  return (lastSpace > 18 ? slice.slice(0, lastSpace) : slice).replace(/[ ,.:]+$/, "")
}

export function formatComunaLabel(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

export function FacetPageView({
  title,
  description,
  intro,
  path,
  crumbLabel,
  offers,
  indexable,
  searchHref,
  childFacets,
  faqs,
  defaultGroupCode = "2",
  omitPageHeader = false,
}: FacetPageViewProps) {
  const totalCount = offers.length
  const listed = offers.slice(0, 20)

  const indexableDirectOffers = listed.filter(
    (o) =>
      o.fullDescriptionAllowed &&
      !isPublicoOrGetonboard(o) &&
      o.source.id !== "jobicy" &&
      !o.isInternationalRemote,
  )

  const collectionLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: `${siteConfig.url}${path}`,
    inLanguage: "es-CL",
    ...(indexable && indexableDirectOffers.length > 0
      ? {
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: indexableDirectOffers.length,
            itemListElement: indexableDirectOffers.map((offer, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: offer.title,
              url: `${siteConfig.url}/empleos/aviso/${encodeURIComponent(offer.id)}`,
            })),
          },
        }
      : {}),
  }

  // Top comunas
  const comunaCounts = new Map<string, { name: string; slug: string; count: number }>()
  for (const offer of offers) {
    if (!offer.comuna) continue
    const slug = slugifyCompany(offer.comuna)
    if (!slug) continue
    const prev = comunaCounts.get(slug)
    const displayName = comunaNameBySlug(slug) ?? offer.comuna
    comunaCounts.set(slug, { name: displayName, slug, count: (prev?.count ?? 0) + 1 })
  }
  const topComunas = [...comunaCounts.values()].sort((a, b) => b.count - a.count).slice(0, 6)

  // Porcentaje con sueldo publicado y rango (solo si >= 5 comparables CLP mensuales)
  const withSalaryCount = offers.filter((o) => Boolean(o.salary && (o.salary.min || o.salary.max))).length
  const salaryPct = totalCount > 0 ? Math.round((withSalaryCount / totalCount) * 100) : 0

  const clpMonthly = offers
    .filter((o) => o.salary?.currency === "CLP" && o.salary.period === "mes" && (o.salary.min || o.salary.max))
    .map((o) => ({
      min: o.salary!.min ?? o.salary!.max!,
      max: o.salary!.max ?? o.salary!.min!,
    }))
  const hasSalaryRange = clpMonthly.length >= 5
  const salaryMin = hasSalaryRange ? Math.min(...clpMonthly.map((s) => s.min)) : null
  const salaryMax = hasSalaryRange ? Math.max(...clpMonthly.map((s) => s.max)) : null

  // Top empresas contratando
  const companyCounts = new Map<string, { name: string; slug?: string; logoUrl?: string; logoUrl192?: string; count: number }>()
  for (const offer of offers) {
    if (!offer.company) continue
    const key = offer.company.trim().toLowerCase()
    const prev = companyCounts.get(key)
    companyCounts.set(key, {
      name: prev?.name ?? offer.company.trim(),
      slug: prev?.slug ?? offer.employerSlug,
      logoUrl: prev?.logoUrl ?? offer.companyLogoUrl,
      logoUrl192: prev?.logoUrl192 ?? offer.companyLogoUrl192,
      count: (prev?.count ?? 0) + 1,
    })
  }
  const topCompanies = [...companyCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5)

  // 3 cargos relacionados desde ofertas activas (con respaldo del catálogo oficial)
  const cargoCounts = new Map<string, number>()
  for (const offer of offers) {
    if (!offer.cargoSlug) continue
    cargoCounts.set(offer.cargoSlug, (cargoCounts.get(offer.cargoSlug) ?? 0) + 1)
  }
  const rankedCargoSlugs = [...cargoCounts.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug)
  const relatedCargos = cargos
    .filter((c) => rankedCargoSlugs.includes(c.slug))
    .concat(cargos.filter((c) => !rankedCargoSlugs.includes(c.slug)))
    .slice(0, 3)

  // Referencia salarial INE (etiquetada explícitamente)
  const refCargo = relatedCargos[0]
  const refGroupCode = refCargo?.ciuo.code.slice(0, 1) ?? defaultGroupCode
  const ineCell =
    (refCargo ? salaryCells(refCargo.ciuo.code, "nacional") : null) ??
    salaryCells(refGroupCode, "nacional")
  const ineSourceNote = ineCell ? salarySourceNote(ineCell.estimate) : null

  return (
    <>
      <JsonLd
        data={[
          collectionLd,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Empleos", path: "/empleos" },
            { name: crumbLabel, path },
          ]),
          faqSchema(faqs),
        ]}
      />

      {!omitPageHeader && (
        <PageHeader
          title={title}
          description={description}
          crumbs={[
            { href: "/", label: "Inicio" },
            { href: "/empleos", label: "Empleos" },
          ]}
        />
      )}

      <div className="container-page space-y-10 py-8">
        <section className="max-w-3xl space-y-3">
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{intro}</p>
          {!indexable && (
            <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
              Esta vista reúne actualmente {formatNumber(totalCount)} avisos vigentes en Chile. Se abre a indexación en buscadores cuando supera el umbral de 20 ofertas activas.
            </p>
          )}
        </section>

        <section aria-label="Resumen del mercado en esta categoría" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Avisos vigentes en Chile</p>
            <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">{formatNumber(totalCount)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Fuentes autorizadas y directas</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Con sueldo publicado</p>
            <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">{salaryPct}%</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatNumber(withSalaryCount)} de {formatNumber(totalCount)} avisos
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Rango salarial publicado</p>
            {hasSalaryRange && salaryMin !== null && salaryMax !== null ? (
              <>
                <p className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                  {formatCLP(salaryMin)} a {formatCLP(salaryMax)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Base: {formatNumber(clpMonthly.length)} avisos en CLP mensual
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm font-semibold text-foreground">Sin rango suficiente</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Requiere mínimo 5 comparables en CLP mensual ({formatNumber(clpMonthly.length)} disponibles)
                </p>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Referencia oficial INE (no declarada por las empresas)
            </p>
            {ineCell && ineCell.p50 !== null ? (
              <>
                <p className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                  {formatCLP(ineCell.p50)} líquidos / mes
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Mediana nacional {refCargo ? refCargo.name : groupName(refGroupCode)} · Nivel: {ineCell.estimate.provenance.nivel}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">Sin mediana nacional publicable</p>
            )}
          </div>
        </section>

        {ineSourceNote && <SourceNote note={ineSourceNote} />}

        {(topComunas.length > 0 || topCompanies.length > 0) && (
          <section className="grid gap-6 md:grid-cols-2">
            {topComunas.length > 0 && (
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="text-base font-semibold text-foreground">Comunas con más avisos</h2>
                <ul className="mt-3 space-y-2">
                  {topComunas.map((c) => (
                    <li key={c.slug} className="flex items-center justify-between text-sm">
                      <Link
                        href={`/empleos/comuna/${encodeURIComponent(c.slug)}`}
                        className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline"
                      >
                        {c.name}
                      </Link>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatNumber(c.count)} {c.count === 1 ? "aviso" : "avisos"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {topCompanies.length > 0 && (
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="text-base font-semibold text-foreground">Empresas que están contratando</h2>
                <ul className="mt-3 space-y-2">
                  {topCompanies.map((comp) => (
                    <li key={comp.name} className="flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <CompanyLogo
                          name={comp.name}
                          logoUrl={comp.logoUrl}
                          logoUrl192={comp.logoUrl192}
                          size="sm"
                        />
                        {comp.slug ? (
                          <Link
                            href={`/empresas/${comp.slug}`}
                            className="inline-flex min-h-7 items-center truncate text-foreground underline underline-offset-4 hover:no-underline"
                          >
                            {comp.name}
                          </Link>
                        ) : (
                          <span className="inline-flex min-h-7 items-center truncate text-foreground">{comp.name}</span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatNumber(comp.count)} {comp.count === 1 ? "aviso" : "avisos"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section aria-labelledby="listado-ofertas" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="listado-ofertas" className="text-xl font-semibold text-foreground">
              Avisos vigentes ({formatNumber(totalCount)})
            </h2>
            <Link
              href={searchHref}
              className="inline-flex min-h-9 items-center rounded-full border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
            >
              Filtrar en buscador completo
            </Link>
          </div>

          {listed.length > 0 ? (
            <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
              {listed.map((offer) => {
                const salaryText = salaryLabel(offer.salary)
                const regionText = offer.regionSlug ? regionName(offer.regionSlug) : undefined
                return (
                  <li key={offer.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <CompanyLogo
                        name={offer.company?.trim() || offer.source.name}
                        logoUrl={offer.companyLogoUrl}
                        logoUrl192={offer.companyLogoUrl192}
                        size="sm"
                        className="mt-0.5"
                      />
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/empleos/aviso/${encodeURIComponent(offer.id)}`}
                          className="inline-flex min-h-7 items-center text-base font-medium text-foreground underline-offset-4 hover:underline"
                        >
                          {offer.title}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {[
                            offer.company?.trim() || `Fuente: ${offer.source.name}`,
                            offer.comuna || regionText,
                            offer.modality ? modalityLabels[offer.modality] : undefined,
                            salaryText,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>Publicado: {offer.datePosted}</span>
                      <span>{offer.source.name}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
              <p>
                Por ahora no hay avisos vigentes que coincidan con este filtro en Chile. Puedes revisar todas las vacantes en el{" "}
                <Link href="/empleos" className="text-foreground underline underline-offset-4">
                  buscador de empleos
                </Link>
                .
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="preguntas-frecuentes" className="space-y-4">
          <h2 id="preguntas-frecuentes" className="text-xl font-semibold text-foreground">
            Preguntas frecuentes
          </h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            {faqs.map((item) => (
              <details key={item.question} className="group p-4">
                <summary className="flex min-h-7 cursor-pointer items-center justify-between gap-2 text-sm font-medium text-foreground">
                  <span>{item.question}</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <nav aria-label="Enlaces relacionados" className="space-y-4 rounded-2xl border border-border bg-muted/40 p-6">
          <h2 className="text-base font-semibold text-foreground">Explora otras rutas y herramientas</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Otras búsquedas</p>
              <ul className="space-y-1.5 text-sm">
                {childFacets.map((f) => (
                  <li key={f.href}>
                    <Link href={f.href} className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                      {f.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cargos relacionados</p>
              <ul className="space-y-1.5 text-sm">
                {relatedCargos.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/empleos/${c.slug}`} className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                      Empleos de {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sueldos y empresas</p>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <Link href={`/sueldos/grupo/${refGroupCode}`} className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                    Sueldos {groupName(refGroupCode)}
                  </Link>
                </li>
                <li>
                  <Link href="/empresas/publicar" className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                    Publicar aviso gratis
                  </Link>
                </li>
                <li>
                  <Link href="/metodologia" className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                    Metodología oficial INE
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Herramientas</p>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <Link href="/herramientas/calculadora-sueldo-liquido" className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                    Calculadora sueldo líquido
                  </Link>
                </li>
                <li>
                  <Link href="/cv" className="inline-flex min-h-7 items-center text-foreground underline underline-offset-4 hover:no-underline">
                    Crear currículum gratis
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </nav>
        <OtherPortalsBlock
          cargo={crumbLabel}
          pagina={path}
        />
      </div>
    </>
  )
}

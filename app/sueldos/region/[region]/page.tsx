import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { NoData, SourceNote } from "@/components/site/source-note"
import { LoadingRows } from "@/components/site/states"
import {
  cargos,
  getRegion,
  groupName,
  isPublishable,
  lastUpdated,
  longDate,
  pricesMonthLabel,
  regions,
  rollingQuarterLabel,
} from "@/lib/data/official"
import {
  formatSignedNumber,
  formatSignedPct,
  informalityFor,
  informalitySourceNote,
  lowerFirst,
  regionList,
  salaryCells,
  salarySourceNote,
  unemploymentFor,
  unemploymentSourceNote,
} from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatRate } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import {
  dataYear,
  fitTitle,
  GROUP_CODES,
  isRegionalPair,
  regionHubCargos,
  regionHubIndexable,
} from "@/lib/seo/publicacion"
import { sueldoBreadcrumbLd } from "@/lib/structured-data/sueldos"

export function generateStaticParams() {
  return regions.map((r) => ({ region: r.slug }))
}

export async function generateMetadata({ params }: PageProps<"/sueldos/region/[region]">) {
  const { region: slug } = await params
  const region = getRegion(slug)
  if (!region) return {}
  const total = salaryCells("total", slug)
  const year = total ? dataYear(total.estimate) : "2025"
  const count = regionHubCargos(slug).length
  const title = fitTitle([`Sueldos en ${region.name} por cargo (${year})`, `Sueldos en ${region.name} por cargo`])
  const description =
    total?.p50 != null
      ? `Sueldo líquido mensual por grupo ocupacional en ${region.name}: mediana general ${formatCLPShort(total.p50)} (INE, ${year}). ${count} cargos con ficha, desempleo e informalidad.`
      : `Sueldo líquido mensual por grupo ocupacional en ${region.name}, con datos del INE. Cargos con ficha, desempleo e informalidad de la región.`
  return buildMetadata({
    title,
    description,
    path: `/sueldos/region/${slug}`,
    noindex: !regionHubIndexable(slug),
    ogKicker: "Sueldos por región",
  })
}

export default function SueldosRegionPage({ params }: PageProps<"/sueldos/region/[region]">) {
  return (
    <Suspense fallback={<div className="container-page py-16"><LoadingRows rows={3} label="Cargando sueldos por región" /></div>}>
      <SueldosRegionContent params={params} />
    </Suspense>
  )
}

async function SueldosRegionContent({ params }: Pick<PageProps<"/sueldos/region/[region]">, "params">) {
  const { region: slug } = await params
  const region = getRegion(slug)
  if (!region) notFound()

  const total = salaryCells("total", slug)
  const nationalTotal = salaryCells("total")
  const updated = lastUpdated(["/sueldos"])
  const rows = GROUP_CODES.map((code) => ({
    code,
    name: groupName(code),
    cells: salaryCells(code, slug),
    national: salaryCells(code)?.p50 ?? null,
  })).sort((a, b) => (b.cells?.p50 ?? -1) - (a.cells?.p50 ?? -1))
  const withFicha = regionHubCargos(slug)
  const unemployment = unemploymentFor(slug)
  const informal = informalityFor(slug)
  const i = regionList.findIndex((r) => r.slug === slug)
  const neighbours = [regionList[i - 1], regionList[i + 1]].filter(Boolean)
  const estimate = total?.estimate ?? nationalTotal?.estimate
  const month = estimate ? pricesMonthLabel(estimate.pricesMonth) : null

  return (
    <>
      <JsonLd
        data={sueldoBreadcrumbLd([
          { name: "Sueldos", path: "/sueldos" },
          { name: region.name, path: `/sueldos/region/${slug}` },
        ])}
      />
      <PageHeader
        crumbs={[{ href: "/sueldos", label: "Sueldos" }]}
        title={`Sueldos en ${region.name} por cargo`}
        description={
          month
            ? `Sueldo líquido mensual por grupo ocupacional, en pesos de ${month}, y cómo se compara con el país.`
            : undefined
        }
      />
      <div className="container-page py-10">
        <section aria-labelledby="grupos">
          <h2 id="grupos" className="text-xl font-semibold">
            Cuánto se gana en {region.name}, por grupo ocupacional
          </h2>
          {total?.p50 != null && (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              La mediana de todas las personas ocupadas con ingreso en {region.name} es{" "}
              <strong className="font-semibold text-foreground tabular-nums">{formatCLP(total.p50)}</strong> líquidos al
              mes.
            </p>
          )}
          <div className="mt-4 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[680px] text-sm">
              <caption className="sr-only">Sueldo líquido mensual por grupo ocupacional en {region.name}</caption>
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Grupo ocupacional
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Mediana
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Rango típico (p25 a p75)
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Frente al país
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {rows.map(({ code, name, cells, national }) => {
                  const diff = cells?.p50 != null && national !== null ? cells.p50 - national : null
                  return (
                    <tr key={code} className="border-b last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        {name} <span className="text-muted-foreground">(CIUO {code})</span>
                      </th>
                      <td className="px-4 py-3 text-right font-medium">
                        {cells?.p50 != null ? formatCLP(cells.p50) : <NoData />}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {cells?.hasRange ? `${formatCLP(cells.p25!)} a ${formatCLP(cells.p75!)}` : <NoData />}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {diff !== null && national !== null ? (
                          `${formatSignedNumber(Math.round(diff))} pesos (${formatSignedPct((diff / national) * 100)})`
                        ) : (
                          <NoData label="Sin dato" />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Ordenado de mayor a menor mediana en {region.name}. El INE publica el sueldo por grupo ocupacional, no por
            cargo.
          </p>
          {estimate && <SourceNote note={salarySourceNote(estimate)} className="mt-2" />}
        </section>

        <section aria-labelledby="cargos" className="mt-14">
          <h2 id="cargos" className="text-xl font-semibold">
            Cargos con ficha en {region.name}
          </h2>
          {withFicha.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Ningún cargo de la lista tiene dato suficiente en {region.name} para tener ficha propia.
            </p>
          ) : (
            <>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                {withFicha.length} de {cargos.length} cargos tienen dato suficiente en esta región. Cada uno muestra la
                cifra de su grupo ocupacional.
              </p>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {GROUP_CODES.map((code) => {
                  const list = cargos.filter((c) => c.dataGroup.code === code && isRegionalPair(c.slug, slug))
                  if (list.length === 0) return null
                  return (
                    <div key={code}>
                      <h3 className="text-sm font-medium">{groupName(code)}</h3>
                      <ul className="mt-2 space-y-1 text-sm">
                        {list.map((c) => (
                          <li key={c.slug}>
                            <Link
                              href={`/sueldos/${c.slug}/${slug}`}
                              className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                            >
                              Sueldo de {lowerFirst(c.name)} en {region.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </section>

        <section aria-labelledby="mercado" className="mt-14">
          <h2 id="mercado" className="text-xl font-semibold">
            Cómo está el mercado en {region.name}
          </h2>
          <dl className="mt-4 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
            <div className="bg-background p-6">
              <dt className="text-sm text-muted-foreground">Desempleo</dt>
              <dd className="mt-2 text-2xl font-semibold tabular-nums">
                {unemployment && isPublishable(unemployment.quality) ? formatRate(unemployment.rate) : <NoData />}
              </dd>
              {unemployment && (
                <dd className="mt-1 text-sm text-muted-foreground">
                  Trimestre móvil {rollingQuarterLabel(unemployment.period)}
                </dd>
              )}
            </div>
            <div className="bg-background p-6">
              <dt className="text-sm text-muted-foreground">Ocupación informal</dt>
              <dd className="mt-2 text-2xl font-semibold tabular-nums">
                {informal && isPublishable(informal.quality) ? formatRate(informal.rate) : <NoData />}
              </dd>
              {informal && (
                <dd className="mt-1 text-sm text-muted-foreground">
                  Trimestre móvil {rollingQuarterLabel(informal.period)}
                </dd>
              )}
            </div>
          </dl>
          <SourceNote note={unemploymentSourceNote()} className="mt-3" />
          <SourceNote note={informalitySourceNote()} className="mt-2" />
          <p className="mt-3 text-sm">
            <Link href="/datos/desempleo" className="font-medium underline underline-offset-4 hover:no-underline">
              Mira el desempleo y la informalidad de todas las regiones
            </Link>
          </p>
        </section>

        <section aria-labelledby="vecinas" className="mt-14 border-t pt-10">
          <h2 id="vecinas" className="text-sm font-medium">
            Otras regiones
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {neighbours.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/sueldos/region/${r.slug}`}
                  className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                >
                  Sueldos en {r.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/sueldos" className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline">
                Todos los sueldos por cargo
              </Link>
            </li>
          </ul>
          {updated && <p className="mt-4 text-xs text-muted-foreground">Datos actualizados el {longDate(updated)}.</p>}
          <p className="mt-2 text-xs text-muted-foreground">
            Referencial: no reemplaza asesoría. Más detalle en la{" "}
            <Link href="/metodologia" className="underline underline-offset-2 hover:text-foreground">
              metodología
            </Link>
            .
          </p>
        </section>
      </div>
    </>
  )
}

import Link from "next/link"
import { notFound } from "next/navigation"
import { DataLevelBadge } from "@/components/salaries/data-level-badge"
import { FaqList } from "@/components/salaries/faq-list"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { SourceNote } from "@/components/site/source-note"
import { getCargo, getRegion, isPublishable, lastUpdated, longDate, pricesMonthLabel } from "@/lib/data/official"
import {
  employedSourceNote,
  formatSignedNumber,
  formatSignedPct,
  lowerFirst,
  salaryCells,
  salarySourceNote,
} from "@/lib/data/views"
import { formatCLP, formatCLPShort, formatNumber, formatRate } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"
import {
  adjacentRegions,
  cargoDataLevel,
  cargoIndexable,
  cargoRegionalIndexable,
  dataYear,
  fitTitle,
  isRegionalPair,
  regionalBlocks,
  regionalPairs,
  withoutDefaultImages,
} from "@/lib/seo/publicacion"
import { occupationLd, sueldoBreadcrumbLd, sueldoFaqLd } from "@/lib/structured-data/sueldos"
import type { FaqItem } from "@/types"

// Solo existen las celdas con mediana publicable y al menos minRegionalBlocks bloques de datos propios de la región.
export function generateStaticParams() {
  return regionalPairs()
}

export async function generateMetadata({ params }: PageProps<"/sueldos/[cargo]/[region]">) {
  const { cargo: slug, region: regionSlug } = await params
  const cargo = getCargo(slug)
  const region = getRegion(regionSlug)
  if (!cargo || !region || !isRegionalPair(slug, regionSlug)) return {}
  const name = lowerFirst(cargo.name)
  const nivel = cargoDataLevel(cargo)
  const cells = salaryCells(cargo.dataGroup.code, regionSlug)
  if (!cells) return {}
  const year = dataYear(cells.estimate)
  const p50 = cells.p50

  const title =
    nivel === "grupo-ciuo1"
      ? fitTitle([`Sueldo de ${name} en ${region.name}`, `${cargo.name} en ${region.name}`])
      : fitTitle([
          ...(p50 !== null ? [`Sueldo de ${name} en ${region.name} ${year}: ${formatCLPShort(p50)}`] : []),
          `Sueldo de ${name} en ${region.name} ${year}`,
          `Sueldo de ${name} en ${region.name}`,
        ])
  const vs = regionalBlocks(cargo.dataGroup.code, regionSlug).vsNational
  const head = `¿Cuánto gana un ${name} en ${region.name}?`
  const groupPhrase = `Sueldo del grupo ${cargo.dataGroup.name} (INE ESI) en ${region.name}, donde se ubica ${name}.`
  const figure =
    nivel === "grupo-ciuo1"
      ? p50 !== null
        ? `${groupPhrase} Mediana del grupo ${formatCLPShort(p50)} (${year}).`
        : groupPhrase
      : p50 !== null
        ? cells.hasRange
          ? `${head} Mediana ${formatCLPShort(p50)}, rango ${formatCLPShort(cells.p25!)} a ${formatCLPShort(cells.p75!)} según INE (${year}).`
          : `${head} Mediana ${formatCLPShort(p50)} según INE (${year}).`
        : head
  const tail = vs ? `${formatSignedPct(vs.pct)} frente al país. Puesto en el ranking regional.` : "Con ocupados y grupos mejor pagados."
  const description = [`${figure} ${tail}`, figure, groupPhrase, head].find((d) => d.length <= 155) ?? head

  return withoutDefaultImages(
    buildMetadata({
      title,
      description,
      path: `/sueldos/${slug}/${regionSlug}`,
      noindex: !cargoRegionalIndexable(slug),
      ogKicker: region.name,
    }),
  )
}

export default async function CargoRegionPage({ params }: PageProps<"/sueldos/[cargo]/[region]">) {
  const { cargo: slug, region: regionSlug } = await params
  const cargo = getCargo(slug)
  const region = getRegion(regionSlug)
  if (!cargo || !region || !isRegionalPair(slug, regionSlug)) notFound()

  const group = cargo.dataGroup
  const nivel = cargoDataLevel(cargo)
  const cells = salaryCells(group.code, regionSlug)
  if (!cells || cells.p50 === null) notFound()

  const name = lowerFirst(cargo.name)
  const month = pricesMonthLabel(cells.estimate.pricesMonth)
  const updated = lastUpdated(["/sueldos"])
  const note = salarySourceNote(cells.estimate)
  const blocks = regionalBlocks(group.code, regionSlug)
  const p50 = cells.p50
  const { prev, next } = adjacentRegions(regionSlug, (r) => isRegionalPair(slug, r))
  const ocupados = blocks.employed

  const faq: FaqItem[] = [
    {
      question: `¿Cuánto gana un ${name} en ${region.name}?`,
      answer: `La mediana del sueldo líquido mensual del grupo ${group.name} en ${region.name} es ${formatCLP(p50)}${
        cells.hasRange ? `, y la mitad de las personas gana entre ${formatCLP(cells.p25!)} y ${formatCLP(cells.p75!)}` : ""
      }${
        blocks.vsNational
          ? `. Frente a la mediana nacional (${formatCLP(blocks.vsNational.national)}) es una diferencia de ${formatSignedNumber(Math.round(blocks.vsNational.diff))} pesos (${formatSignedPct(blocks.vsNational.pct)})`
          : ""
      }. Es la cifra del grupo, en pesos de ${month}, no una cifra exacta de ${name}.`,
    },
    {
      question: "¿El sueldo es líquido o bruto?",
      answer: `${cells.estimate.basis === "liquido" ? "Son montos líquidos mensuales, no brutos." : "Son montos brutos mensuales."} Están en pesos de ${month}.`,
    },
    {
      question: "¿De dónde sale este dato?",
      answer: `${note.sourceName}, periodo ${note.period}, sobre ${formatNumber(cells.estimate.n)} casos del grupo ${group.name} en ${region.name}. Se llevó a pesos de ${month} con el IPC.`,
    },
  ]

  const indexable = cargoIndexable(cargo.slug) && cargoRegionalIndexable(cargo.slug)

  return (
    <>
      <JsonLd
        data={[
          ...(indexable
            ? [
                occupationLd({
                  cargo,
                  estimate: cells.estimate,
                  regionName: region.name,
                  path: `/sueldos/${slug}/${regionSlug}`,
                  dateModified: updated,
                }),
              ]
            : []),
          sueldoBreadcrumbLd([
            { name: "Sueldos", path: "/sueldos" },
            { name: cargo.name, path: `/sueldos/${slug}` },
            { name: region.name, path: `/sueldos/${slug}/${regionSlug}` },
          ]),
          sueldoFaqLd(faq),
        ]}
      />
      <PageHeader
        crumbs={[
          { href: "/sueldos", label: "Sueldos" },
          { href: `/sueldos/${slug}`, label: cargo.name },
        ]}
        title={`Sueldo de ${name} en ${region.name}`}
      />
      <div className="container-page py-10">
        <section aria-labelledby="respuesta" className="rounded-xl border p-6 sm:p-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <DataLevelBadge level={nivel} />
            <span className="text-xs text-muted-foreground">CIUO-08.CL {cargo.ciuo.code}</span>
          </div>
          <h2 id="respuesta" className="sr-only">
            Sueldo líquido mensual en {region.name}
          </h2>
          <p className="max-w-2xl text-lg">
            Sueldo del grupo <strong>{group.name}</strong> (INE ESI) en {region.name}, donde se ubica {name}: la mediana
            líquida mensual es{" "}
            <strong className="text-3xl font-semibold tabular-nums">
              <span className="ink">{formatCLP(p50)}</span>
            </strong>
            {cells.hasRange && (
              <>
                . La mitad de las personas gana entre{" "}
                <strong className="font-semibold tabular-nums">{formatCLP(cells.p25!)}</strong> y{" "}
                <strong className="font-semibold tabular-nums">{formatCLP(cells.p75!)}</strong> al mes
              </>
            )}
            .
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Montos líquidos, en pesos de {month}. Periodo: {cells.estimate.provenance.referencePeriod}. Fuente: INE,
            Encuesta Suplementaria de Ingresos.
            {updated && <> Datos actualizados el {longDate(updated)}.</>}
          </p>
          <p className="mt-3 text-sm font-medium">
            Cifra del grupo{" "}
            <Link
              href={`/sueldos/grupo/${group.code}`}
              className="underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              {group.name} (CIUO {group.code})
            </Link>
            , no exclusiva de este cargo: el INE publica el sueldo solo por grupo.
          </p>
        </section>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {blocks.vsNational && (
            <section aria-labelledby="vs-pais" className="rounded-xl border p-6">
              <h2 id="vs-pais" className="text-lg font-semibold">
                Frente al país
              </h2>
              <dl className="mt-4 space-y-3 text-sm tabular-nums">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Mediana en {region.name}</dt>
                  <dd className="font-medium">{formatCLP(p50)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Mediana nacional</dt>
                  <dd className="font-medium">{formatCLP(blocks.vsNational.national)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t pt-3">
                  <dt className="text-muted-foreground">Diferencia</dt>
                  <dd className="font-medium">
                    {formatSignedNumber(Math.round(blocks.vsNational.diff))} pesos ({formatSignedPct(blocks.vsNational.pct)})
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {blocks.rank && (
            <section aria-labelledby="ranking" className="rounded-xl border p-6">
              <h2 id="ranking" className="text-lg font-semibold">
                Puesto entre las regiones
              </h2>
              <p className="mt-4 text-2xl font-semibold tabular-nums">
                {blocks.rank.position}.º de {blocks.rank.total}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {region.name} ocupa ese puesto por mediana del grupo {group.name}, entre las regiones con dato
                suficiente. El 1.º es la mejor pagada.
              </p>
            </section>
          )}

          {ocupados && (
            <section aria-labelledby="ocupados" className="rounded-xl border p-6">
              <h2 id="ocupados" className="text-lg font-semibold">
                Personas ocupadas en el grupo
              </h2>
              <p className="mt-4 text-2xl font-semibold tabular-nums">{formatNumber(ocupados.employed.value)}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Ocupadas en {region.name} en el grupo {group.name}.
                {ocupados.informality && isPublishable(ocupados.informality.quality) && (
                  <> Ocupación informal del grupo: {formatRate(ocupados.informality.value)}.</>
                )}
              </p>
              <SourceNote note={employedSourceNote(group.code)} className="mt-3" />
            </section>
          )}

          {blocks.topGroups.length >= 3 && (
            <section aria-labelledby="mejor-pagados" className="rounded-xl border p-6">
              <h2 id="mejor-pagados" className="text-lg font-semibold">
                Grupos mejor pagados en {region.name}
              </h2>
              <ol className="mt-4 space-y-2 text-sm tabular-nums">
                {blocks.topGroups.map((g) => (
                  <li key={g.code} className="flex justify-between gap-4">
                    <span className={g.code === group.code ? "font-semibold" : undefined}>{g.name}</span>
                    <span className="font-medium">{formatCLP(g.p50)}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-sm text-muted-foreground">Mediana líquida mensual por grupo ocupacional.</p>
            </section>
          )}
        </div>

        <section aria-labelledby="mas" className="mt-12 grid gap-8 border-t pt-10 md:grid-cols-2">
          <h2 id="mas" className="sr-only">
            Más sueldos
          </h2>
          <div>
            <h3 className="text-sm font-medium">Ver más de este cargo y de la región</h3>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href={`/sueldos/${slug}`}
                  className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                >
                  Sueldo de {name} en todo Chile
                </Link>
              </li>
              <li>
                <Link
                  href={`/sueldos/region/${regionSlug}`}
                  className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                >
                  Sueldos por cargo en {region.name}
                </Link>
              </li>
              <li>
                <Link
                  href="/datos/desempleo"
                  className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                >
                  Desempleo por región
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-medium">Regiones vecinas</h3>
            {prev || next ? (
              <ul className="mt-3 space-y-1 text-sm">
                {[prev, next].flatMap((r) =>
                  r ? (
                    <li key={r.slug}>
                      <Link
                        href={`/sueldos/${slug}/${r.slug}`}
                        className="inline-flex min-h-9 items-center underline underline-offset-4 hover:no-underline"
                      >
                        Sueldo de {name} en {r.name}
                      </Link>
                    </li>
                  ) : (
                    []
                  ),
                )}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No hay regiones vecinas con dato suficiente.</p>
            )}
          </div>
        </section>

        <FaqList items={faq} />

        <section aria-labelledby="fuente" className="mt-12 border-t pt-8">
          <h2 id="fuente" className="text-sm font-medium">
            Fuente y fecha
          </h2>
          <SourceNote note={note} className="mt-2" />
          {updated && (
            <p className="mt-2 text-xs text-muted-foreground">Última actualización de los datos: {longDate(updated)}.</p>
          )}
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

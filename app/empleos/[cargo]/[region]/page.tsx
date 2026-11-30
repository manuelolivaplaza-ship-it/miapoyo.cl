import Link from "next/link"
import { notFound, permanentRedirect } from "next/navigation"
import { Suspense } from "react"
import { PageHeader } from "@/components/site/page-header"
import { getCargo, getRegion } from "@/lib/data/official"
import { MIN_REGIONAL_OFFERS } from "@/lib/jobs/aggregate"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { formatCLP } from "@/lib/format"
import { buildMetadata } from "@/lib/seo"

type Props = { params: Promise<{ cargo: string; region: string }> }

// La indexación depende de la cantidad vigente de avisos para cada combinación.
export const instant = false

function regionAlias(value: string) { return value === "santiago" ? "metropolitana" : value }

export async function generateMetadata({ params }: Props) {
  const { cargo, region } = await params
  const selected = regionAlias(region)
  const occupation = getCargo(cargo)
  const location = getRegion(selected)
  const aggregate = (await publishedJobAggregates()).find((item) => item.cargoSlug === cargo && item.regionSlug === selected)
  if (!occupation || !location) return { title: "Ofertas regionales", robots: { index: false, follow: true } }
  return buildMetadata({
    title: ("Ofertas de " + occupation.name + " en " + location.name).slice(0, 50),
    description: "Consulta el número de avisos, sueldos declarados y habilidades mencionadas en fuentes autorizadas para este cargo y región.",
    path: "/empleos/" + cargo + "/" + selected,
    noindex: !aggregate,
    ogKicker: "Empleos",
  })
}

async function RegionalOffers({ params }: Props) {
  const { cargo, region } = await params
  const selected = regionAlias(region)
  const occupation = getCargo(cargo)
  const location = getRegion(selected)
  if (!occupation || !location) notFound()
  if (region !== selected) permanentRedirect("/empleos/" + cargo + "/" + selected)
  const aggregate = (await publishedJobAggregates()).find((item) => item.cargoSlug === cargo && item.regionSlug === selected)
  const route = "/sueldos/" + cargo

  return (
    <>
      <PageHeader title={"Ofertas de " + occupation.name + " en " + location.name}
        description="Datos agregados de avisos vigentes en fuentes autorizadas."
        crumbs={[{ href: "/empleos", label: "Empleos" }]} />
      <div className="container-page space-y-6 py-8">
        {aggregate ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border p-4">
                <dt className="text-sm font-medium text-muted-foreground">Avisos vigentes en estas fuentes</dt>
                <dd className="mt-2 text-3xl font-semibold tabular-nums">{aggregate.count}</dd>
              </div>
              <div className="rounded-2xl border p-4">
                <dt className="text-sm font-medium text-muted-foreground">Mediana del sueldo mensual informado</dt>
                <dd className="mt-2 text-xl font-semibold">{aggregate.salary ? formatCLP(aggregate.salary.median) : "Sin muestra suficiente"}</dd>
                {aggregate.salary && <p className="mt-1 text-xs text-muted-foreground">{aggregate.salary.sample} avisos · {aggregate.salary.basis || "base no informada"}</p>}
              </div>
            </dl>
            <section aria-labelledby="habilidades-avisos">
              <h2 id="habilidades-avisos" className="text-xl font-semibold">Habilidades más mencionadas</h2>
              {aggregate.skills.length
                ? <ul className="mt-2 grid max-w-lg divide-y">{aggregate.skills.map(({ name, count }) => <li key={name} className="flex justify-between py-2 text-sm"><span>{name}</span><span>{count} avisos</span></li>)}</ul>
                : <p className="mt-2 text-sm text-muted-foreground">Sin menciones suficientes en esta muestra.</p>}
            </section>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Avisos publicados entre {aggregate.from} y {aggregate.through}. El sueldo se calcula por separado según la base declarada,
              usando el punto medio cuando el aviso informa un rango. Fuente{" "}
              {aggregate.sources.map(({ id, name, terms }, index) => <span key={id}>{index ? ", " : ""}<a href={terms} className="underline underline-offset-3">{name}</a></span>)}.
            </p>
          </>
        ) : (
          <p className="max-w-xl rounded-xl border p-4 text-sm text-muted-foreground">
            Publicamos cifras de esta combinación cuando hay al menos {MIN_REGIONAL_OFFERS} avisos vigentes de fuentes que autorizan agregarlos.
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          <Link href={route} className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Ver sueldo de referencia del cargo</Link>
          <Link href="/empleos/mis-ofertas" className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Buscar con mi perfil</Link>
        </div>
      </div>
    </>
  )
}

export default function RegionalOffersPage({ params }: Props) {
  return <Suspense fallback={<p className="container-page py-8 text-sm text-muted-foreground" role="status">Cargando datos regionales…</p>}><RegionalOffers params={params} /></Suspense>
}

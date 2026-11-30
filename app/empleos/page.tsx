import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { SourcesStatus } from "@/components/jobs/sources-status"
import { PageHeader } from "@/components/site/page-header"
import { EmptyState, LoadingRows } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { regionOptions } from "@/lib/alerts/options"
import { cargos } from "@/lib/data/official"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { modalities, schedules } from "@/lib/jobs/catalog-model"
import { directRoleMatch, salaryLabel } from "@/lib/jobs/catalog-normalize"
import { normalizeText } from "@/lib/jobs/match"
import { searchPublicOffers } from "@/lib/jobs/search-ranking"
import { modalityLabels, scheduleLabels } from "@/lib/jobs/types"
import { programbiUrl } from "@/lib/programbi"
import { buildMetadata } from "@/lib/seo"

const base = {
  title: "Empleos remotos disponibles desde Chile",
  description:
    "Busca avisos de fuentes autorizadas, revisa sueldos y compara las ofertas con tu perfil antes de postular.",
  path: "/empleos",
  ogKicker: "Empleos",
}

// Metadata estática: queda en el <head>. Los listados filtrados (con parámetros) reciben
// la cabecera X-Robots-Tag «noindex, follow» desde proxy.ts y su canonical apunta al hub.
export const metadata: Metadata = buildMetadata(base)

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

const steps = [
  {
    title: "Parte por el cargo, no por la palabra «trabajo»",
    text: "Elige cómo se llama lo que sabes hacer. Un mismo cargo tiene varios nombres: «vendedor», «ejecutivo de ventas» y «asesor comercial» suelen ser lo mismo.",
  },
  {
    title: "Mira el sueldo antes de postular",
    text: "Conocer lo que se paga por tu cargo en tu región te ayuda a descartar avisos y a negociar.",
  },
  {
    title: "Ordena tu postulación",
    text: "Un currículum claro y una carta corta valen más que postular a cien avisos al azar.",
  },
  {
    title: "Deja una alerta y vuelve cuando haya novedades",
    text: "Guarda cargo, región y sueldo mínimo para no repetir la búsqueda cada día.",
  },
]

export default function EmpleosPage({ searchParams }: PageProps<"/empleos">) {
  return (
    <>
      <PageHeader
        title="Encuentra ofertas de empleo"
        description="Explora avisos de fuentes autorizadas o usa tu perfil para ver cuáles coinciden. La cobertura actual se concentra en empleos remotos disponibles desde Chile."
      >
        <Button asChild className="mt-5 min-h-11 rounded-full">
          <Link href="/empleos/mis-ofertas">Buscar con mi perfil</Link>
        </Button>
      </PageHeader>
      <div className="container-page grid gap-14 py-10">
        <Suspense fallback={<LoadingRows rows={3} label="Cargando buscador" />}>
          <SearchArea searchParams={searchParams} />
        </Suspense>

        <section aria-labelledby="como" className="max-w-3xl">
          <h2 id="como" className="text-2xl font-semibold tracking-tight">
            Cómo buscar trabajo con método
          </h2>
          <ol className="mt-5 grid gap-5">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="mt-0.5 font-semibold tabular-nums text-muted-foreground">{i + 1}.</span>
                <div>
                  <p className="font-medium">{s.title}</p>
                  <p className="mt-1 text-muted-foreground">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="fuentes" className="max-w-3xl">
          <h2 id="fuentes" className="text-2xl font-semibold tracking-tight">
            Fuentes de ofertas y su estado
          </h2>
          <p className="mt-3 text-muted-foreground">
            El catálogo incluye avisos remotos de Jobicy cuya cobertura declarada admite postulaciones desde Chile.
            Las fuentes locales se habilitan cuando sus responsables autorizan la reutilización.
          </p>
          <div className="mt-5">
            <SourcesStatus />
          </div>
        </section>

        <section aria-labelledby="explora">
          <h2 id="explora" className="text-2xl font-semibold tracking-tight">
            Prepárate con datos
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              { href: "/sueldos", title: "Sueldos por cargo y región", text: "Cuánto se paga en tu ocupación, con fuente oficial." },
              { href: "/carreras", title: "Carreras", text: "Qué estudiar y cómo les va a quienes ya lo hicieron." },
              { href: "/guias", title: "Guías", text: "Currículum, entrevista, finiquito y más, paso a paso." },
              { href: "/alertas", title: "Alertas de empleo", text: "Recibe avisos en la app cuando haya un calce alto." },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block min-h-14 rounded-xl border p-5 transition-colors hover:bg-muted/40">
                  <span className="font-medium underline underline-offset-4">{l.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{l.text}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-muted-foreground">
            ¿Buscas empleos de datos o inteligencia de negocios? ProgramBI tiene una{" "}
            <a
              href={programbiUrl("empleos", "/empleos")}
              target="_blank"
              rel="noopener"
              data-track="click_programbi"
              data-section="empleos"
              className="text-foreground underline underline-offset-4 hover:no-underline"
            >
              sección especializada en esos cargos
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
            .
          </p>
        </section>
      </div>
    </>
  )
}

async function SearchArea({ searchParams }: { searchParams: PageProps<"/empleos">["searchParams"] }) {
  const sp = await searchParams
  const q = first(sp.q)?.trim() ?? ""
  const regions = regionOptions()
  const requestedRegion = first(sp.region)
  const region = requestedRegion && requestedRegion !== "todas" && regions.some(({ slug }) => slug === requestedRegion) ? requestedRegion : ""
  const modalidad = modalities.find((value) => value === first(sp.modalidad))
  const jornada = schedules.find((value) => value === first(sp.jornada))
  const filtered = Boolean(q || region || modalidad || jornada)

  const nq = normalizeText(q)
  const matched = nq
    ? cargos.filter((c) => directRoleMatch(c.name, c.slug, q) || c.synonyms.some((term) => normalizeText(term) === nq))
    : []
  const alertParams = new URLSearchParams()
  if (region) alertParams.set("region", region)
  if (modalidad) alertParams.set("modalidad", modalidad)
  if (jornada) alertParams.set("jornada", jornada)
  const [catalog, aggregation] = await Promise.all([getSearchCatalog(), filtered ? [] : publishedJobAggregates()])
  const results = searchPublicOffers(catalog.offers, q, region, modalidad, jornada, new Set(matched.map(({ slug }) => slug)))
  const wider = new URLSearchParams(alertParams)
  if (modalidad && modalidad !== "remoto") wider.delete("modalidad")
  else wider.delete("region")
  if (jornada) wider.delete("jornada")
  const widerHref = "/empleos" + (wider.size ? "?" + wider.toString() : "") + "#buscar"
  const onlyRemote = catalog.offers.length > 0 && catalog.offers.every((offer) => offer.modality === "remoto")

  return (
    <section aria-labelledby="buscar">
      <h2 id="buscar" className="text-2xl font-semibold tracking-tight">
        Buscar
      </h2>
      <form
        action="/empleos"
        method="get"
        role="search"
        aria-label="Buscar empleos"
        className="mt-5 grid gap-4 rounded-xl border p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end"
      >
        <div className="grid gap-2">
          <Label htmlFor="f-q">Cargo o palabra clave</Label>
          <Input id="f-q" name="q" defaultValue={q} placeholder="Ej: vendedor, TENS, contador" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="f-region">Región</Label>
          <NativeSelect id="f-region" name="region" defaultValue={region || "todas"} className="w-full">
            <NativeSelectOption value="todas">Todo Chile</NativeSelectOption>
            {regions.map((r) => (
              <NativeSelectOption key={r.slug} value={r.slug}>
                {r.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="f-modalidad">Modalidad</Label>
          <NativeSelect id="f-modalidad" name="modalidad" defaultValue={modalidad ?? ""} className="w-full">
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {Object.entries(modalityLabels).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="f-jornada">Jornada</Label>
          <NativeSelect id="f-jornada" name="jornada" defaultValue={jornada ?? ""} className="w-full">
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {Object.entries(scheduleLabels).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" data-track="search_submit" data-section="empleos-hub" className="md:col-span-2 lg:col-span-1">
          Buscar
        </Button>
      </form>

      <div className="mt-6" aria-live="polite">
        {catalog.sources.some(({ state }) => state === "error") && <p className="mb-3 text-sm text-muted-foreground">Hay fuentes que no pudimos actualizar. Vuelve a consultar en unos minutos.</p>}
        {onlyRemote && <p className="mb-3 text-sm text-muted-foreground">El catálogo actual muestra empleos remotos disponibles desde Chile.</p>}
        {results.length ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{results.length} {results.length === 1 ? "aviso" : "avisos"} {filtered ? "con estos filtros." : "en el catálogo."} {results.length > 12 && "Mostramos los primeros 12."}</p>
            <ul className="grid gap-3 lg:grid-cols-2">
              {results.slice(0, 12).map((offer) => (
                <li key={offer.id} className="min-w-0 rounded-xl border p-4">
                  <p className="font-semibold wrap-anywhere">{offer.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{[offer.company, offer.coverage, salaryLabel(offer.salary)].filter(Boolean).join(" · ")}</p>
                  {offer.availability === "unknown" && <p className="mt-1 text-xs text-muted-foreground">Vigencia por confirmar</p>}
                  <a href={offer.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">Ver aviso en {offer.source.name}</a>
                </li>
              ))}
            </ul>
          </div>
        ) : filtered ? (
          <EmptyState title={q ? "Sin coincidencias directas" : "Sin avisos con esos filtros"}
            description={onlyRemote && (modalidad === "presencial" || modalidad === "hibrido")
              ? "Todavía no tenemos avisos de esa modalidad. Puedes explorar vacantes remotas disponibles desde Chile."
              : "Prueba otro cargo, una palabra más corta o amplía los filtros."}
            action={<Button asChild variant="outline"><Link href={widerHref}>Ampliar búsqueda</Link></Button>} />
        ) : (
          <div className="rounded-xl border bg-muted/40 p-4 text-sm">
            Incluimos avisos remotos disponibles para Chile. Para ordenar por calce y guardar avisos,{" "}
            <Link href="/empleos/mis-ofertas" className="inline-flex min-h-10 items-center font-medium underline underline-offset-4">busca con tu perfil</Link>.
          </div>
        )}
        {aggregation.length > 0 && (
          <div className="mt-5 rounded-xl border p-4">
            <h3 className="font-medium">Ofertas por cargo y región</h3>
            <ul className="mt-1 divide-y">
              {aggregation.slice(0, 15).map((item) => (
                <li key={item.cargoSlug + "/" + item.regionSlug}>
                  <Link href={"/empleos/" + item.cargoSlug + "/" + item.regionSlug} className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">
                    {cargos.find((cargo) => cargo.slug === item.cargoSlug)?.name} en {regions.find(({ slug }) => slug === item.regionSlug)?.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {filtered && (
          <div className="mt-6 rounded-xl border p-5">
            <h3 className="font-semibold">{q ? `Para «${q}»` : "Con estos filtros"}</h3>
            {matched.length > 0 ? (
              <ul className="mt-3 grid gap-3">
                {matched.slice(0, 4).map((c) => {
                  const params = new URLSearchParams(alertParams)
                  params.set("cargo", c.slug)
                  return (
                    <li key={c.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-medium">{c.name}</span>
                      <Link href={`/sueldos/${c.slug}`} className="inline-flex min-h-10 items-center text-sm underline underline-offset-4 hover:no-underline">
                        Ver sueldos
                      </Link>
                      <Link
                        href={`/alertas?${params.toString()}#crear`}
                        className="inline-flex min-h-10 items-center text-sm underline underline-offset-4 hover:no-underline"
                      >
                        Crear alerta para este cargo
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No reconocimos ese cargo en nuestra lista. Revisa los{" "}
                <Link href="/sueldos" className="underline underline-offset-4 hover:no-underline">
                  cargos con sueldos
                </Link>{" "}
                o{" "}
                <Link href="/alertas#crear" className="underline underline-offset-4 hover:no-underline">
                  crea una alerta
                </Link>
                .
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

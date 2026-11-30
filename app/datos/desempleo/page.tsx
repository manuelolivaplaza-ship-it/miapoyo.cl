import { ArrowDownIcon, ArrowUpRightIcon, BriefcaseBusinessIcon, CalendarDaysIcon, ChevronDownIcon, FileTextIcon, WalletIcon } from "lucide-react"
import Link from "next/link"
import { JsonLd } from "@/components/site/json-ld"
import { NoData, SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
import { OccupationTable, RegionalTable, type RegionalTableRow } from "@/components/unemployment/employment-tables"
import { OccupationOverview, type OccupationIndicator } from "@/components/unemployment/occupation-overview"
import { RegionExplorer, type LabourRegion } from "@/components/unemployment/region-explorer"
import { edicionPath, latestEdicion } from "@/content/indice/ediciones"
import { groupName, isPublishable, rollingQuarterLabel } from "@/lib/data/official"
import {
  employedFor, employedSourceNote, informalityFor, informalitySourceNote, regionList, unemploymentFor, unemploymentSourceNote,
} from "@/lib/data/views"
import { formatPp, formatRate } from "@/lib/format"
import { programbiUrl } from "@/lib/programbi"
import { buildMetadata } from "@/lib/seo"
import { DEFAULT_REGION, OCCUPATION_GROUP_CODES, desempleoFaq, desempleoLd, occupationChanges } from "@/lib/structured-data/desempleo"

export const metadata = buildMetadata({
  title: "Desempleo por región y ocupación en Chile",
  description: "Compara desempleo e informalidad por región y revisa qué grupos ocupacionales ganan o pierden empleo. Datos de la ENE del INE.",
  path: "/datos/desempleo",
  ogKicker: "Datos",
})

const guidance = [
  { href: "/empleos", title: "Revisa ofertas abiertas", icon: BriefcaseBusinessIcon, text: "Filtra los avisos por cargo, región o modalidad." },
  { href: "/sueldos", title: "Compara sueldos", icon: WalletIcon, text: "Consulta la mediana líquida del grupo ocupacional de tu cargo." },
  { href: "/cv/crear", title: "Prepara tu currículum", icon: FileTextIcon, text: "Ordena tu experiencia para el cargo al que quieres postular." },
]

export default function DesempleoPage() {
  const national = unemploymentFor("nacional")
  if (!national) throw new Error("Falta el desempleo nacional")
  const quarter = rollingQuarterLabel(national.period)
  const nationalInf = informalityFor("nacional")
  const nationalRate = isPublishable(national.quality) ? national.rate : null
  const nationalChange = nationalRate === null ? null : national.yearChangePp
  const nationalInformality = nationalInf && isPublishable(nationalInf.quality) ? nationalInf.rate : null
  const unemploymentSource = unemploymentSourceNote()
  const informalitySource = informalitySourceNote()
  const occupationSource = { ...employedSourceNote(), n: undefined }
  const faq = desempleoFaq()

  const regionalTable: RegionalTableRow[] = [{ slug: "nacional", name: "Chile" }, ...regionList].map(({ slug, name }) => ({
    slug, name,
    unemployment: unemploymentFor(slug),
    informality: informalityFor(slug),
  }))
  const regional: LabourRegion[] = regionalTable.map(({ slug, name, unemployment, informality }) => {
    const u = unemployment && isPublishable(unemployment.quality) ? unemployment : null
    return {
      slug, name,
      unemployment: u?.rate ?? null,
      annual: u?.yearChangePp ?? null,
      informality: informality && isPublishable(informality.quality) ? informality.rate : null,
      changes: occupationChanges(slug),
    }
  })
  const occupations: OccupationIndicator[] = OCCUPATION_GROUP_CODES.map((code) => {
    const entry = employedFor(code)
    const employed = entry && isPublishable(entry.employed.quality) ? entry : null
    const informal = entry?.informality
    return {
      code,
      name: groupName(code),
      employed: employed?.employed.value ?? null,
      annual: employed?.yearChange ?? null,
      annualPct: employed?.yearChangePct ?? null,
      informality: informal && isPublishable(informal.quality) ? informal.value : null,
    }
  })

  return (
    <>
      <JsonLd data={desempleoLd(faq)} />
      <section aria-labelledby="desempleo-titulo" className="border-b bg-linear-to-b from-background to-muted/55" data-cta-anchor>
        <div className="container-page pt-14 pb-10 sm:pt-20 sm:pb-14 lg:pt-24">
          <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:gap-12">
            <div>
              <p className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <CalendarDaysIcon className="size-4" aria-hidden="true" /> Trimestre móvil {quarter}
              </p>
              <h1 id="desempleo-titulo" className="display text-[clamp(2.7rem,7vw,4.5rem)] lg:text-[clamp(3.6rem,5vw,4.65rem)]">
                Desempleo en Chile <em className="block">por región y ocupación</em>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Explora cómo se compara tu región con Chile y en qué grupos ocupacionales subió o bajó el empleo.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 sm:mt-8 sm:gap-x-5">
                <Button asChild size="lg" className="h-12 rounded-full px-4 sm:px-5">
                  <a href="#regiones">Comparar regiones <ArrowDownIcon aria-hidden="true" /></a>
                </Button>
                <a href="#cambios" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
                  Cambios de empleo
                </a>
              </div>
            </div>

            <dl aria-label="Indicadores nacionales" className="grid gap-3">
              <div className="dark rounded-[1.5rem] border bg-background px-5 py-5 text-foreground sm:px-6">
                <dt className="text-sm font-medium text-muted-foreground">Tasa de desempleo nacional</dt>
                <dd className="mt-2 text-[clamp(3.5rem,9vw,5.25rem)] leading-none font-medium tracking-tight tabular-nums">
                  {nationalRate === null ? <span className="text-xl"><NoData /></span> : formatRate(nationalRate)}
                </dd>
                {nationalChange !== null && (
                  <dd className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t pt-3 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground tabular-nums">{formatPp(nationalChange)}</span>
                    frente al mismo trimestre del año anterior
                  </dd>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border bg-background px-5 py-4 sm:px-6">
                <dt className="text-sm font-medium text-muted-foreground">Ocupación informal nacional</dt>
                <dd className="text-2xl leading-tight font-semibold tabular-nums">
                  {nationalInformality === null ? <span className="text-sm"><NoData /></span> : formatRate(nationalInformality)}
                </dd>
              </div>
            </dl>
          </div>
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
            Cálculos de MiApoyo con microdatos de la{" "}
            <a href={unemploymentSource.sourceUrl} target="_blank" rel="noopener" className="underline underline-offset-3 hover:text-foreground">
              Encuesta Nacional de Empleo del INE <span className="sr-only">(abre en una pestaña nueva)</span>
            </a>
            . <Link href="/datos/descargas" className="underline underline-offset-3 hover:text-foreground">Descargar datos</Link>
          </p>
        </div>
      </section>

      <RegionExplorer
        regions={regional}
        defaultRegion={DEFAULT_REGION}
        totalGroups={OCCUPATION_GROUP_CODES.length}
        regionSources={
          <>
            <SourceNote note={{ ...unemploymentSource, n: undefined }} />
            <SourceNote note={informalitySource} />
          </>
        }
        regionalTable={<RegionalTable rows={regionalTable} />}
        occupationSource={<SourceNote note={occupationSource} />}
      />

      <section id="grupos" aria-labelledby="grupos-titulo" className="scroll-mt-3 border-y bg-muted/45">
        <div className="container-page py-12 sm:py-16">
          <h2 id="grupos-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Cómo se reparte el empleo en Chile</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Revisa cuántas personas trabajan en cada grupo ocupacional y qué proporción tiene un empleo informal.
          </p>
          <div className="mt-6">
            <OccupationOverview rows={occupations} nationalInformality={nationalInformality} />
          </div>
          <SourceNote note={occupationSource} className="mt-4" />
          <div className="mt-5"><OccupationTable rows={occupations} /></div>
        </div>
      </section>

      <section id="postular" aria-labelledby="postular-titulo" className="container-page scroll-mt-3 py-12 sm:py-16">
        <h2 id="postular-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Para tu próxima postulación</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Las tasas describen el mercado laboral. Revisa los avisos abiertos para saber dónde puedes postular hoy.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {guidance.map(({ href, title, icon: Icon, text }) => (
            <li key={href}>
              <Link href={href} className="group flex h-full flex-col rounded-2xl border p-4 transition-colors hover:border-foreground/35 sm:p-5">
                <span className="mb-4 flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-muted"><Icon className="size-5" aria-hidden="true" /></span>
                  <ArrowUpRightIcon className="size-4 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </span>
                <span className="font-semibold">{title}</span>
                <span className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-muted-foreground">
          Los cargos más pedidos figuran como «Sin dato». Su publicación requiere permiso de SENCE SABE.
        </p>
      </section>

      {faq.length > 0 && (
        <section id="faq" aria-labelledby="faq-titulo" className="border-y bg-muted/45">
          <div className="container-page py-12 sm:py-16">
            <h2 id="faq-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Preguntas frecuentes</h2>
            <div className="mt-6 max-w-3xl divide-y rounded-2xl border bg-background">
              {faq.map(({ question, answer }) => (
                <details key={question} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium hover:underline underline-offset-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                    {question} <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground sm:px-5">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="container-page flex flex-wrap items-center gap-x-6 gap-y-2 py-6 text-sm">
        <Link href={edicionPath(latestEdicion.slug)} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline">Leer el Índice MiApoyo</Link>
        <Link href="/metodologia#desempleo" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline">Metodología</Link>
        <a href={programbiUrl("desempleo", "/datos/desempleo")} target="_blank" rel="noopener" data-track="click_programbi" data-section="desempleo"
          className="inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4 hover:no-underline">
          Serie histórica en ProgramBI <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          <span className="sr-only">(abre en una pestaña nueva)</span>
        </a>
      </div>
    </>
  )
}

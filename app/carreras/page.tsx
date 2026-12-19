import { ArrowDownIcon, ArrowUpRightIcon, AwardIcon, BookOpenIcon, CompassIcon, ScaleIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import {
  cargoPrimarySueldoHref,
  careerCargos,
  careerPath,
  careerTips,
  GROUP_CODES,
  siesAreaToId,
  siesSourceNote,
} from "@/components/careers/career-data"
import {
  CareerHeadToHead,
  CareersInteractiveCatalog,
  type HubCareerItem,
  type HubGroupInfo,
  type HubGroupMetrics,
  RegionalDemandMatrix,
} from "@/components/careers/careers-hub-studio"
import { CvFrame, Reveal, sectionTitle } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
import { loadCachedCarrerasState } from "./_cache"
import { cargos, careers, groupName, isPublishable, lastUpdated, longDate, regions, siesDataset } from "@/lib/data/official"
import { employedFor, employedSourceNote } from "@/lib/data/views"
import { formatCLPShort, formatNumber, formatRate } from "@/lib/format"
import { searchCareers } from "@/lib/search-cargos"
import { buildMetadata } from "@/lib/seo"
import { carrerasHubLd } from "@/lib/structured-data/carreras"

export async function generateMetadata() {
  const { hubIndexable } = await loadCachedCarrerasState()
  return buildMetadata({
    title: "Carreras en Chile: empleabilidad y cargos",
    description:
      "Explora 35 carreras en Chile con cifras oficiales SIES 2026-2027: empleabilidad, ingresos al 4.º año, aranceles, cargos reales y ocupación INE.",
    path: "/carreras",
    noindex: !hubIndexable,
    ogKicker: "Carreras",
  })
}

const SHORT_GROUP_NAMES: Record<string, string> = {
  "1": "Dirección y gerencia",
  "2": "Profesionales",
  "3": "Técnicos de nivel medio",
  "4": "Apoyo administrativo",
  "5": "Servicios y ventas",
  "6": "Agro, pesca y silvicultura",
  "7": "Oficios y operaciones",
  "8": "Operadores de máquinas",
  "9": "Ocupaciones elementales",
}

export default async function CarrerasPage() {
  const employmentNote = employedSourceNote()
  const siesNote = siesSourceNote()
  const updated = lastUpdated(["/carreras"]) ?? siesDataset.downloadedAt
  const aliases = new Map(searchCareers().map((career) => [career.slug, career.synonyms]))

  const { evaluations, rankings: allRankings } = await loadCachedCarrerasState()
  const evalBySlug = new Map(evaluations.map((ev) => [ev.slug, ev]))
  const rankings = allRankings.filter((r) => r.indexable)
  const indexableCareersCount = evaluations.filter((ev) => ev.indexable).length

  const regionOptions = [
    { slug: "nacional", name: "Todo Chile" },
    ...regions.map((r) => ({ slug: r.slug, name: r.name })),
  ]

  const hubGroups: HubGroupInfo[] = GROUP_CODES.map((code) => {
    const fullGroupName = groupName(code)
    const sampleCargos = cargos
      .filter((c) => c.dataGroup.code === code)
      .slice(0, 4)
      .map((c) => ({
        slug: c.slug,
        name: c.name,
        sueldoHref: cargoPrimarySueldoHref(c).href,
      }))

    const tipObj = careerTips([{ code, name: fullGroupName, cargos: [] }])[0]
    const careerNames = careers
      .filter((car) => careerCargos(car).some((cg) => cg.dataGroup.code === code))
      .map((car) => car.name)

    const byRegion: Record<string, HubGroupMetrics> = Object.fromEntries(
      regionOptions.map(({ slug }) => {
        const emp = employedFor(code, slug)
        return [
          slug,
          {
            employed: emp && isPublishable(emp.employed.quality) ? emp.employed.value : null,
          },
        ]
      }),
    )

    return {
      code,
      name: fullGroupName,
      shortName: SHORT_GROUP_NAMES[code] ?? fullGroupName,
      tip: tipObj?.text ?? null,
      sampleCargos,
      careerNames,
      byRegion,
    }
  })

  const hubCareers: HubCareerItem[] = careers
    .map((career) => {
      const ev = evalBySlug.get(career.slug)
      const summary = ev?.summary ?? null
      const area = siesAreaToId(career.siesArea)
      const areaLabel = career.siesArea ?? "Otras áreas"
      const mappedCargos = careerCargos(career)
      const path = careerPath(career)
      return {
        slug: career.slug,
        name: career.name,
        area,
        areaLabel,
        indexable: ev?.indexable ?? false,
        employability1yPct: summary?.employability1yPct ?? null,
        income4yClp: summary?.income4yClp ?? null,
        tuitionMedian2026Clp: summary?.tuitionMedian2026Clp ?? null,
        activeJobsCount: ev?.activeJobsCount ?? 0,
        institutionTypes: summary?.institutionTypes ?? [],
        programbiSlug: career.programbiSlug,
        synonyms: aliases.get(career.slug) ?? [],
        cargos: mappedCargos.map((cg) => ({
          slug: cg.slug,
          name: cg.name,
          synonyms: cg.synonyms,
          groupCode: cg.dataGroup.code,
          groupShortName: SHORT_GROUP_NAMES[cg.dataGroup.code] ?? cg.dataGroup.name,
          sueldoHref: cargoPrimarySueldoHref(cg).href,
        })),
        progression: path
          ? {
              fromSlug: path.from.cargo.slug,
              fromName: path.from.cargo.name,
              fromHref: cargoPrimarySueldoHref(path.from.cargo).href,
              toSlug: path.to.cargo.slug,
              toName: path.to.cargo.name,
              toHref: cargoPrimarySueldoHref(path.to.cargo).href,
            }
          : null,
      }
    })
    .sort((a, b) => Number(b.indexable) - Number(a.indexable) || a.name.localeCompare(b.name, "es"))

  return (
    <>
      <JsonLd
        data={carrerasHubLd({
          careersCount: careers.length,
          dateModified: updated,
          siesEdition: siesDataset.edition,
          sourceUrl: siesNote.sourceUrl,
        })}
      />

      {/* HERO INTACTO TAL COMO PIDIÓ EL USUARIO */}
      <section aria-labelledby="carreras-titulo" data-cta-anchor className="border-b bg-linear-to-b from-background to-muted/70">
        <div className="container-page grid items-center gap-8 pt-14 pb-10 sm:gap-10 sm:pt-20 sm:pb-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12 lg:pt-24 lg:pb-20">
          <div>
            <h1 id="carreras-titulo" className="display text-[clamp(2.75rem,8.5vw,4.5rem)] lg:text-[clamp(3.5rem,5.3vw,4.85rem)]">
              <span className="block">Carreras y en qué</span>{" "}
              <span className="block"><em>se trabaja</em> en Chile</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Busca una carrera, revisa sus cargos asociados y explora en qué grupos ocupacionales trabajan sus titulados por región.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-1 sm:mt-8">
              <Button asChild size="lg" className="h-12 rounded-full px-5">
                <a href="#catalogo">Explorar carreras <ArrowDownIcon aria-hidden="true" /></a>
              </Button>
              <a href="#por-region" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
                Ver datos por región
              </a>
            </div>
          </div>
          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-muted sm:aspect-[2/1] lg:aspect-[3/2] lg:rounded-[1.75rem]">
            <Image
              src="/media/carreras-hero.webp"
              alt=""
              fill
              sizes="(min-width: 1152px) 502px, (min-width: 1024px) 45vw, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
              loading="eager"
              fetchPriority="high"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <CvFrame>
        {/* ETAPA 1: MAPA MAESTRO-DETALLE DE CARRERAS Y SALIDAS LABORALES */}
        <section id="catalogo" aria-labelledby="catalogo-titulo" className="scroll-mt-20 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Explorador interactivo de salidas laborales · SIES {siesDataset.edition}
              </p>
              <h2 id="catalogo-titulo" className={sectionTitle}>
                De lo que estudias a los <em className="italic">puestos reales</em>.
              </h2>
            </div>
            <div className="max-w-md space-y-1.5 text-sm leading-relaxed text-muted-foreground">
              <p>
                {careers.length} carreras analizadas ({indexableCareersCount} fichas completas verificadas) con cifras SIES {siesDataset.edition}, aranceles {siesDataset.tuitionEdition} y cargos activos en MiApoyo.
              </p>
              <p className="text-xs">
                Datos SIES revisados el {longDate(siesDataset.downloadedAt)} (pesos de {siesDataset.pricesMonthLabel}).
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <CareersInteractiveCatalog careers={hubCareers} groups={hubGroups} regions={regionOptions} />
          </Reveal>

          <div className="mt-5">
            <SourceNote note={siesNote} />
          </div>
        </section>

        {/* RANKINGS A5 DE CARRERAS EN CHILE */}
        {rankings.length > 0 && (
          <section id="rankings" aria-labelledby="rankings-titulo" className="scroll-mt-20 p-4 py-12 md:p-8 md:py-16 xl:py-20">
            <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Rankings de educación superior y demanda laboral
                </p>
                <h2 id="rankings-titulo" className={sectionTitle}>
                  Comparativas por <em className="italic">retorno y empleo</em>.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                Cinco rankings construidos con cifras SIES {siesDataset.edition} y avisos laborales activos en Chile de MiApoyo.
              </p>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rankings.map((ranking) => (
                <article
                  key={ranking.slug}
                  className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/45 hover:bg-[#FAFAFA]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-8 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                        <AwardIcon className="size-4 text-foreground" aria-hidden="true" />
                      </span>
                      <span className="rounded-full border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                        {ranking.careersCount} carreras
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold tracking-tight text-foreground">
                      <Link href={`/carreras/rankings/${ranking.slug}`} className="underline-offset-4 hover:underline">
                        {ranking.title}
                      </Link>
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {ranking.description}
                    </p>
                    <ol className="mt-4 space-y-1.5 border-t border-black/[0.06] pt-3 text-xs tabular-nums">
                      {ranking.items.slice(0, 3).map((item) => (
                        <li key={item.slug} className="flex items-center justify-between gap-2">
                          <span className="truncate text-foreground">
                            <span className="mr-1.5 font-semibold text-muted-foreground">#{item.rank}</span>
                            {item.name}
                          </span>
                          <span className="shrink-0 font-semibold text-foreground">
                            {ranking.slug === "mayor-empleabilidad" && item.employability1yPct != null
                              ? formatRate(item.employability1yPct)
                              : ranking.slug === "mas-avisos-activos"
                                ? `${formatNumber(item.activeJobsCount)} avisos`
                                : item.income4yClp != null
                                  ? formatCLPShort(item.income4yClp)
                                  : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3 text-xs">
                    <Link
                      href={`/carreras/rankings/${ranking.slug}`}
                      className="font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      Ver ranking completo
                    </Link>
                    <ArrowUpRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ETAPA 2: COMPARADOR DE SALIDAS LABORALES Y VERSATILIDAD DE CARGOS */}
        <section id="comparador-carreras" aria-labelledby="duelo-carreras-titulo" className="scroll-mt-20 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Versatilidad ocupacional lado a lado
              </p>
              <h2 id="duelo-carreras-titulo" className={sectionTitle}>
                Compara salidas laborales y <em className="italic">cargos reales</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Contrasta cuántos oficios distintos habilita cada formación, sus cifras SIES 2026-2027 y el volumen de personas ocupadas en tu región.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <CareerHeadToHead careers={hubCareers} groups={hubGroups} regions={regionOptions} />
          </Reveal>
        </section>

        {/* ETAPA 3: MATRIZ DE DEMANDA POR REGIÓN */}
        <section id="por-region" aria-labelledby="por-region-titulo" className="scroll-mt-20 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Volumen de empleo por región
              </p>
              <h2 id="por-region-titulo" className={sectionTitle}>
                Dónde hay más <em className="italic">puestos ocupados</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Explora los grupos ocupacionales de cada región por cantidad total de personas ocupadas según la ENE del INE y accede a sus páginas de grupo.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <RegionalDemandMatrix groups={hubGroups} regions={regionOptions} />
          </Reveal>

          <div className="mt-5">
            <SourceNote note={{ ...employmentNote, n: undefined }} />
          </div>
        </section>

        {/* ETAPA 4: TRANSPARENCIA METODOLÓGICA Y GUÍAS PRÁCTICAS */}
        <section aria-labelledby="metodologia-carreras-titulo" className="p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Cómo se construye esta relación
            </p>
            <h2 id="metodologia-carreras-titulo" className={sectionTitle}>
              Datos claros, sin <em className="italic">promesas infladas</em>.
            </h2>
          </Reveal>

          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            <article className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                <CompassIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                Puente carrera a cargos reales
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Una misma carrera suele abrir varios caminos laborales distintos. Documentamos cada correspondencia en nuestra metodología abierta.
              </p>
            </article>

            <article className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                <ScaleIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                Cifras oficiales SIES {siesDataset.edition} y ENE
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Integramos empleabilidad, ingresos brutos en pesos de {siesDataset.pricesMonthLabel}, duración y aranceles {siesDataset.tuitionEdition} del SIES (mifuturo.cl) con ocupación por grupo CIUO del INE.
              </p>
            </article>

            <article className="rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                <BookOpenIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                ¿Aún estás decidiendo qué estudiar?
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Revisa nuestra guía práctica para elegir carrera o especialidad cruzando vocación, demanda regional y retorno real.
              </p>
              <Link
                href="/guias/que-estudiar"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground underline underline-offset-4 hover:no-underline"
              >
                Leer guía Qué estudiar
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </article>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <Link
              href="/metodologia#carreras"
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              Ver metodología de correspondencia
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/datos/desempleo"
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
            >
              Ver desempleo por región y ocupación
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

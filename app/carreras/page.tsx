import { ArrowDownIcon, ArrowUpRightIcon, BookOpenIcon, CompassIcon, ScaleIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { careerCargos, careerPath, careerTips, GROUP_CODES } from "@/components/careers/career-data"
import {
  CareerHeadToHead,
  CareersInteractiveCatalog,
  type HubCareerItem,
  type HubGroupInfo,
  type HubGroupMetrics,
  RegionalDemandMatrix,
} from "@/components/careers/careers-hub-studio"
import { CvFrame, Reveal, sectionTitle } from "@/components/resume/cv-landing"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
import { cargos, careers, groupName, isPublishable, regions } from "@/lib/data/official"
import { employedFor, employedSourceNote, salaryCells, salarySourceNote } from "@/lib/data/views"
import { searchCareers } from "@/lib/search-cargos"
import { buildMetadata } from "@/lib/seo"
import { carrerasHubLd } from "@/lib/structured-data/carreras"

export const metadata = buildMetadata({
  title: "Carreras y en qué se trabaja en Chile",
  description:
    "Explora en qué cargos trabajan los titulados en Chile, compara salidas laborales y revisa empleo y sueldo líquido por región (INE).",
  path: "/carreras",
  ogKicker: "Carreras",
})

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

function classifyCareerArea(slug: string): { area: HubCareerItem["area"]; areaLabel: string } {
  if (slug.includes("medicina") || slug.includes("enfermeria")) {
    return { area: "salud", areaLabel: "Salud" }
  }
  if (slug.includes("comercial") || slug.includes("contador")) {
    return { area: "negocios", areaLabel: "Negocios y finanzas" }
  }
  if (slug.includes("industrial") || slug.includes("computacion") || slug.includes("informatica")) {
    return { area: "ingenieria", areaLabel: "Ingeniería y datos" }
  }
  return { area: "sociales", areaLabel: "Leyes y psicología" }
}

export default function CarrerasPage() {
  const total = salaryCells("total")
  const employmentNote = employedSourceNote()
  const aliases = new Map(searchCareers().map((career) => [career.slug, career.synonyms]))

  const regionOptions = [
    { slug: "nacional", name: "Todo Chile" },
    ...regions.map((r) => ({ slug: r.slug, name: r.name })),
  ]

  const hubGroups: HubGroupInfo[] = GROUP_CODES.map((code) => {
    const fullGroupName = groupName(code)
    const sampleCargos = cargos
      .filter((c) => c.dataGroup.code === code)
      .slice(0, 4)
      .map((c) => ({ slug: c.slug, name: c.name }))

    const tipObj = careerTips([{ code, name: fullGroupName, cargos: [] }])[0]
    const careerNames = careers
      .filter((car) => careerCargos(car).some((cg) => cg.dataGroup.code === code))
      .map((car) => car.name)

    const byRegion: Record<string, HubGroupMetrics> = Object.fromEntries(
      regionOptions.map(({ slug }) => {
        const sal = salaryCells(code, slug)
        const emp = employedFor(code, slug)
        return [
          slug,
          {
            p25: sal?.p25 ?? null,
            p50: sal?.p50 ?? null,
            p75: sal?.p75 ?? null,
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
      const { area, areaLabel } = classifyCareerArea(career.slug)
      const mappedCargos = careerCargos(career)
      const path = careerPath(career)
      return {
        slug: career.slug,
        name: career.name,
        area,
        areaLabel,
        synonyms: aliases.get(career.slug) ?? [],
        cargos: mappedCargos.map((cg) => ({
          slug: cg.slug,
          name: cg.name,
          synonyms: cg.synonyms,
          groupCode: cg.dataGroup.code,
          groupShortName: SHORT_GROUP_NAMES[cg.dataGroup.code] ?? cg.dataGroup.name,
        })),
        progression: path
          ? {
              fromSlug: path.from.cargo.slug,
              fromName: path.from.cargo.name,
              toSlug: path.to.cargo.slug,
              toName: path.to.cargo.name,
            }
          : null,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"))

  return (
    <>
      <JsonLd data={carrerasHubLd()} />

      {/* HERO INTACTO TAL COMO PIDIÓ EL USUARIO */}
      <section aria-labelledby="carreras-titulo" data-cta-anchor className="border-b bg-linear-to-b from-background to-muted/70">
        <div className="container-page grid items-center gap-8 pt-14 pb-10 sm:gap-10 sm:pt-20 sm:pb-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12 lg:pt-24 lg:pb-20">
          <div>
            <h1 id="carreras-titulo" className="display text-[clamp(2.75rem,8.5vw,4.5rem)] lg:text-[clamp(3.5rem,5.3vw,4.85rem)]">
              <span className="block">Carreras y en qué</span>{" "}
              <span className="block"><em>se trabaja</em> en Chile</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Busca una carrera, revisa sus cargos asociados y compara los sueldos y el empleo de sus grupos ocupacionales por región.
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
                Explorador interactivo de salidas laborales
              </p>
              <h2 id="catalogo-titulo" className={sectionTitle}>
                De lo que estudias a los <em className="italic">puestos reales</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Selecciona cualquier carrera para inspeccionar en qué cargos ejercen sus titulados, cómo progresan y cuánto gana ese grupo ocupacional en tu región.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <CareersInteractiveCatalog careers={hubCareers} groups={hubGroups} regions={regionOptions} />
          </Reveal>
        </section>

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
              Contrasta cuántos oficios distintos habilita cada formación, qué cargos puente comparten y el volumen de personas ocupadas en tu región.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <CareerHeadToHead careers={hubCareers} groups={hubGroups} regions={regionOptions} />
          </Reveal>
        </section>

        {/* ETAPA 3: MATRIZ DE DEMANDA VS. SUELDO POR REGIÓN */}
        <section id="por-region" aria-labelledby="por-region-titulo" className="scroll-mt-20 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Volumen de empleo vs. remuneración
              </p>
              <h2 id="por-region-titulo" className={sectionTitle}>
                Dónde hay más trabajo y dónde <em className="italic">se paga más</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Ordena los grupos ocupacionales de cada región por cantidad total de puestos ocupados o por ingreso líquido mensual.
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <RegionalDemandMatrix groups={hubGroups} regions={regionOptions} />
          </Reveal>

          <div className="mt-5 grid gap-3 lg:grid-cols-2 lg:gap-6">
            <SourceNote note={{ ...employmentNote, n: undefined }} />
            {total && <SourceNote note={salarySourceNote(total.estimate, false)} />}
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
                Sueldo del grupo ocupacional INE
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Las cifras salariales provienen de la ESI del INE para el grupo ocupacional del cargo. Los indicadores exclusivos de titulados requieren permiso de Mi Futuro y no se inventan.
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

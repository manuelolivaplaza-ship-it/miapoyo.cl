import { ArrowDownIcon, ArrowUpRightIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { careerCargos, careersByGroup, regionRankings } from "@/components/careers/career-data"
import { CareerSearch } from "@/components/careers/career-search"
import { RegionGroups } from "@/components/careers/region-groups"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import { Button } from "@/components/ui/button"
import { careers } from "@/lib/data/official"
import { employedSourceNote, salaryCells, salarySourceNote } from "@/lib/data/views"
import { searchCareers } from "@/lib/search-cargos"
import { buildMetadata } from "@/lib/seo"
import { carrerasHubLd } from "@/lib/structured-data/carreras"

export const metadata = buildMetadata({
  title: "Carreras y en qué se trabaja en Chile",
  description: "Busca una carrera o cargo y compara el empleo y los sueldos de los grupos ocupacionales por región. Datos del INE.",
  path: "/carreras",
  ogKicker: "Carreras",
})

export default function CarrerasPage() {
  const total = salaryCells("total")
  const employmentNote = employedSourceNote()
  const aliases = new Map(searchCareers().map((career) => [career.slug, career.synonyms]))
  const searchItems = careers.map((career) => ({
    slug: career.slug,
    name: career.name,
    synonyms: aliases.get(career.slug) ?? [],
    cargos: careerCargos(career).map((cargo) => ({
      slug: cargo.slug,
      name: cargo.name,
      synonyms: cargo.synonyms,
      group: cargo.dataGroup.code,
    })),
  })).sort((a, b) => a.name.localeCompare(b.name, "es"))
  const groups = careersByGroup(careers).map(({ code, name }) => ({ code, name }))

  return (
    <>
      <JsonLd data={carrerasHubLd()} />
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

      <section id="catalogo" aria-labelledby="catalogo-titulo" className="container-page scroll-mt-3 py-12 sm:py-16">
        <h2 id="catalogo-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Catálogo de carreras</h2>
        <div className="mt-6 sm:mt-8">
          <CareerSearch items={searchItems} groups={groups} />
        </div>
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          La relación entre carreras y cargos se basa en la{" "}
          <Link href="/metodologia#carreras" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
            metodología de MiApoyo
          </Link>
          . El ingreso y la empleabilidad por carrera figuran como «Sin dato» y requieren permiso de Mi Futuro.
        </p>
      </section>

      <section id="por-region" aria-labelledby="por-region-titulo" className="scroll-mt-3 border-y bg-muted/60">
        <div className="container-page py-12 sm:py-16">
          <h2 id="por-region-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Empleo y sueldos por región</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Compara la cantidad de personas ocupadas y la mediana del sueldo líquido mensual de cada grupo ocupacional.
          </p>
          <div className="mt-6 sm:mt-8">
            <RegionGroups rankings={regionRankings()} />
          </div>
          <div className="mt-6 grid gap-3 lg:grid-cols-2 lg:gap-6">
            <SourceNote note={{ ...employmentNote, n: undefined }} />
            {total && <SourceNote note={salarySourceNote(total.estimate, false)} />}
          </div>
          <Link href="/datos/desempleo" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4 hover:no-underline">
            Ver desempleo por región y ocupación <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  )
}

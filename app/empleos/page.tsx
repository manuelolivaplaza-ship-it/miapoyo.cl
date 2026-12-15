import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellRingIcon,
  BookOpenIcon,
  BriefcaseBusinessIcon,
  CompassIcon,
  FileTextIcon,
  TrendingUpIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import {
  EmpleosHubStudio,
  type JobCardOffer,
  type JobSalaryMap,
} from "@/components/jobs/empleos-hub-studio"
import { SourcesStatus } from "@/components/jobs/sources-status"
import { CvFrame, sectionTitle } from "@/components/site/editorial-frame"
import { LoadingRows } from "@/components/site/states"
import { regionOptions } from "@/lib/alerts/options"
import { cargos, datasets, groupName, regionName } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { publishedJobAggregates } from "@/lib/jobs/aggregate-server"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { contracts, modalities, schedules } from "@/lib/jobs/catalog-model"
import { getVisibleHiringCompanies } from "@/lib/jobs/hiring-directory"
import { resolveCompanyProfileSlug } from "@/lib/jobs/company-eligibility"
import { programbiUrl } from "@/lib/programbi"
import { buildMetadata } from "@/lib/seo"
import { humanFacetLinkLabel } from "@/lib/seo/facet-labels"
import { empleosFacetasWithHysteresis } from "@/lib/sitemaps/segments/empleos-facetas"
import { empresasFromOffersWithHysteresis } from "@/lib/sitemaps/segments/empresas"
import { REMOTE_ONLY_AGGREGATOR_IDS } from "@/lib/structured-data/empleos"
import { MobileCollapse } from "@/components/home/mobile-collapse"
import { cn } from "@/lib/utils"

const base = {
  title: "Ofertas de empleo en Chile con sueldos reales",
  description:
    "Busca avisos de fuentes autorizadas en Chile, revisa sueldos reales y compara las ofertas con tu perfil antes de postular.",
  path: "/empleos",
  ogKicker: "Empleos en Chile",
}

// Metadata estática: queda en el <head>. Los listados filtrados (con parámetros) reciben
// la cabecera X-Robots-Tag «noindex, follow» desde proxy.ts y su canonical apunta al hub.
export const metadata: Metadata = {
  ...buildMetadata(base),
  title: { absolute: "Ofertas de empleo en Chile con sueldos reales · MiApoyo" },
}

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
    text: "Conocer la mediana líquida oficial de tu grupo ocupacional en tu región te ayuda a descartar avisos y a negociar con respaldo.",
  },
  {
    title: "Ordena tu postulación",
    text: "Un currículum claro y adaptado al aviso vale más que postular a cien ofertas al azar.",
  },
  {
    title: "Deja un radar activo y vuelve cuando haya calces altos",
    text: "Guarda cargo, región y sueldo mínimo para recibir avisos compatibles sin repetir la búsqueda todos los días.",
  },
]

const ECOSYSTEM_LINKS = [
  {
    href: "/sueldos",
    title: "Sueldos por cargo y región",
    text: "Cuánto se paga en tu ocupación según la Encuesta Suplementaria de Ingresos (INE).",
    icon: TrendingUpIcon,
  },
  {
    href: "/carreras",
    title: "Carreras y salidas laborales",
    text: "En qué cargos trabajan los titulados en Chile y cómo cambia la demanda por región.",
    icon: CompassIcon,
  },
  {
    href: "/curriculum",
    title: "Currículum conectado",
    text: "Arma o analiza tu CV en 14 plantillas y compáralo con tu cargo objetivo.",
    icon: FileTextIcon,
  },
  {
    href: "/alertas",
    title: "Alertas y radar personal",
    text: "Define tus criterios una sola vez y guarda ofertas según calce real.",
    icon: BellRingIcon,
  },
  {
    href: "/datos/desempleo",
    title: "Datos de desempleo",
    text: "Evolución de la tasa de desocupación, informalidad y ocupados en Chile.",
    icon: BriefcaseBusinessIcon,
  },
  {
    href: "/guias",
    title: "Guías laborales",
    text: "Entrevista, finiquito, contrato y negociación explicados paso a paso.",
    icon: BookOpenIcon,
  },
]

export default function EmpleosPage({ searchParams }: PageProps<"/empleos">) {
  return (
    <>
      {/* Hero editorial luminoso */}
      <section
        aria-labelledby="empleos-titulo"
        data-hero-wash className="relative overflow-x-clip border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-8 pb-8 sm:pt-18 sm:pb-16 lg:pt-22 lg:pb-20"
      >
        <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
          <div className="max-w-3xl">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs max-md:hidden">
              <span className="size-1.5 rounded-full bg-[#121210]" aria-hidden="true" />
              <span>Catálogo con fuentes autorizadas · Referencia oficial INE</span>
            </div>

            <h1
              id="empleos-titulo"
              className="display mt-5 text-[clamp(2.375rem,7vw,5rem)] max-md:mt-0 leading-[0.95] tracking-[-0.025em] text-foreground"
            >
              Ofertas de empleo en Chile con <em className="italic">sueldos reales</em>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground max-md:mt-3 max-md:text-[0.9375rem] sm:text-lg">
              Explora avisos de fuentes autorizadas y publicación directa, compara cada vacante con la mediana salarial
              líquida de su grupo ocupacional y evalúa tu calce antes de postular.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 max-md:mt-5">
              <Link
                href="/registro?seguir=%2Fapp%2Fempleos"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white transition-colors hover:bg-[#121210]/85 max-md:w-full max-md:justify-center"
              >
                <span>Activar radar automático gratis</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/empresas/publicar"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-black/25 max-md:hidden"
              >
                <BriefcaseBusinessIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Publicar aviso gratis</span>
              </Link>
              <Link
                href="/alertas"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-black/25 max-md:hidden"
              >
                <BellRingIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Configurar alertas</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        <section id="buscar" aria-labelledby="buscar-titulo" className="scroll-mt-16 px-4 py-6 sm:px-6 sm:py-10 md:p-8 md:py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 max-md:mb-4">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Buscador en vivo</p>
              <h2 id="buscar-titulo" className={cn(sectionTitle, "mt-1")}>
                Explorar <em className="italic">avisos vigentes</em>
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground max-md:hidden sm:text-sm">
              Cada tarjeta muestra el sueldo informado por la empresa y, cuando coincide con una ocupación medida, la
              referencia líquida del INE.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="min-h-[100svh]">
                <LoadingRows rows={4} label="Cargando buscador de empleos" />
              </div>
            }
          >
            <SearchArea searchParams={searchParams} />
          </Suspense>
        </section>

        {/* Cómo buscar con método y transparencia de fuentes */}
        <section aria-labelledby="metodo-fuentes" className="px-4 py-8 sm:px-6 sm:py-12 md:p-8 md:py-16">
          <div className="grid gap-10 max-sm:gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Método MiApoyo</p>
              <h2 id="metodo-fuentes" className={cn(sectionTitle, "mt-1")}>
                Cómo buscar con <em className="italic">método</em>
              </h2>
              <ol className="mt-7 grid gap-4 max-sm:relative max-sm:-mx-4 max-sm:mt-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:gap-3 max-sm:overflow-x-auto max-sm:scroll-px-4 max-sm:px-4 max-sm:pb-1 max-sm:[scrollbar-width:none] max-sm:[&>li]:w-[78%] max-sm:[&>li]:shrink-0 max-sm:[&>li]:snap-start sm:grid-cols-2">
                {steps.map((s, i) => (
                  <li
                    key={s.title}
                    className="rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5"
                  >
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#121210] text-xs font-semibold text-white tabular-nums">
                      {i + 1}
                    </span>
                    <h3 className="mt-3 text-sm font-semibold text-foreground">{s.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">{s.text}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
              <div>
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Transparencia de fuentes
                </p>
                <h3 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
                  Fuentes de ofertas y su estado actual
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  El catálogo incluye avisos publicados directamente por empresas en Chile mediante sus sistemas de
                  selección y ofertas remotas elegibles para Chile y LatAm desde Himalayas, Remote OK y Jobicy.
                </p>
              </div>
              <div className="mt-5">
                <SourcesStatus />
              </div>
            </div>
          </div>
        </section>

        {/* Enlaces estratégicos al ecosistema */}
        <section aria-labelledby="explora-ecosistema" className="px-4 py-8 sm:px-6 sm:py-12 md:p-8 md:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Prepárate antes de postular
              </p>
              <h2 id="explora-ecosistema" className={cn(sectionTitle, "mt-1")}>
                Datos y herramientas <em className="italic">conectadas</em>
              </h2>
            </div>
          </div>

          <ul className="mt-7 grid gap-4 max-sm:mt-5 max-sm:gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ECOSYSTEM_LINKS.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/35 hover:bg-[#FAFAFA] max-sm:min-h-14 max-sm:justify-center max-sm:px-4 max-sm:py-3 active:bg-[#FAFAFA]"
                  >
                    <div className="max-sm:flex max-sm:items-center max-sm:gap-3">
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA] text-foreground transition-colors group-hover:bg-[#121210] group-hover:text-white">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-foreground max-sm:mt-0 max-sm:flex-1 max-sm:text-[0.9375rem]">{item.title}</h3>
                      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground sm:hidden" aria-hidden="true" />
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground max-sm:hidden">{item.text}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-foreground underline decoration-black/20 underline-offset-4 group-hover:decoration-foreground max-sm:hidden">
                      <span>Abrir sección</span>
                      <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] px-5 py-4 text-sm">
            <p className="text-muted-foreground">
              ¿Buscas empleos especializados en datos o inteligencia de negocios? ProgramBI mantiene una sección
              dedicada a esos perfiles.
            </p>
            <a
              href={programbiUrl("empleos", "/empleos")}
              target="_blank"
              rel="noopener"
              data-track="click_programbi"
              data-section="empleos"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              <span>Ver empleos en ProgramBI</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

const INITIAL_OFFERS_LIMIT = 24

function resolveEsiYear(): number {
  const esi = datasets.find((d) => d.sourceIds.includes("ine-esi"))
  const match = esi?.temporalCoverage?.match(/\b(20\d{2})\b/)
  return match ? Number(match[1]) : 2025
}

function shortenGroupName(name: string): string {
  const idx = name.indexOf(",")
  return (idx > 0 ? name.slice(0, idx) : name).trim()
}

function buildSalaryMap(
  region: string,
  usedCargoSlugs: Set<string>,
  usedCiuoCodes: Set<string>,
  usedGroupCodes: Set<string>,
): JobSalaryMap {
  const targetRegion = region || "nacional"
  const regionLabel = targetRegion === "nacional" ? "nacional" : regionName(targetRegion)
  const esiYear = resolveEsiYear()

  const byCargoSlug: JobSalaryMap["byCargoSlug"] = {}
  const byCiuoCode: JobSalaryMap["byCiuoCode"] = {}
  const byGroupCode: JobSalaryMap["byGroupCode"] = {}

  for (const cargo of cargos) {
    const needsCargo = usedCargoSlugs.has(cargo.slug) || cargos.length <= 120
    const needsCiuo = usedCiuoCodes.has(cargo.ciuo.code) || !byCiuoCode[cargo.ciuo.code]
    const needsGroup = usedGroupCodes.has(cargo.dataGroup.code) || !byGroupCode[cargo.dataGroup.code]
    if (!needsCargo && !needsCiuo && !needsGroup) continue

    const cell = salaryCells(cargo.dataGroup.code, targetRegion)
    if (!cell || cell.p50 === null) continue

    const entry = {
      p50: cell.p50,
      groupCode: cargo.dataGroup.code,
      groupName: cargo.dataGroup.name,
      groupShortName: shortenGroupName(cargo.dataGroup.name),
      esiYear,
      cargoSlug: cargo.slug,
      cargoName: cargo.name,
      regionLabel,
    }

    if (needsCargo) {
      byCargoSlug[cargo.slug] = entry
      usedGroupCodes.add(cargo.dataGroup.code)
    }
    if (needsCiuo) {
      byCiuoCode[cargo.ciuo.code] = entry
      usedGroupCodes.add(cargo.dataGroup.code)
    }
    if (!byGroupCode[cargo.dataGroup.code] && usedGroupCodes.has(cargo.dataGroup.code)) {
      const fullGroup = groupName(cargo.dataGroup.code)
      byGroupCode[cargo.dataGroup.code] = {
        p50: cell.p50,
        groupCode: cargo.dataGroup.code,
        groupName: fullGroup,
        groupShortName: shortenGroupName(fullGroup),
        esiYear,
        regionLabel,
      }
    }
  }

  for (const code of usedGroupCodes) {
    if (byGroupCode[code]) continue
    const cell = salaryCells(code, targetRegion)
    if (!cell || cell.p50 === null) continue
    const fullGroup = groupName(code)
    byGroupCode[code] = {
      p50: cell.p50,
      groupCode: code,
      groupName: fullGroup,
      groupShortName: shortenGroupName(fullGroup),
      esiYear,
      regionLabel,
    }
  }

  return { byCargoSlug, byCiuoCode, byGroupCode }
}

async function SearchArea({ searchParams }: { searchParams: PageProps<"/empleos">["searchParams"] }) {
  const sp = await searchParams
  const q = first(sp.q)?.trim() ?? ""
  const regions = regionOptions()
  const requestedRegion = first(sp.region)
  const region =
    requestedRegion && requestedRegion !== "todas" && regions.some(({ slug }) => slug === requestedRegion)
      ? requestedRegion
      : ""
  const comuna = first(sp.comuna)?.trim() ?? ""
  const modalidad = modalities.find((value) => value === first(sp.modalidad)) ?? ""
  const jornada = schedules.find((value) => value === first(sp.jornada)) ?? ""
  const contrato = contracts.find((value) => value === first(sp.contrato)) ?? ""
  const rawHoras = first(sp.horas)
  const horas =
    rawHoras === "<=40" || rawHoras === "41-42" || rawHoras === "43-44" || rawHoras === "no-declara"
      ? rawHoras
      : rawHoras === "40"
        ? "<=40"
        : rawHoras === "42"
          ? "41-42"
          : ""
  const inclusion = first(sp.inclusion) === "1"
  const sinExperiencia = first(sp.sinExperiencia) === "1"
  const primerEmpleo = first(sp.primerEmpleo) === "1"
  const rawTab = first(sp.tab)
  const tab = rawTab === "internacional" ? "internacional" : "chile"
  const filtered = Boolean(
    q || region || comuna || modalidad || jornada || contrato || horas || inclusion || sinExperiencia || primerEmpleo,
  )

  const [catalog, aggregation, hiringCompanies] = await Promise.all([
    getSearchCatalog(),
    filtered ? Promise.resolve([]) : publishedJobAggregates(),
    getVisibleHiringCompanies(),
  ])

  const onlyRemote = catalog.offers.length > 0 && catalog.offers.every((offer) => offer.modality === "remoto")
  const hasSourceError = catalog.sources.some(({ state }) => state === "error")

  // Serializa solo los 24 avisos iniciales de la pestana activa para reducir el payload RSC,
  // pero calcula los totales reales del catálogo completo para el encabezado y pestañas (v8 §6.1).
  const activeOffers = catalog.offers.filter((offer) => offer.availability !== "closed")
  const chilePool = activeOffers.filter(
    (offer) => !offer.isInternationalRemote && !REMOTE_ONLY_AGGREGATOR_IDS.has(offer.source.id),
  )
  const intlPool = activeOffers.filter(
    (offer) => Boolean(offer.isInternationalRemote || REMOTE_ONLY_AGGREGATOR_IDS.has(offer.source.id)),
  )
  const totalChileCount = chilePool.length
  const totalInternacionalCount = intlPool.length
  const activeCompanyPortalsCount = new Set(activeOffers.map((o) => o.source.id)).size

  const tabPool = tab === "internacional" ? intlPool : chilePool

  const serializableOffers: JobCardOffer[] = tabPool
    .slice(0, INITIAL_OFFERS_LIMIT)
    .map((offer) => ({
      id: offer.id,
      title: offer.title,
      company: offer.company,
      cargoSlug: offer.cargoSlug,
      ciuoCode: offer.ciuoCode,
      regionSlug: offer.regionSlug,
      comuna: offer.comuna,
      coverage: offer.coverage,
      modality: offer.modality,
      schedule: offer.schedule,
      contract: offer.contract,
      salary: offer.salary,
      minYears: offer.minYears,
      seniority: offer.seniority,
      skills: offer.skills,
      requiredSkills: offer.requiredSkills,
      preferredSkills: offer.preferredSkills,
      availability: offer.availability,
      datePosted: offer.datePosted,
      source: offer.source,
      url: offer.url,
      language: offer.language,
      requiresEnglish: offer.requiresEnglish,
      sourceListingUrl: offer.sourceListingUrl,
      lastVerifiedAt: offer.lastVerifiedAt,
      weeklyHours: offer.weeklyHours,
      inclusionLaw21015: offer.inclusionLaw21015,
      noExperience: offer.noExperience,
      firstJob: offer.firstJob,
      verifiedEmployer: offer.verifiedEmployer,
      fullDescriptionAllowed: offer.fullDescriptionAllowed,
      isInternationalRemote: offer.isInternationalRemote,
      alsoPublishedOn: offer.alsoPublishedOn,
      scamFlags: offer.scamFlags,
      employerSlug: offer.employerSlug,
      companyLogoUrl: offer.companyLogoUrl,
      companyLogoUrl192: offer.companyLogoUrl192,
    }))

  const usedCargoSlugs = new Set<string>()
  const usedCiuoCodes = new Set<string>()
  const usedGroupCodes = new Set<string>()
  for (const offer of serializableOffers) {
    if (offer.cargoSlug) usedCargoSlugs.add(offer.cargoSlug)
    if (offer.ciuoCode) {
      usedCiuoCodes.add(offer.ciuoCode)
      usedGroupCodes.add(offer.ciuoCode.slice(0, 1))
    }
  }
  for (const item of aggregation) {
    usedCargoSlugs.add(item.cargoSlug)
  }
  const salaryMap = buildSalaryMap(region, usedCargoSlugs, usedCiuoCodes, usedGroupCodes)

  const cargosIndex = cargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    synonyms: c.synonyms,
  }))

  const chileOnlyOffers = catalog.offers.filter(
    (o) => o.availability !== "closed" && !o.isInternationalRemote && !REMOTE_ONLY_AGGREGATOR_IDS.has(o.source.id),
  )
  const [indexableFacets, indexableEmpresas] = await Promise.all([
    empleosFacetasWithHysteresis(chileOnlyOffers),
    empresasFromOffersWithHysteresis(chileOnlyOffers),
  ])
  const companyNames = new Map<string, string>()
  for (const offer of chileOnlyOffers) {
    const slug = resolveCompanyProfileSlug(offer)
    const name = offer.company?.trim()
    if (slug && name && !companyNames.has(slug)) {
      companyNames.set(slug, name)
    }
  }
  const seenDirectoryPaths = new Set<string>()
  const directoryPaths: string[] = []
  const addDirectoryPath = (p: string) => {
    if (seenDirectoryPaths.has(p)) return
    seenDirectoryPaths.add(p)
    directoryPaths.push(p)
  }
  for (const agg of aggregation) {
    addDirectoryPath(`/empleos/${agg.cargoSlug}/${agg.regionSlug}`)
  }
  for (const agg of aggregation) {
    addDirectoryPath(`/empleos/${agg.cargoSlug}`)
  }
  for (const f of indexableFacets) {
    addDirectoryPath(f.path)
  }
  for (const e of indexableEmpresas) {
    addDirectoryPath(e.path)
  }

  return (
    <>
      <EmpleosHubStudio
        key={`${tab}|${q}|${region}|${comuna}|${modalidad}|${jornada}|${contrato}|${horas}|${inclusion}|${sinExperiencia}|${primerEmpleo}`}
        initialTab={tab}
        initialQuery={q}
        initialRegion={region}
        initialComuna={comuna}
        initialModality={modalidad}
        initialSchedule={jornada}
        initialContract={contrato}
        initialWeeklyHours={horas}
        initialInclusion={inclusion}
        initialNoExperience={sinExperiencia}
        initialFirstJob={primerEmpleo}
        regions={regions}
        offers={serializableOffers}
        salaryMap={salaryMap}
        cargosIndex={cargosIndex}
        aggregation={aggregation}
        sources={catalog.sources}
        hasSourceError={hasSourceError}
        onlyRemote={onlyRemote}
        hiringCompanies={hiringCompanies}
        totalChileCount={totalChileCount}
        totalInternacionalCount={totalInternacionalCount}
        activeCompanyPortalsCount={activeCompanyPortalsCount}
        serverNowMs={Date.parse(catalog.checkedAt)}
      />

      {(directoryPaths.length > 0 || indexableEmpresas.length > 0) && (
        <nav
          aria-label="Explorar empleos por faceta y empresa"
          className="mt-8 rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4 sm:p-5"
        >
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Directorios activos en Chile
          </p>
          <MobileCollapse limit={12} label="Ver todos los directorios">
          <ul className="mt-3 flex flex-wrap gap-2">
            <li><Link
              href="/empresas"
              className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-background px-3 text-xs text-foreground hover:border-black/25 max-md:min-h-10"
            >
              Directorio de empresas
            </Link></li>
            {directoryPaths.map((p) => (
              <li key={p}><Link
                href={p}
                className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-background px-3 text-xs text-foreground hover:border-black/25 max-md:min-h-10"
              >
                {humanFacetLinkLabel(p, companyNames)}
              </Link></li>
            ))}
          </ul>
          </MobileCollapse>
        </nav>
      )}
    </>
  )
}

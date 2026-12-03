"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellSimpleRingingIcon,
  ChatsCircleIcon,
  CheckCircleIcon,
  CurrencyCircleDollarIcon,
  FileTextIcon,
} from "@phosphor-icons/react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import Image from "next/image"
import Link from "next/link"
import { useId, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export interface SalaryRegionDatum {
  slug: string
  name: string
  p25: number | null
  p50: number
  p75: number | null
  hasRegionalPage: boolean
}

export interface ShowcaseCargo {
  slug: string
  name: string
  group: string
  byRegion: SalaryRegionDatum[]
}

export interface ToolsShowcaseProps {
  cargosCount: number
  regionsCount: number
  templatesCount: number
  featuredCargos: ShowcaseCargo[]
  regions: { slug: string; name: string }[]
}

type ChapterId = "sueldos" | "curriculum" | "empleos" | "asistente"

const clp = (value: number) => "$" + Math.round(value).toLocaleString("es-CL")
const clpShort = (value: number) =>
  value >= 1_000_000
    ? "$" + (value / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 2 }) + " M"
    : "$" + Math.round(value / 1000) + " mil"

// ---------- Escenario 1: Sueldos oficiales ----------

function SueldosStage({
  featuredCargos,
  regionsCount,
}: {
  featuredCargos: ShowcaseCargo[]
  regionsCount: number
}) {
  const [cargoIdx, setCargoIdx] = useState(0)
  const selectedCargo = featuredCargos[cargoIdx] ?? featuredCargos[0]

  const availableRegions = selectedCargo?.byRegion ?? []
  const [regionSlug, setRegionSlug] = useState<string>(availableRegions[0]?.slug ?? "nacional")

  const activeRegion =
    availableRegions.find((r) => r.slug === regionSlug) ?? availableRegions[0]

  const maxBound = useMemo(() => {
    const values = featuredCargos.flatMap((c) =>
      c.byRegion.map((r) => r.p75 ?? r.p50),
    )
    return Math.max(...values, 1) * 1.08
  }, [featuredCargos])

  if (!selectedCargo || !activeRegion) return null

  const cargoHref =
    activeRegion.slug !== "nacional" && activeRegion.hasRegionalPage
      ? `/sueldos/${selectedCargo.slug}/${activeRegion.slug}`
      : `/sueldos/${selectedCargo.slug}`

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      {/* Selector de región real */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar sueldo por región">
        {availableRegions.map((reg) => {
          const active = reg.slug === activeRegion.slug
          return (
            <button
              key={reg.slug}
              type="button"
              onClick={() => setRegionSlug(reg.slug)}
              aria-pressed={active}
              className={cn(
                "min-h-9 rounded-lg px-3 text-xs font-medium transition-colors",
                active
                  ? "bg-white text-[#141414]"
                  : "border border-white/12 bg-white/5 text-[#D4D4D4] hover:border-white/25 hover:bg-white/10 hover:text-white",
              )}
            >
              {reg.name}
            </button>
          )
        })}
      </div>

      {/* Cifra principal y barra de rango */}
      <div className="rounded-xl border border-white/10 bg-[#1B1B1B] p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-white">{selectedCargo.name}</p>
            <p className="text-xs text-[#A3A3A3]">
              {selectedCargo.group} · {activeRegion.name}
            </p>
          </div>
          <span className="text-xs text-[#A3A3A3] tabular-nums">
            {regionsCount} regiones disponibles
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-4xl leading-none font-bold tracking-tight text-white tabular-nums sm:text-5xl">
            {clp(activeRegion.p50)}
          </p>
          <span className="text-xs text-[#B5B5B5]">mediana líquida mensual</span>
        </div>

        <div className="mt-5">
          <div className="relative h-2.5 rounded-full bg-white/10">
            {activeRegion.p25 !== null && activeRegion.p75 !== null && (
              <motion.div
                className="absolute inset-y-0 rounded-full bg-white/30"
                animate={{
                  left: `${(activeRegion.p25 / maxBound) * 100}%`,
                  width: `${((activeRegion.p75 - activeRegion.p25) / maxBound) * 100}%`,
                }}
                transition={{ type: "spring", stiffness: 140, damping: 22 }}
              />
            )}
            <motion.div
              className="absolute -top-1 h-4.5 w-1 -translate-x-1/2 rounded-full bg-white"
              animate={{ left: `${(activeRegion.p50 / maxBound) * 100}%` }}
              transition={{ type: "spring", stiffness: 140, damping: 22 }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[0.6875rem] text-[#B5B5B5] tabular-nums">
            <span>P25: {activeRegion.p25 !== null ? clpShort(activeRegion.p25) : "Sin dato"}</span>
            <span>50% central</span>
            <span>P75: {activeRegion.p75 !== null ? clpShort(activeRegion.p75) : "Sin dato"}</span>
          </div>
        </div>
      </div>

      {/* Lista seleccionable de cargos destacados */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs text-[#A3A3A3]">
          <span>Compara otro cargo en {activeRegion.name}</span>
          <Link
            href={cargoHref}
            className="inline-flex items-center gap-1 font-medium text-white underline-offset-4 hover:underline"
          >
            Abrir ficha completa
            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {featuredCargos.map((cargo, idx) => {
            const datum =
              cargo.byRegion.find((r) => r.slug === activeRegion.slug) ?? cargo.byRegion[0]
            const selected = idx === cargoIdx
            return (
              <button
                key={cargo.slug}
                type="button"
                onClick={() => setCargoIdx(idx)}
                aria-pressed={selected}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                  selected
                    ? "border-white/35 bg-white/12 text-white"
                    : "border-white/8 bg-white/[0.03] text-[#D4D4D4] hover:border-white/20 hover:bg-white/[0.07]",
                )}
              >
                <span className="truncate font-medium">{cargo.name}</span>
                <span className="shrink-0 tabular-nums text-[#B5B5B5]">
                  {datum ? clpShort(datum.p50) : "Sin dato"}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ---------- Escenario 2: Currículum y ATS ----------

const cvTemplates = [
  { id: "azurill", name: "Azurill", style: "1 columna · ATS" },
  { id: "chikorita", name: "Chikorita", style: "2 columnas · Moderna" },
  { id: "gengar", name: "Gengar", style: "Alto contraste" },
  { id: "onyx", name: "Onyx", style: "Clásica · Compacta" },
] as const

const atsChecks = [
  "Secciones estándar legibles por filtros ATS",
  "Un solo formato de fechas en todo el historial",
  "Redacción orientada a logros y herramientas",
  "Exportación limpia en PDF y Word sin marcas",
] as const

function CurriculumStage() {
  const [selected, setSelected] = useState<(typeof cvTemplates)[number]["id"]>("azurill")
  const current = cvTemplates.find((t) => t.id === selected) ?? cvTemplates[0]

  return (
    <div className="grid flex-1 gap-6 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:items-center">
      {/* Hoja real de plantilla */}
      <div className="relative mx-auto aspect-[210/297] w-full max-w-[14.5rem] overflow-hidden rounded-lg bg-white shadow-[0_24px_50px_-16px_rgb(0_0_0/0.75)] ring-1 ring-white/15">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="size-full"
          >
            <Image
              src={`/templates/jpg/${current.id}.jpg`}
              alt={`Plantilla de currículum ${current.name}`}
              width={510}
              height={720}
              sizes="15rem"
              className="size-full object-cover object-top"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Selector de plantilla y criterios ATS */}
      <div className="flex flex-col justify-between gap-5">
        <div>
          <p className="text-xs font-medium text-[#A3A3A3]">Prueba cambiar de plantilla</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {cvTemplates.map((tpl) => {
              const active = tpl.id === selected
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelected(tpl.id)}
                  aria-pressed={active}
                  className={cn(
                    "min-h-11 rounded-lg border px-3 py-2 text-left transition-colors",
                    active
                      ? "border-white bg-white text-[#141414]"
                      : "border-white/12 bg-white/5 text-[#E5E5E5] hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  <span className="block text-xs font-semibold">{tpl.name}</span>
                  <span className={cn("block text-[0.6875rem]", active ? "text-[#525252]" : "text-[#A3A3A3]")}>
                    {tpl.style}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <ul className="space-y-2 border-t border-white/10 pt-4 text-xs text-[#D4D4D4]">
          {atsChecks.map((check) => (
            <li key={check} className="flex items-start gap-2">
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-white" weight="fill" aria-hidden="true" />
              <span>{check}</span>
            </li>
          ))}
        </ul>

        <Link
          href="/curriculum"
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-semibold text-[#141414] transition-colors hover:bg-white/90"
        >
          Editar con {current.name}
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

// ---------- Escenario 3: Empleos y alertas ----------

const modalityOptions = [
  { id: "", label: "Todas" },
  { id: "remoto", label: "Remota" },
  { id: "hibrido", label: "Híbrida" },
  { id: "presencial", label: "Presencial" },
] as const

function EmpleosStage({
  featuredCargos,
  regions,
}: {
  featuredCargos: ShowcaseCargo[]
  regions: { slug: string; name: string }[]
}) {
  const cargoOptions = featuredCargos.slice(0, 4)
  const regionOptions = [{ slug: "", name: "Todo Chile" }, ...regions.slice(0, 3)]

  const [selectedCargo, setSelectedCargo] = useState(cargoOptions[0]?.name ?? "Analista de datos")
  const [selectedRegion, setSelectedRegion] = useState("")
  const [selectedModality, setSelectedModality] = useState<string>("")

  const params = new URLSearchParams()
  if (selectedCargo) params.set("q", selectedCargo)
  if (selectedRegion) params.set("region", selectedRegion)
  if (selectedModality) params.set("modalidad", selectedModality)
  const searchHref = `/empleos?${params.toString()}`

  const regionName = regionOptions.find((r) => r.slug === selectedRegion)?.name ?? "Todo Chile"
  const modalityName = modalityOptions.find((m) => m.id === selectedModality)?.label ?? "Todas"

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="space-y-4">
        <div>
          <p className="text-xs font-medium text-[#A3A3A3]">1. Elige el cargo</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {cargoOptions.map((c) => {
              const active = c.name === selectedCargo
              return (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setSelectedCargo(c.name)}
                  aria-pressed={active}
                  className={cn(
                    "min-h-10 rounded-lg px-3 text-xs font-medium transition-colors",
                    active
                      ? "bg-white text-[#141414]"
                      : "border border-white/12 bg-white/5 text-[#D4D4D4] hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  {c.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#A3A3A3]">2. Región y modalidad</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {regionOptions.map((r) => {
              const active = r.slug === selectedRegion
              return (
                <button
                  key={r.slug || "todas"}
                  type="button"
                  onClick={() => setSelectedRegion(r.slug)}
                  aria-pressed={active}
                  className={cn(
                    "min-h-10 rounded-lg px-3 text-xs font-medium transition-colors",
                    active
                      ? "bg-white text-[#141414]"
                      : "border border-white/12 bg-white/5 text-[#D4D4D4] hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  {r.name}
                </button>
              )
            })}
            <span className="mx-1 hidden self-center text-white/20 sm:inline" aria-hidden="true">|</span>
            {modalityOptions.map((m) => {
              const active = m.id === selectedModality
              return (
                <button
                  key={m.id || "todas-mod"}
                  type="button"
                  onClick={() => setSelectedModality(m.id)}
                  aria-pressed={active}
                  className={cn(
                    "min-h-10 rounded-lg px-3 text-xs font-medium transition-colors",
                    active
                      ? "bg-white text-[#141414]"
                      : "border border-white/12 bg-white/5 text-[#D4D4D4] hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  {m.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Resumen vivo conectado a /empleos */}
      <div className="rounded-xl border border-white/10 bg-[#1B1B1B] p-4 sm:p-5">
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-xs">
          <dt className="text-[#A3A3A3]">Cargo</dt>
          <dd className="font-medium text-white">{selectedCargo}</dd>
          <dt className="text-[#A3A3A3]">Región</dt>
          <dd className="font-medium text-white">{regionName}</dd>
          <dt className="text-[#A3A3A3]">Modalidad</dt>
          <dd className="font-medium text-white">{modalityName}</dd>
          <dt className="text-[#A3A3A3]">Alertas</dt>
          <dd className="text-[#D4D4D4]">Avisos automáticos en tu panel personal</dd>
        </dl>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-xs text-[#A3A3A3]">Solo fuentes con permiso explícito</span>
          <Link
            href={searchHref}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-semibold text-[#141414] transition-colors hover:bg-white/90"
          >
            Buscar con este filtro
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  )
}

// ---------- Escenario 4: Asistente laboral ----------

function AsistenteStage({ primaryCargo }: { primaryCargo?: ShowcaseCargo }) {
  const national = primaryCargo?.byRegion.find((r) => r.slug === "nacional") ?? primaryCargo?.byRegion[0]
  const cargoName = primaryCargo?.name ?? "Analista de datos"
  const cargoSlug = primaryCargo?.slug ?? "analista-de-datos"

  const prompts = [
    {
      id: "sueldo",
      label: `¿Cuánto paga ${cargoName.toLowerCase()}?`,
      question: `¿Cuál es el sueldo líquido de ${cargoName.toLowerCase()} en Chile?`,
      answerLead: national
        ? `La mediana líquida nacional del grupo ocupacional (${primaryCargo?.group}) es ${clp(national.p50)} al mes.`
        : "Puedes revisar el sueldo mediano oficial por cargo y región en las fichas del INE.",
      points: [
        national?.p25 && national?.p75
          ? `La mitad central de las personas ocupadas gana entre ${clpShort(national.p25)} y ${clpShort(national.p75)}.`
          : "Incluye rango intercuartil P25 y P75 cuando cumple estándar de calidad.",
        "Fuente: INE, Encuesta Suplementaria de Ingresos 2025.",
      ],
      linkHref: `/sueldos/${cargoSlug}`,
      linkLabel: `Ver ficha de ${cargoName}`,
    },
    {
      id: "entrevista",
      label: "Prepara mi entrevista",
      question: `Tengo entrevista para ${cargoName.toLowerCase()} esta semana. ¿Qué preparo?`,
      answerLead: "Prepara tres respuestas concretas antes de entrar:",
      points: [
        "Un caso real tuyo: problema, qué hiciste y qué resultado cambió.",
        "Una explicación simple de la herramienta principal que pide el cargo.",
        "Dos preguntas sobre las metas del equipo en los primeros 90 días.",
      ],
      linkHref: "/guias/entrevista-de-trabajo",
      linkLabel: "Leer guía de entrevistas",
    },
    {
      id: "cv",
      label: "¿Cómo mejorar mi CV?",
      question: "¿Qué reviso primero para que mi currículum pase filtros ATS?",
      answerLead: "Cuatro ajustes rápidos antes de postular:",
      points: [
        "Usa el nombre exacto del cargo al que postulas en tu titular.",
        "Unifica el formato de fechas (por ejemplo, mar. 2024 a dic. 2025).",
        "Cambia tareas genéricas por logros concretos y herramientas reales.",
      ],
      linkHref: "/curriculum",
      linkLabel: "Revisar mi CV ahora",
    },
  ]

  const [activePrompt, setActivePrompt] = useState(prompts[0].id)
  const current = prompts.find((p) => p.id === activePrompt) ?? prompts[0]

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ejemplos de consulta al asistente">
        {prompts.map((item) => {
          const active = item.id === activePrompt
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePrompt(item.id)}
              aria-pressed={active}
              className={cn(
                "min-h-10 rounded-lg px-3 text-xs font-medium transition-colors",
                active
                  ? "bg-white text-[#141414]"
                  : "border border-white/12 bg-white/5 text-[#D4D4D4] hover:border-white/25 hover:bg-white/10",
              )}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-3"
        >
          <p className="ml-auto w-fit max-w-[88%] rounded-xl rounded-br-sm bg-white px-4 py-2.5 text-sm font-medium text-[#141414]">
            {current.question}
          </p>

          <div className="rounded-xl rounded-bl-sm border border-white/12 bg-[#1B1B1B] p-4 text-sm">
            <p className="font-medium text-white">{current.answerLead}</p>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#D4D4D4]">
              {current.points.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-white/60" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3.5 border-t border-white/10 pt-3">
              <Link
                href={current.linkHref}
                className="inline-flex items-center gap-1 text-xs font-medium text-white underline-offset-4 hover:underline"
              >
                {current.linkLabel}
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
        <span className="text-xs text-[#A3A3A3]">Simulador de entrevistas y consulta de datos</span>
        <Link
          href="/asistente"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-semibold text-[#141414] transition-colors hover:bg-white/90"
        >
          Hacer mi propia pregunta
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

// ---------- Componente principal ----------

export function ToolsShowcase({
  cargosCount,
  regionsCount,
  templatesCount,
  featuredCargos,
  regions,
}: ToolsShowcaseProps) {
  const id = useId()
  const [active, setActive] = useState<ChapterId>("sueldos")
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const chapters: {
    id: ChapterId
    num: string
    label: string
    caption: string
    icon: typeof CurrencyCircleDollarIcon
    headline: { before: string; emphasis: string; after: string }
    summary: string
    bullets: string[]
    primaryHref: string
    primaryLabel: string
    secondaryHref: string
    secondaryLabel: string
    stageTitle: string
    stageMeta: string
  }[] = [
    {
      id: "sueldos",
      num: "01",
      label: "Sueldos oficiales",
      caption: "Por cargo y región",
      icon: CurrencyCircleDollarIcon,
      headline: { before: "El sueldo real antes de ", emphasis: "negociar", after: "." },
      summary: "Mediana líquida mensual y rango donde gana la mitad central de las personas, calculados sobre la encuesta oficial del INE.",
      bullets: [
        `${cargosCount} fichas de cargo con desglose en ${regionsCount} regiones.`,
        "Rango intercuartil P25, mediana P50 y P75 con estándar de calidad.",
        "Fuente, periodo y metodología visibles en cada cifra.",
      ],
      primaryHref: "/sueldos",
      primaryLabel: `Ver los ${cargosCount} cargos`,
      secondaryHref: "/metodologia",
      secondaryLabel: "Cómo calculamos",
      stageTitle: "Explorador de sueldos",
      stageMeta: "INE · ESI 2025",
    },
    {
      id: "curriculum",
      num: "02",
      label: "Currículum y ATS",
      caption: `${templatesCount} plantillas y chat`,
      icon: FileTextIcon,
      headline: { before: "Tu currículum listo para ", emphasis: "pasar filtros", after: "." },
      summary: "Crea tu CV desde cero o sube el que ya tienes para ajustar redacción, secciones y diseño conversando por chat.",
      bullets: [
        `${templatesCount} plantillas limpias diseñadas para lectura humana y ATS.`,
        "Revisión de fechas, claridad del cargo y logros medibles.",
        "Descarga directa en PDF o Word sin marcas de agua.",
      ],
      primaryHref: "/curriculum",
      primaryLabel: "Abrir editor de CV",
      secondaryHref: "/guias/como-hacer-un-curriculum",
      secondaryLabel: "Guía de currículum",
      stageTitle: "Estudio de plantillas",
      stageMeta: `${templatesCount} diseños disponibles`,
    },
    {
      id: "empleos",
      num: "03",
      label: "Empleos y alertas",
      caption: "Filtros a tu medida",
      icon: BellSimpleRingingIcon,
      headline: { before: "Ofertas filtradas según ", emphasis: "tu perfil", after: "." },
      summary: "Busca avisos de fuentes autorizadas por cargo, región y modalidad, y guarda alertas para no repetir búsquedas.",
      bullets: [
        "Comparación directa entre tu perfil y los requisitos del aviso.",
        "Filtros por modalidad presencial, híbrida o remota desde Chile.",
        "Solo fuentes verificadas con permiso explícito de publicación.",
      ],
      primaryHref: "/empleos",
      primaryLabel: "Explorar empleos",
      secondaryHref: "/registro?seguir=%2Fapp%2Fempleos",
      secondaryLabel: "Activar mi radar gratis",
      stageTitle: "Configurador de búsqueda",
      stageMeta: "Conectado a /empleos",
    },
    {
      id: "asistente",
      num: "04",
      label: "Asistente laboral",
      caption: "Cifras con fuente",
      icon: ChatsCircleIcon,
      headline: { before: "Respuestas con datos y ", emphasis: "práctica real", after: "." },
      summary: "Pregunta por sueldos, simula una entrevista paso a paso o evalúa un cambio de rubro con citas directas de la plataforma.",
      bullets: [
        "Cuando cita un sueldo o tasa de desempleo, enlaza su fuente oficial.",
        "Simulador de entrevista pregunta a pregunta con retroalimentación.",
        "Sin datos inventados: si una cifra no existe, te lo dice claro.",
      ],
      primaryHref: "/asistente",
      primaryLabel: "Abrir el asistente",
      secondaryHref: "/guias/entrevista-de-trabajo",
      secondaryLabel: "Guía de entrevistas",
      stageTitle: "Vista previa del chat",
      stageMeta: "Datos oficiales + guía",
    },
  ]

  const currentIndex = chapters.findIndex((c) => c.id === active)
  const current = chapters[currentIndex] ?? chapters[0]
  const activeTabId = `${id}-tab-${current.id}`
  const panelId = `${id}-panel`

  function onTabKeyDown(e: React.KeyboardEvent, index: number) {
    let next = -1
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (index + 1) % chapters.length
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (index - 1 + chapters.length) % chapters.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = chapters.length - 1
    if (next >= 0) {
      e.preventDefault()
      setActive(chapters[next].id)
      tabRefs.current[next]?.focus()
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div>
        {/* Riel superior de 4 capítulos sin scroll horizontal */}
        <div
          role="tablist"
          aria-label="Herramientas de MiApoyo"
          className="grid grid-cols-2 divide-x divide-y divide-border border-y border-border md:grid-cols-4 md:divide-y-0"
        >
          {chapters.map((chapter, index) => {
            const selected = chapter.id === active
            const Icon = chapter.icon
            return (
              <button
                key={chapter.id}
                ref={(el) => {
                  tabRefs.current[index] = el
                }}
                type="button"
                role="tab"
                id={`${id}-tab-${chapter.id}`}
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(chapter.id)}
                onKeyDown={(e) => onTabKeyDown(e, index)}
                className={cn(
                  "group relative flex min-h-14 flex-col justify-between gap-1 px-4 py-3.5 text-left transition-colors sm:px-5 sm:py-4",
                  selected ? "bg-muted/45 text-foreground" : "text-muted-foreground hover:bg-muted/25 hover:text-foreground",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">{chapter.num}</span>
                  <Icon
                    className={cn("size-4 transition-colors", selected ? "text-foreground" : "text-muted-foreground")}
                    weight={selected ? "fill" : "regular"}
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <span className="block text-sm font-semibold tracking-tight sm:text-base">{chapter.label}</span>
                  <span className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{chapter.caption}</span>
                </div>
                {selected && (
                  <motion.span
                    layoutId={`${id}-indicator`}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground"
                    transition={{ type: "spring", stiffness: 320, damping: 30 }}
                  />
                )}
              </button>
            )
          })}
        </div>

        {/* Escenario asimétrico: narrativa editorial a la izquierda, instrumento vivo oscuro a la derecha */}
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:items-stretch lg:gap-10"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`copy-${current.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="flex flex-col justify-between gap-6 py-1"
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground tabular-nums">
                  Herramienta {current.num} de 04
                </p>
                <h3 className="display mt-3 text-[clamp(2rem,3.4vw,2.85rem)] leading-[1.02] tracking-[-0.02em]">
                  {current.headline.before}
                  <em className="italic">{current.headline.emphasis}</em>
                  {current.headline.after}
                </h3>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground">{current.summary}</p>
              </div>

              <div className="space-y-6">
                <ul className="space-y-2.5 border-t pt-5 text-sm text-foreground/90">
                  {current.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground" aria-hidden="true" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={current.primaryHref}
                    className="group inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
                  >
                    {current.primaryLabel}
                    <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={current.secondaryHref}
                    className="inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-medium transition-colors hover:border-foreground/35 hover:bg-muted"
                  >
                    {current.secondaryLabel}
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Mesa de trabajo interactiva en contraste obsidiana */}
          <div className="dark relative flex min-h-[26rem] flex-col overflow-hidden rounded-2xl border border-black/15 bg-[#141414] text-[#FAFAFA] shadow-[0_32px_80px_-36px_rgb(0_0_0/0.45)]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 sm:px-7">
              <p className="text-xs font-medium text-white">{current.stageTitle}</p>
              <p className="text-xs text-[#A3A3A3] tabular-nums">{current.stageMeta}</p>
            </div>

            <div className="flex flex-1 flex-col p-5 sm:p-7">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`stage-${current.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="flex flex-1 flex-col"
                >
                  {current.id === "sueldos" && (
                    <SueldosStage featuredCargos={featuredCargos} regionsCount={regionsCount} />
                  )}
                  {current.id === "curriculum" && <CurriculumStage />}
                  {current.id === "empleos" && (
                    <EmpleosStage featuredCargos={featuredCargos} regions={regions} />
                  )}
                  {current.id === "asistente" && <AsistenteStage primaryCargo={featuredCargos[0]} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}

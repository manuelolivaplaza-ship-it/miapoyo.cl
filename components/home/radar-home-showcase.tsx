"use client"

import {
  ArrowRightIcon,
  BellIcon,
  CheckIcon,
  ChevronDownIcon,
  CompassIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import Link from "next/link"
import { type ReactNode, useMemo, useState } from "react"
import { formatCLP, formatCLPShort } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ShowcaseCargo } from "./tools-showcase"

interface RadarHomeShowcaseProps {
  featuredCargos: ShowcaseCargo[]
  cargosCount: number
  regionsCount: number
}

const ROLE_SYNONYMS: Record<string, string[]> = {
  "analista-de-datos": ["Data Analyst", "Analista BI", "Inteligencia de negocios"],
  "tecnico-en-enfermeria": ["TENS", "Técnico paramédico", "Atención clínica"],
  "ejecutivo-comercial": ["Ejecutivo de cuentas", "Asesor comercial", "Ventas B2B"],
  "contador-auditor": ["Analista contable", "Contabilidad general", "Auditoría"],
  enfermero: ["Enfermera clínica", "Gestión del cuidado", "Hospitalización"],
}

const RADAR_STEPS = [
  {
    id: "radar",
    num: "01",
    shortLabel: "Calce automático",
    title: "Detecta tu cargo aunque cambie de nombre",
    caption: "Cruza sinónimos chilenos, modalidad y habilidades de tu perfil sin repetir búsquedas.",
  },
  {
    id: "sueldo",
    num: "02",
    shortLabel: "Sueldo INE integrado",
    title: "Contrasta cada oferta con el sueldo real",
    caption: "Muestra la mediana líquida y el rango P25 a P75 del INE junto al aviso antes de postular.",
  },
  {
    id: "alerta",
    num: "03",
    shortLabel: "Alertas y tablero",
    title: "Guarda tus filtros y ordena postulaciones",
    caption: "Fija tu piso salarial y mueve cada aviso desde guardado hasta entrevista en un solo lugar.",
  },
] as const

type StepId = (typeof RADAR_STEPS)[number]["id"]

export function RadarHomeShowcase({
  featuredCargos,
  cargosCount,
  regionsCount,
}: RadarHomeShowcaseProps) {
  const roles = useMemo(() => featuredCargos.slice(0, 4), [featuredCargos])
  const [roleIdx, setRoleIdx] = useState(0)
  const [step, setStep] = useState<StepId>("radar")

  const activeRole = roles[roleIdx] ?? roles[0]
  const nationalDatum =
    activeRole?.byRegion.find((r) => r.slug === "nacional") ?? activeRole?.byRegion[0]
  const regionalSample = useMemo(
    () => (activeRole?.byRegion ?? []).filter((r) => r.slug !== "nacional").slice(0, 3),
    [activeRole],
  )

  const synonyms = useMemo(() => {
    if (!activeRole) return ["Variantes del cargo", "Sinónimos del rubro"]
    return ROLE_SYNONYMS[activeRole.slug] ?? ["Cargos equivalentes", "Variantes del rubro", "Palabras clave"]
  }, [activeRole])

  if (!activeRole || !nationalDatum) return null

  const activeStepMeta = RADAR_STEPS.find((s) => s.id === step) ?? RADAR_STEPS[0]

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-7 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-center lg:gap-12">
        {/* Columna izquierda: concisa en celular, con pasos interactivos en vez de párrafos largos */}
        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Búsqueda automática y alertas
            </p>
            <h2
              id="herramientas-titulo"
              className="display text-[clamp(2.2rem,6.5vw,3.85rem)] leading-[0.97] tracking-[-0.025em] text-foreground"
            >
              Deja de buscar el mismo aviso <em className="italic">todos los días</em>.
            </h2>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Configuras una sola vez tus cargos objetivos, tu región y tu sueldo mínimo. Tu Radar filtra avisos compatibles y les suma la referencia salarial del INE.
            </p>
          </div>

          {/* Selector de etapa: compacto en móvil (píldoras horizontales), tarjetas en escritorio */}
          <div
            role="tablist"
            aria-label="Cómo funciona el Radar de empleos"
            className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1"
          >
            {RADAR_STEPS.map((item) => {
              const selected = item.id === step
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setStep(item.id)}
                  className={cn(
                    "group relative cursor-pointer rounded-2xl border p-3.5 text-left transition-colors sm:p-4",
                    selected
                      ? "border-foreground bg-[#FAFAFA] text-foreground"
                      : "border-black/[0.08] bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                      <span className="mr-2 font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
                        {item.num}
                      </span>
                      {item.title}
                    </span>
                    {selected && (
                      <motion.span
                        layoutId="radar-step-dot"
                        className="size-2 shrink-0 rounded-full bg-foreground"
                        transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      />
                    )}
                  </div>
                  <p className="mt-1 hidden text-xs leading-relaxed text-muted-foreground lg:block">
                    {item.caption}
                  </p>
                </button>
              )
            })}
          </div>

          {/* Frase corta contextual solo en móvil/tablet para no saturar */}
          <p className="text-xs leading-relaxed text-muted-foreground lg:hidden">
            {activeStepMeta.caption}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href="/registro?seguir=%2Fapp%2Fempleos"
              className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-foreground/85"
            >
              Activar mi Radar gratis
              <ArrowRightIcon
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/alertas"
              className="inline-flex min-h-11 items-center rounded-full border border-black/[0.12] bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground/40"
            >
              Cómo funcionan las alertas
            </Link>
          </div>
        </div>

        {/* Columna derecha: Instrumento animado en vivo */}
        <div className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.55)]">
          {/* Barra superior de selección de cargo de prueba */}
          <div className="border-b border-white/12 px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-wide text-neutral-300 uppercase">
                <CompassIcon className="size-3.5 text-white" aria-hidden="true" />
                Simulador en vivo · Prueba cambiar de cargo
              </span>
              <span className="hidden text-[0.6875rem] text-neutral-400 tabular-nums sm:inline">
                {cargosCount} cargos · {regionsCount} regiones
              </span>
            </div>

            <div
              className="mt-2.5 flex flex-wrap gap-1.5"
              role="group"
              aria-label="Seleccionar cargo de ejemplo en el radar"
            >
              {roles.map((r, idx) => {
                const active = idx === roleIdx
                return (
                  <button
                    key={r.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRoleIdx(idx)}
                    className={cn(
                      "min-h-9 cursor-pointer rounded-full px-3 text-xs font-medium transition-colors",
                      active
                        ? "bg-white font-semibold text-[#121210]"
                        : "border border-white/14 bg-white/[0.05] text-neutral-200 hover:border-white/30 hover:bg-white/10",
                    )}
                  >
                    {r.name}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Escenario animado según el paso seleccionado */}
          <div className="p-4 sm:p-6">
            <AnimatePresence mode="wait" initial={false}>
              {step === "radar" && (
                <motion.div
                  key={`radar-${activeRole.slug}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="space-y-4"
                >
                  {/* Expansión automática de sinónimos */}
                  <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-neutral-300">Cargo objetivo configurado</span>
                      <span className="rounded-md bg-white/12 px-2 py-0.5 text-[0.6875rem] font-semibold text-white">
                        Búsqueda expandida activa
                      </span>
                    </div>
                    <p className="mt-1 text-lg font-semibold text-white">{activeRole.name}</p>

                    <p className="mt-3 text-[0.6875rem] text-neutral-300">
                      También detecta avisos publicados como:
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {synonyms.map((syn, i) => (
                        <motion.span
                          key={syn}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.05, duration: 0.18 }}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 py-1 text-xs text-neutral-100"
                        >
                          <CheckIcon className="size-3 text-neutral-300" aria-hidden="true" />
                          {syn}
                        </motion.span>
                      ))}
                    </div>
                  </div>

                  {/*Desglose visual de puntaje de compatibilidad */}
                  <div className="rounded-2xl border border-white/12 bg-[#1A1A17] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-white">Cómo calcula tu compatibilidad</p>
                        <p className="text-[0.6875rem] text-neutral-300">
                          Ordena primero las ofertas que realmente calzan contigo
                        </p>
                      </div>
                      <SlidersHorizontalIcon className="size-4 text-neutral-300" aria-hidden="true" />
                    </div>

                    <div className="mt-3.5 space-y-2.5 text-xs">
                      {[
                        { label: "Coincidencia de cargo y sinónimos", weight: "40 pts", pct: 92 },
                        { label: "Habilidades de tu perfil y CV", weight: "25 pts", pct: 84 },
                        { label: "Modalidad y región preferida", weight: "20 pts", pct: 100 },
                        { label: "Alineación con tu piso salarial", weight: "15 pts", pct: 88 },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between text-[0.6875rem] text-neutral-200 tabular-nums">
                            <span>{bar.label}</span>
                            <span className="text-neutral-300">{bar.weight}</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                            <motion.div
                              className="h-full rounded-full bg-white"
                              initial={{ width: 0 }}
                              animate={{ width: `${bar.pct}%` }}
                              transition={{ duration: 0.38, ease: "easeOut" }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {step === "sueldo" && (
                <motion.div
                  key={`sueldo-${activeRole.slug}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 sm:p-5">
                    <p className="text-xs text-neutral-300">
                      Referencia oficial adjunta a cada oferta de {activeRole.name.toLowerCase()}
                    </p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
                      <span className="text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
                        {formatCLP(nationalDatum.p50)}
                      </span>
                      <span className="text-xs text-neutral-300">mediana líquida nacional (INE)</span>
                    </div>

                    {nationalDatum.p25 !== null && nationalDatum.p75 !== null && (
                      <div className="mt-4">
                        <div className="relative h-2.5 rounded-full bg-white/12" aria-hidden="true">
                          <motion.span
                            className="absolute inset-y-0 rounded-full bg-white/35"
                            initial={{ left: "20%", width: "10%" }}
                            animate={{ left: "22%", width: "52%" }}
                            transition={{ duration: 0.35 }}
                          />
                          <span className="absolute -top-1 left-[46%] h-4.5 w-1 rounded-full bg-white" />
                        </div>
                        <div className="mt-2 flex justify-between text-[0.6875rem] text-neutral-300 tabular-nums">
                          <span>P25: {formatCLPShort(nationalDatum.p25)}</span>
                          <span className="font-medium text-white">Mitad central</span>
                          <span>P75: {formatCLPShort(nationalDatum.p75)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {regionalSample.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-3">
                      {regionalSample.map((reg) => (
                        <div
                          key={reg.slug}
                          className="rounded-xl border border-white/10 bg-[#1A1A17] p-3 text-xs"
                        >
                          <p className="flex items-center gap-1 truncate text-neutral-300">
                            <MapPinIcon className="size-3 shrink-0" aria-hidden="true" />
                            <span>{reg.name}</span>
                          </p>
                          <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                            {formatCLPShort(reg.p50)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {step === "alerta" && (
                <motion.div
                  key={`alerta-${activeRole.slug}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <BellIcon className="size-3.5" aria-hidden="true" />
                        Regla de alerta configurada
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#121210]">
                        Activa en tu cuenta
                      </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-white/[0.05] p-2.5">
                        <dt className="text-neutral-300">Cargo objetivo</dt>
                        <dd className="mt-0.5 font-semibold text-white">{activeRole.name}</dd>
                      </div>
                      <div className="rounded-xl bg-white/[0.05] p-2.5">
                        <dt className="text-neutral-300">Piso líquido referencial</dt>
                        <dd className="mt-0.5 font-semibold text-white tabular-nums">
                          {formatCLPShort(nationalDatum.p25 ?? nationalDatum.p50)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Mini tablero Kanban demostrativo */}
                  <div className="rounded-2xl border border-white/12 bg-[#1A1A17] p-4">
                    <p className="text-xs font-semibold text-white">
                      Tablero personal de seguimiento incluido
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[0.6875rem]">
                      {[
                        { stage: "Guardadas", detail: "Con sueldo INE" },
                        { stage: "Postuladas", detail: "Con texto listo" },
                        { stage: "Entrevista", detail: "Simulador activo" },
                      ].map((col, idx) => (
                        <div
                          key={col.stage}
                          className={cn(
                            "rounded-xl border p-2.5",
                            idx === 1
                              ? "border-white/35 bg-white/12 text-white"
                              : "border-white/10 bg-white/[0.03] text-neutral-300",
                          )}
                        >
                          <p className="font-semibold text-white">{col.stage}</p>
                          <p className="mt-0.5 text-[0.65rem] text-neutral-300">{col.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Pie de conexión directa */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 bg-white/[0.03] px-4 py-3 text-xs sm:px-6">
            <Link
              href={`/sueldos/${activeRole.slug}`}
              className="font-medium text-neutral-200 underline decoration-white/35 underline-offset-4 hover:text-white hover:decoration-white"
            >
              Ver ficha salarial de {activeRole.name.toLowerCase()}
            </Link>
            <Link
              href={`/empleos?q=${encodeURIComponent(activeRole.name)}`}
              className="inline-flex items-center gap-1 font-semibold text-white hover:underline underline-offset-4"
            >
              Buscar avisos ahora
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}

/** Grupo de enlaces del directorio: plegable en celular, columna fija en tablet y escritorio, 100% presente en HTML SSR. */
export function HomeDirectoryGroup({
  title,
  defaultMobileOpen = false,
  children,
}: {
  title: string
  defaultMobileOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultMobileOpen)

  return (
    <div className="py-1 md:py-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-12 w-full cursor-pointer items-center justify-between text-left text-sm font-semibold text-foreground md:hidden"
      >
        <span>{title}</span>
        <ChevronDownIcon
          className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      <h3 className="hidden text-sm font-semibold text-foreground md:block">{title}</h3>
      <nav aria-label={title} className={cn("pb-3 md:mt-3 md:block md:pb-0", !open && "hidden md:block")}>
        {children}
      </nav>
    </div>
  )
}

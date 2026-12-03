"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseBusinessIcon,
  CheckCircle2Icon,
  FileCheck2Icon,
  MessageSquareTextIcon,
  MessagesSquareIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import Link from "next/link"
import { useState } from "react"
import type { SourceNote as SourceNoteData } from "@/lib/data/official"
import { formatCLP, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

export interface AssistantShowcaseCargo {
  id: string
  label: string
  slug: string
  officialName: string
  groupCode: string
  groupName: string
  p25: number | null
  p50: number | null
  p75: number | null
  media: number | null
  sourceNote: (SourceNoteData & { downloadedAtLabel: string }) | null
}

type StudioMode = "sueldo" | "entrevista" | "postulacion"

const MODES: { id: StudioMode; label: string; shortLabel: string; icon: typeof MessageSquareTextIcon }[] = [
  {
    id: "sueldo",
    label: "1. Consulta salarial INE",
    shortLabel: "Sueldo INE",
    icon: MessageSquareTextIcon,
  },
  {
    id: "entrevista",
    label: "2. Simulador de entrevista",
    shortLabel: "Entrevista",
    icon: MessagesSquareIcon,
  },
  {
    id: "postulacion",
    label: "3. Preparar postulación",
    shortLabel: "Postulación",
    icon: BriefcaseBusinessIcon,
  },
]

interface CargoScenario {
  salaryQuestion: string
  interviewQ1: string
  interviewCandidateAnswer: string
  interviewStrength: string
  interviewImprove: string
  interviewExample: string
  interviewQ2: string
  jobTitleExample: string
  jobCompanyContext: string
  applicationHighlights: string[]
  applicationPitch: string
}

const SCENARIOS: Record<string, CargoScenario> = {
  "analista-de-datos": {
    salaryQuestion: "¿Cuánto gana un analista de datos en Chile y qué rango conviene pedir?",
    interviewQ1:
      "Cuéntame de una ocasión en que detectaste datos inconsistentes antes de entregar un informe gerencial. ¿Qué pasos seguiste?",
    interviewCandidateAnswer:
      "En el cierre mensual crucé las planillas de ventas con el ERP, encontré registros duplicados y armé una vista limpia en SQL para entregar el reporte a tiempo.",
    interviewStrength: "Explicas el problema real y la acción técnica concreta (cruce de fuentes y SQL).",
    interviewImprove: "Falta cuantificar el impacto en horas ahorradas o monto corregido antes del cierre.",
    interviewExample: "«Detecté 140 filas duplicadas que inflaban el margen en 4% y dejé automatizada la validación».",
    interviewQ2: "¿Cómo explicas un indicador técnico complejo a una jefatura que no trabaja con datos?",
    jobTitleExample: "Analista de Datos Comerciales (Híbrido, Santiago)",
    jobCompanyContext: "Pide SQL intermedio, Power BI y seguimiento semanal de KPI comerciales.",
    applicationHighlights: [
      "Destacar tableros operativos y limpieza de bases reales",
      "Aterrizar expectativa salarial con la mediana líquida del grupo profesional",
      "Respaldar métricas de negocio en el primer párrafo",
    ],
    applicationPitch:
      "He trabajado ordenando reportes semanales con SQL y Power BI para equipos comerciales, reduciendo errores de cierre y entregando indicadores claros para toma de decisiones.",
  },
  enfermero: {
    salaryQuestion: "¿Cuál es la referencia salarial líquida de enfermería en Chile según el INE?",
    interviewQ1:
      "Describe un turno de alta demanda en que tuviste que priorizar la atención de varios pacientes al mismo tiempo. ¿Cómo organizaste al equipo?",
    interviewCandidateAnswer:
      "Durante una sobrecarga en urgencia categoricé según riesgo clínico, coordiné con TENS los signos vitales y dejé registro oportuno en ficha electrónica.",
    interviewStrength: "Muestras criterio de priorización clínica y coordinación directa con el equipo TENS.",
    interviewImprove: "Menciona el protocolo de seguridad o el resultado clínico observado tras la coordinación.",
    interviewExample: "«Apliqué categorización ESI y logramos estabilizar los ingresos críticos dentro de los primeros 15 minutos».",
    interviewQ2: "¿Cómo manejas la entrega de turno cuando queda un procedimiento pendiente o una familia con dudas?",
    jobTitleExample: "Enfermero/a Clínico Turno Diurno (Clínica / Centro Médico)",
    jobCompanyContext: "Solicita registro en Superintendencia de Salud, manejo de ficha clínica y trabajo interdisciplinario.",
    applicationHighlights: [
      "Confirmar inscripción vigente en Registro Nacional de Prestadores",
      "Señalar unidades clínicas y manejo de protocolos de calidad",
      "Referenciar banda salarial líquida del grupo profesional antes de negociar turnos",
    ],
    applicationPitch:
      "Cuento con experiencia en atención clínica continua, coordinación de equipos de enfermería y registro en ficha electrónica bajo protocolos de seguridad del paciente.",
  },
  "ejecutivo-comercial": {
    salaryQuestion: "¿Qué referencia salarial tiene un ejecutivo comercial en Chile?",
    interviewQ1:
      "Cuéntame sobre una cuenta difícil que lograste cerrar o recuperar. ¿Qué objeción apareció primero y cómo la resolviste?",
    interviewCandidateAnswer:
      "Un cliente dudaba por el precio anual. Revisé su uso actual, propuse un plan trimestral acotado y cerramos el contrato en la segunda reunión.",
    interviewStrength: "Demuestras escucha comercial y capacidad de ajustar la propuesta sin regalar margen.",
    interviewImprove: "Agrega cifras de cumplimiento de meta o tasa de renovación posterior.",
    interviewExample: "«Cerré el piloto por $4,2 millones y renovó por el contrato anual completo a los 90 días».",
    interviewQ2: "¿Cómo ordenas tu embudo semanal para no depender solo de cierres de fin de mes?",
    jobTitleExample: "Ejecutivo/a Comercial B2B (Santiago / Remoto)",
    jobCompanyContext: "Busca prospección activa, seguimiento en CRM y cumplimiento de metas mensuales.",
    applicationHighlights: [
      "Mostrar ticket promedio, ciclo de venta y porcentaje de meta cumplido",
      "Separar sueldo base de estructura variable al revisar la oferta",
      "Enfocar el mensaje en apertura y retención de cuentas",
    ],
    applicationPitch:
      "Tengo trayectoria gestionando ciclos comerciales B2B de punta a punta en CRM, combinando prospección consultiva y seguimiento postventa para sostener metas mensuales.",
  },
  "analista-contable": {
    salaryQuestion: "¿Cuánto gana un contador auditor o analista contable en Chile?",
    interviewQ1:
      "Relata una oportunidad en que detectaste una diferencia en conciliaciones o impuestos antes de enviar una declaración. ¿Cómo la resolviste?",
    interviewCandidateAnswer:
      "Al revisar el F29 encontré facturas mal imputadas de centro de costo. Reclasifiqué los comprobantes y cuadré el libro de compras antes del plazo.",
    interviewStrength: "Respondes con un proceso real de control tributario y cierre oportuno.",
    interviewImprove: "Detalla el ERP usado y si documentaste el control para evitar que se repita.",
    interviewExample: "«Corregí la imputación en Softland antes del día 12 y dejé una lista de chequeo para el equipo».",
    interviewQ2: "¿Qué controles aplicas antes de aprobar un balance mensual para gerencia?",
    jobTitleExample: "Contador Auditor / Analista Contable Senior",
    jobCompanyContext: "Exige normativa IFRS, declaraciones mensuales y cierre contable autónomo.",
    applicationHighlights: [
      "Especificar ERP contables dominados y procesos tributarios (F29, Renta)",
      "Contrastar la renta ofrecida contra el tramo central oficial del INE",
      "Presentar experiencia en auditoría interna o cierres mensuales",
    ],
    applicationPitch:
      "Me desempeño en cierres contables mensuales, conciliaciones bancarias y cumplimiento tributario bajo normativa vigente, con foco en orden documental y plazos sin observaciones.",
  },
}

export function AsistenteShowcaseStudio({ cargos }: { cargos: AssistantShowcaseCargo[] }) {
  const [mode, setMode] = useState<StudioMode>("sueldo")
  const [selectedId, setSelectedId] = useState<string>(cargos[0]?.id ?? "analista-de-datos")

  const activeCargo = cargos.find((c) => c.id === selectedId) ?? cargos[0]
  const scenario = activeCargo ? (SCENARIOS[activeCargo.id] ?? SCENARIOS["analista-de-datos"]) : SCENARIOS["analista-de-datos"]

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="asistente-titulo"
        className="relative overflow-x-clip border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-12 pb-12 sm:pt-18 sm:pb-16 lg:pt-22 lg:pb-20"
      >
        <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12">
            {/* COLUMNA IZQUIERDA: HERO EDITORIAL */}
            <div className="lg:pt-2">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <span className="size-1.5 rounded-full bg-[#121210]" aria-hidden="true" />
                <span>Cifras oficiales INE · Entrevistas paso a paso</span>
              </div>

              <h1
                id="asistente-titulo"
                className="display mt-5 text-[clamp(2.75rem,6.8vw,4.85rem)] leading-[0.95] tracking-[-0.025em] text-foreground"
              >
                Tu asistente laboral y{" "}
                <em className="italic">simulador de entrevistas</em>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Consulta sueldos en Chile con cita oficial, ensaya entrevistas con retroalimentación concreta y prepara
                tu postulación a un aviso real sin repetir tu historial en cada mensaje.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/registro?seguir=%2Fapp%2Fasistente"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white transition-colors hover:bg-[#121210]/85"
                >
                  <span>Abrir el asistente gratis</span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/ingresar?seguir=%2Fapp%2Fasistente"
                  className="inline-flex min-h-12 items-center rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
                >
                  Ya tengo cuenta
                </Link>
              </div>

              <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-black/[0.08] pt-6">
                <div>
                  <dt className="text-xs text-muted-foreground">Respaldo</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">Datos INE</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Privacidad</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">Enmascara RUT</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Acceso</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">100% gratis</dd>
                </div>
              </dl>
            </div>

            {/* COLUMNA DERECHA: CONSOLA INTERACTIVA OSCURA (#121210) */}
            <div className="overflow-hidden rounded-[1.6rem] border border-neutral-800 bg-[#121210] text-white shadow-[0_28px_65px_-28px_rgb(0_0_0/0.6)]">
              {/* Cabecera con selector de los 3 modos */}
              <div className="border-b border-white/12 px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[0.6875rem] font-medium tracking-wide text-neutral-400 uppercase">
                    Consola interactiva de prueba
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-2.5 py-0.5 text-[0.6875rem] font-medium text-neutral-200">
                    <ShieldCheckIcon className="size-3" aria-hidden="true" />
                    Datos verificados
                  </span>
                </div>

                {/* Pestañas de modo */}
                <div role="tablist" aria-label="Modos del asistente" className="mt-3 grid gap-1.5 sm:grid-cols-3">
                  {MODES.map((m) => {
                    const Icon = m.icon
                    const active = mode === m.id
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setMode(m.id)}
                        className={cn(
                          "flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                          active
                            ? "border-white bg-white text-neutral-950"
                            : "border-white/12 bg-white/[0.04] text-neutral-300 hover:border-white/25 hover:bg-white/[0.08] hover:text-white",
                        )}
                      >
                        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate sm:hidden">{m.shortLabel}</span>
                        <span className="hidden truncate sm:inline">{m.label}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Selector de los 4 cargos reales */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[0.6875rem] text-neutral-400">Cargo:</span>
                  {cargos.map((c) => {
                    const active = c.id === activeCargo?.id
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedId(c.id)}
                        className={cn(
                          "inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                          active
                            ? "border-white/40 bg-white/16 text-white"
                            : "border-white/10 bg-transparent text-neutral-400 hover:border-white/25 hover:text-neutral-200",
                        )}
                      >
                        {c.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Cuerpo dinámico con AnimatePresence */}
              <div className="p-4 sm:p-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${mode}-${activeCargo?.id ?? "default"}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-4 text-sm"
                  >
                    {mode === "sueldo" && activeCargo && (
                      <>
                        <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-white px-4 py-2.5 text-xs font-medium text-neutral-950 sm:text-sm">
                          {scenario.salaryQuestion}
                        </div>

                        <div className="space-y-3 rounded-2xl rounded-bl-sm border border-white/12 bg-white/[0.04] p-4">
                          {activeCargo.p50 !== null ? (
                            <>
                              <p className="leading-relaxed text-neutral-200">
                                Para <strong className="text-white">{activeCargo.label}</strong> (grupo{" "}
                                <span className="text-neutral-100">{activeCargo.groupName}</span>), la mediana de
                                ingreso líquido mensual en Chile es{" "}
                                <span className="font-semibold text-white tabular-nums">
                                  {formatCLP(activeCargo.p50)}
                                </span>
                                {activeCargo.p25 !== null && activeCargo.p75 !== null
                                  ? `, con un tramo central entre ${formatCLP(activeCargo.p25)} (P25) y ${formatCLP(activeCargo.p75)} (P75).`
                                  : "."}
                              </p>

                              <dl className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-neutral-950/70 p-3">
                                <div>
                                  <dt className="text-[0.6875rem] text-neutral-400">Tramo bajo (P25)</dt>
                                  <dd className="mt-0.5 text-xs font-semibold text-neutral-200 tabular-nums sm:text-sm">
                                    {activeCargo.p25 !== null ? formatCLP(activeCargo.p25) : "Sin muestra"}
                                  </dd>
                                </div>
                                <div className="border-x border-white/10 px-2">
                                  <dt className="text-[0.6875rem] text-neutral-400">Mediana (P50)</dt>
                                  <dd className="mt-0.5 text-xs font-semibold text-white tabular-nums sm:text-sm">
                                    {formatCLP(activeCargo.p50)}
                                  </dd>
                                </div>
                                <div className="pl-2">
                                  <dt className="text-[0.6875rem] text-neutral-400">Tramo alto (P75)</dt>
                                  <dd className="mt-0.5 text-xs font-semibold text-neutral-200 tabular-nums sm:text-sm">
                                    {activeCargo.p75 !== null ? formatCLP(activeCargo.p75) : "Sin muestra"}
                                  </dd>
                                </div>
                              </dl>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <Link
                                  href={`/sueldos/${activeCargo.slug}`}
                                  className="inline-flex items-center gap-1 font-medium text-white underline underline-offset-4 hover:text-neutral-200"
                                >
                                  <span>Ver sueldos por región de {activeCargo.officialName}</span>
                                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                                </Link>
                              </div>

                              {activeCargo.sourceNote && (
                                <p className="border-t border-white/10 pt-2.5 text-[0.6875rem] leading-relaxed text-neutral-400">
                                  Fuente:{" "}
                                  <a
                                    href={activeCargo.sourceNote.sourceUrl}
                                    target="_blank"
                                    rel="noopener"
                                    className="text-neutral-300 underline underline-offset-2 hover:text-white"
                                  >
                                    {activeCargo.sourceNote.sourceName}
                                  </a>
                                  . {activeCargo.sourceNote.series}. Periodo: {activeCargo.sourceNote.period}.
                                  {activeCargo.sourceNote.n !== undefined
                                    ? ` n = ${formatNumber(activeCargo.sourceNote.n)}.`
                                    : ""}{" "}
                                  {activeCargo.sourceNote.method}. Descargado el{" "}
                                  {activeCargo.sourceNote.downloadedAtLabel}.{" "}
                                  <Link
                                    href={`/metodologia#${activeCargo.sourceNote.methodAnchor}`}
                                    className="text-neutral-300 underline underline-offset-2 hover:text-white"
                                  >
                                    Cómo lo calculamos
                                  </Link>
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-neutral-300">
                              Sin dato suficiente para publicar la mediana según el estándar del INE.
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {mode === "entrevista" && activeCargo && (
                      <div className="space-y-3">
                        <div className="rounded-2xl rounded-bl-sm border border-white/12 bg-white/[0.04] p-3.5">
                          <p className="text-[0.6875rem] font-semibold tracking-wide text-neutral-400 uppercase">
                            Pregunta 1 · {activeCargo.label}
                          </p>
                          <p className="mt-1 leading-relaxed text-neutral-100">{scenario.interviewQ1}</p>
                        </div>

                        <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-white px-4 py-2.5 text-xs leading-relaxed font-medium text-neutral-950">
                          {scenario.interviewCandidateAnswer}
                        </div>

                        <div className="space-y-2.5 rounded-2xl rounded-bl-sm border border-white/12 bg-white/[0.04] p-4">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                            <CheckCircle2Icon className="size-3.5 text-emerald-400" aria-hidden="true" />
                            Retroalimentación y siguiente paso
                          </p>
                          <ul className="space-y-1.5 text-xs leading-relaxed text-neutral-300">
                            <li>
                              <strong className="text-white">Lo logrado:</strong> {scenario.interviewStrength}
                            </li>
                            <li>
                              <strong className="text-white">Para afinar:</strong> {scenario.interviewImprove}
                            </li>
                            <li>
                              <strong className="text-white">Ejemplo breve:</strong> {scenario.interviewExample}
                            </li>
                          </ul>
                          <p className="border-t border-white/10 pt-2.5 text-xs font-medium text-neutral-100">
                            Pregunta 2: {scenario.interviewQ2}
                          </p>
                        </div>
                      </div>
                    )}

                    {mode === "postulacion" && activeCargo && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5">
                          <div>
                            <p className="text-[0.6875rem] text-neutral-400">Aviso simulado desde tu Radar</p>
                            <p className="text-xs font-semibold text-white sm:text-sm">{scenario.jobTitleExample}</p>
                          </div>
                          {activeCargo.p50 !== null && (
                            <span className="rounded-full bg-white/12 px-2.5 py-1 text-[0.6875rem] font-medium text-neutral-200 tabular-nums">
                              Ref. INE: {formatCLP(activeCargo.p50)} líq.
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-neutral-300">{scenario.jobCompanyContext}</p>

                        <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                            <FileCheck2Icon className="size-3.5 text-neutral-300" aria-hidden="true" />
                            Puntos clave para tu postulación
                          </p>
                          <ul className="mt-2 space-y-1.5 text-xs text-neutral-300">
                            {scenario.applicationHighlights.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-white/70" aria-hidden="true" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-neutral-950/75 p-3.5 text-xs leading-relaxed text-neutral-200">
                          <span className="mb-1 block text-[0.6875rem] font-medium text-neutral-400 uppercase">
                            Borrador de presentación basado en tu perfil
                          </span>
                          «{scenario.applicationPitch}»
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Pie de acción de la consola */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 bg-white/[0.03] px-4 py-3.5 text-xs sm:px-6">
                <span className="text-neutral-400">
                  {activeCargo ? `${activeCargo.officialName} · Grupo CIUO ${activeCargo.groupCode}` : "MiApoyo IA"}
                </span>
                <Link
                  href="/registro?seguir=%2Fapp%2Fasistente"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-neutral-950 transition-colors hover:bg-neutral-200"
                >
                  <span>Probar con mi perfil</span>
                  <ArrowRightIcon className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}

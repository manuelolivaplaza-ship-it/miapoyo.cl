"use client"

import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseBusinessIcon,
  CheckIcon,
  EyeOffIcon,
  EyeIcon,
  FileTextIcon,
  PlusIcon,
  ShieldCheckIcon,
  UserCheckIcon,
} from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatCLP } from "@/lib/format"
import { cn } from "@/lib/utils"

export interface CvLabCargoSalary {
  slug: string
  name: string
  groupName: string
  byRegion: {
    slug: string
    name: string
    p25: number | null
    p50: number
    p75: number | null
  }[]
}

interface BulletDiagnosticSample {
  roleLabel: string
  beforeRole: string
  beforeDates: string
  beforeBullet: string
  afterRole: string
  afterDates: string
  afterBullet: string
  fixes: string[]
}

const DIAGNOSTIC_SAMPLES: Record<string, BulletDiagnosticSample> = {
  "analista-de-datos": {
    roleLabel: "Analista de datos",
    beforeRole: "Encargado reportes",
    beforeDates: "marzo 22 - hoy",
    beforeBullet: "Encargado de sacar planillas semanales de ventas y revisar errores en la base.",
    afterRole: "Analista de datos comerciales",
    afterDates: "Mar 2022 - Actualidad",
    afterBullet:
      "Consolidé los reportes semanales de ventas en Excel y SQL, validando diferencias de facturación antes de cada comité comercial.",
    fixes: ["Título alineado con el cargo buscado", "Fechas en formato estándar legible", "Herramientas explícitas sin inventar métricas"],
  },
  "desarrollador-de-software": {
    roleLabel: "Desarrollador/a",
    beforeRole: "Programador web",
    beforeDates: "2021 a actual",
    beforeBullet: "Hice pantallas del portal de clientes y arreglé bugs en producción.",
    afterRole: "Desarrollador/a Full Stack",
    afterDates: "Ene 2021 - Actualidad",
    afterBullet:
      "Desarrollé módulos de autoatención del portal de clientes en React y TypeScript, resolviendo incidencias reportadas en producción.",
    fixes: ["Sinónimo estándar del cargo incluido", "Tecnologías concretas integradas al logro", "Verbo de acción verificable"],
  },
  "ejecutivo-de-ventas": {
    roleLabel: "Ventas y comercial",
    beforeRole: "Vendedor",
    beforeDates: "julio 2021 - 2024",
    beforeBullet: "Atención de cartera de clientes empresas, cotizaciones y seguimiento.",
    afterRole: "Ejecutivo/a comercial B2B",
    afterDates: "Jul 2021 - Dic 2024",
    afterBullet:
      "Administré cartera activa de clientes empresas en CRM, gestionando cotizaciones, renovación de contratos y seguimiento postventa.",
    fixes: ["Especialidad B2B explícita", "Rango de inicio y término consistente", "Proceso completo descrito con claridad"],
  },
  "analista-contable": {
    roleLabel: "Contabilidad",
    beforeRole: "Asistente contable",
    beforeDates: "2020 - presente",
    beforeBullet: "Declaración de impuestos mensuales, conciliaciones y balances.",
    afterRole: "Analista contable y tributario",
    afterDates: "Mar 2020 - Actualidad",
    afterBullet:
      "Preparé declaraciones mensuales F29, conciliaciones bancarias y análisis de cuentas en ERP para el cierre de estados financieros.",
    fixes: ["Terminología tributaria chilena (F29)", "Formato temporal uniforme", "Alcance técnico claro sin exageraciones"],
  },
}

const OFFER_SIMULATOR_SKILLS = [
  { name: "Excel avanzado", required: true },
  { name: "SQL", required: true },
  { name: "Power BI", required: true },
  { name: "Control de gestión", required: false },
  { name: "Python", required: false },
  { name: "Inglés intermedio", required: false },
] as const

const EXPORT_FORMATS = [
  {
    id: "pdf",
    badge: ".PDF",
    title: "PDF listo para reclutadores",
    when: "Ideal para enviar por correo, LinkedIn o portales que piden diseño intacto.",
    highlights: ["Tipografía y márgenes exactos en hoja A4 o Carta", "Texto 100% seleccionable (no es imagen)", "Enlaces clicables a tu correo o portafolio"],
  },
  {
    id: "docx",
    badge: ".DOCX",
    title: "Word editable estructurado",
    when: "Ideal cuando el portal corporativo exige subir archivo .docx para extraer campos.",
    highlights: ["Encabezados nativos de Word por sección", "Viñetas limpias sin tablas anidadas", "Editable en Microsoft Word o Google Docs"],
  },
  {
    id: "json",
    badge: ".JSON",
    title: "Respaldo portable de tus datos",
    when: "Ideal para conservar copia completa de tus versiones y migrarlas cuando quieras.",
    highlights: ["Incluye secciones, orden y configuración visual", "Importable de vuelta en segundos", "Descargable en un clic desde tu cuenta"],
  },
] as const

export function CvInteractiveLab({ cargos }: { cargos: CvLabCargoSalary[] }) {
  const [selectedCargoSlug, setSelectedCargoSlug] = useState<string>(cargos[0]?.slug ?? "analista-de-datos")
  const [selectedRegionSlug, setSelectedRegionSlug] = useState<string>("nacional")
  const [optimizedView, setOptimizedView] = useState<boolean>(true)

  // Estado del simulador de calce CV vs. Oferta
  const [activeCvSkills, setActiveCvSkills] = useState<string[]>(["Excel avanzado", "SQL", "Control de gestión"])

  // Estado de las 3 tarjetas interactivas de arquitectura
  const [simLevel, setSimLevel] = useState<1 | 2 | 3 | 4>(4)
  const [maskedPrivacy, setMaskedPrivacy] = useState<boolean>(true)
  const [exportFormat, setExportFormat] = useState<"pdf" | "docx" | "json">("pdf")

  const currentCargo = useMemo(
    () => cargos.find((c) => c.slug === selectedCargoSlug) ?? cargos[0] ?? null,
    [cargos, selectedCargoSlug],
  )

  const currentRegionSalary = useMemo(() => {
    if (!currentCargo) return null
    return (
      currentCargo.byRegion.find((r) => r.slug === selectedRegionSlug) ??
      currentCargo.byRegion[0] ??
      null
    )
  }, [currentCargo, selectedRegionSlug])

  const sample =
    DIAGNOSTIC_SAMPLES[selectedCargoSlug] ??
    DIAGNOSTIC_SAMPLES["analista-de-datos"]

  // Cálculo real de compatibilidad en el simulador de oferta
  const matchCalculation = useMemo(() => {
    const set = new Set(activeCvSkills)
    const totalWeight = OFFER_SIMULATOR_SKILLS.reduce((acc, s) => acc + (s.required ? 2 : 1), 0)
    const earnedWeight = OFFER_SIMULATOR_SKILLS.reduce(
      (acc, s) => acc + (set.has(s.name) ? (s.required ? 2 : 1) : 0),
      0,
    )
    // 38 pts por cargo directo + hasta 62 pts por herramientas
    const score = Math.min(98, Math.round(38 + (earnedWeight / totalWeight) * 60))
    const matched = OFFER_SIMULATOR_SKILLS.filter((s) => set.has(s.name))
    const missing = OFFER_SIMULATOR_SKILLS.filter((s) => !set.has(s.name))
    return { score, matched, missing }
  }, [activeCvSkills])

  function toggleSimSkill(skill: string) {
    setActiveCvSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    )
  }

  const activeFormat = EXPORT_FORMATS.find((f) => f.id === exportFormat) ?? EXPORT_FORMATS[0]

  return (
    <>
      {/* ESTACIÓN 1: DIAGNÓSTICO INTERACTIVO DE REDACCIÓN + SUELDO OFICIAL INE */}
      <section id="laboratorio" aria-labelledby="lab-titulo" className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20">
        <div id="analizar" className="scroll-mt-24">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Taller interactivo · Pruébalo aquí mismo
              </p>
              <h2 id="lab-titulo" className="display mt-2 text-[clamp(2.35rem,5vw,4rem)] leading-[0.97] tracking-[-0.025em]">
                No es solo una plantilla: revisa redacción y <em className="italic">sueldo real</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Cambia de cargo y región abajo para ver cómo el analizador corrige un borrador real y cruza tu postulación con la Encuesta Suplementaria de Ingresos del INE.
            </p>
          </div>

          {/* Selector de cargo interactivo */}
          <div className="mt-7 flex flex-wrap items-center gap-1.5" role="group" aria-label="Elegir cargo de ejemplo">
            {cargos.map((cargo) => {
              const active = cargo.slug === currentCargo?.slug
              return (
                <button
                  key={cargo.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCargoSlug(cargo.slug)}
                  className={cn(
                    "inline-flex min-h-9.5 items-center rounded-full border px-4 text-xs font-medium transition-all sm:text-sm",
                    active
                      ? "border-foreground bg-foreground text-background shadow-xs"
                      : "border-black/[0.1] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
                  )}
                >
                  {cargo.name}
                </button>
              )
            })}
          </div>

          {/* Mesa dividida: Transformador Antes/Después + Sueldo INE por región */}
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
            {/* Panel izquierdo: Comparador interactivo Antes / Después */}
            <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] bg-[#FAFAFA] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">Diagnóstico de experiencia</span>
                  <span className="rounded-md bg-black/[0.06] px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                    {optimizedView ? "94 / 100" : "58 / 100"}
                  </span>
                  <span className="rounded-full border border-black/[0.08] bg-background px-2 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                    Ejemplo ficticio
                  </span>
                </div>

                <div className="inline-flex rounded-lg border border-black/[0.09] bg-background p-0.5" role="group" aria-label="Comparar versión">
                  <button
                    type="button"
                    aria-pressed={!optimizedView}
                    onClick={() => setOptimizedView(false)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      !optimizedView ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Borrador común
                  </button>
                  <button
                    type="button"
                    aria-pressed={optimizedView}
                    onClick={() => setOptimizedView(true)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      optimizedView ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Mejorado en MiApoyo
                  </button>
                </div>
              </div>

              <div className="space-y-4 p-5 sm:p-6">
                <div
                  className={cn(
                    "rounded-xl border p-4 transition-all",
                    optimizedView
                      ? "border-foreground/25 bg-[#FAFAFA]"
                      : "border-dashed border-black/15 bg-muted/30",
                  )}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {optimizedView ? sample.afterRole : sample.beforeRole}
                    </p>
                    <span className="font-mono text-xs text-muted-foreground">
                      {optimizedView ? sample.afterDates : sample.beforeDates}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-foreground">
                    «{optimizedView ? sample.afterBullet : sample.beforeBullet}»
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    {optimizedView ? "Qué corrigió la revisión sin inventar datos:" : "Problemas detectados en el borrador original:"}
                  </p>
                  <ul className="grid gap-2 sm:grid-cols-3">
                    {sample.fixes.map((fix) => (
                      <li
                        key={fix}
                        className="flex items-start gap-2 rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3 text-xs leading-snug text-foreground"
                      >
                        <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden="true" />
                        <span>{fix}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] bg-[#FAFAFA] px-5 py-3.5">
                <span className="text-xs text-muted-foreground">
                  Acepta PDF, Word (.docx) o texto pegado directo en el editor.
                </span>
                <Button asChild size="sm" className="min-h-9 rounded-full px-4 text-xs">
                  <Link href="/app/cv/editor">
                    Revisar mi propio CV gratis
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Panel derecho: Sueldo oficial INE interactivo por región */}
            <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
              <div className="border-b border-black/[0.07] bg-[#FAFAFA] px-5 py-3.5">
                <p className="text-xs font-semibold text-foreground">
                  Referencia salarial incluida en cada análisis (INE)
                </p>
                <p className="text-[0.6875rem] text-muted-foreground">
                  Cifras oficiales líquidas mensuales para saber cuánto pedir al postular.
                </p>
              </div>

              {currentCargo && currentRegionSalary ? (
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar sueldo por región">
                    {currentCargo.byRegion.map((reg) => {
                      const active = reg.slug === currentRegionSalary.slug
                      return (
                        <button
                          key={reg.slug}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedRegionSlug(reg.slug)}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                            active
                              ? "border-foreground bg-foreground text-background"
                              : "border-black/[0.08] bg-[#FAFAFA] text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {reg.name}
                        </button>
                      )
                    })}
                  </div>

                  <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
                    <p className="text-xs text-muted-foreground">
                      {currentCargo.name} · {currentRegionSalary.name}
                    </p>
                    <p className="mt-1.5 text-3xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
                      {formatCLP(currentRegionSalary.p50)}
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">líquidos / mes</span>
                    </p>

                    {currentRegionSalary.p25 && currentRegionSalary.p75 && (
                      <div className="mt-4 space-y-1.5">
                        <div className="relative h-2 rounded-full bg-black/8" aria-hidden="true">
                          <div className="absolute inset-y-0 right-[20%] left-[20%] rounded-full bg-foreground/25" />
                          <div className="absolute -top-1 left-1/2 h-4 w-0.5 -translate-x-1/2 rounded-full bg-foreground" />
                        </div>
                        <div className="flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                          <span>P25: {formatCLP(currentRegionSalary.p25)}</span>
                          <span>Mediana</span>
                          <span>P75: {formatCLP(currentRegionSalary.p75)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Gran grupo ocupacional «{currentCargo.groupName}» (INE, Encuesta Suplementaria de Ingresos). La IA no inventa ni estima sueldos: siempre se leen desde la base oficial.
                  </p>
                </div>
              ) : null}

              {currentCargo && (
                <div className="flex items-center justify-between border-t border-black/[0.07] bg-[#FAFAFA] px-5 py-3.5 text-xs">
                  <span className="text-muted-foreground">Fuente verificable</span>
                  <Link
                    href={`/sueldos/${currentCargo.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-foreground underline-offset-4 hover:underline"
                  >
                    Ver ficha salarial completa
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ESTACIÓN 2: SIMULADOR EN VIVO DE CALCE CV VS. AVISO DE EMPLEO */}
      <section aria-labelledby="simulador-calce-titulo" className="p-4 py-12 md:p-8 md:py-16 xl:py-20">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)] lg:gap-12">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Conectado con el Radar de empleos
            </p>
            <h2 id="simulador-calce-titulo" className="display text-[clamp(2.25rem,4.6vw,3.6rem)] leading-[0.98] tracking-[-0.025em]">
              Tu CV alimenta tu búsqueda <em className="italic">automáticamente</em>.
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Cuando guardas tu currículum dentro de MiApoyo, extraemos tus herramientas reales y tus años de experiencia para calcular qué tan bien calzas con cada oferta abierta, sin que tengas que rellenar formularios repetidos.
            </p>
            <p className="text-xs font-medium text-foreground">
              Haz clic en las habilidades del simulador para ver cómo cambia tu compatibilidad frente a un aviso real:
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background shadow-[0_20px_50px_-30px_rgb(0_0_0/0.2)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] bg-[#FAFAFA] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl border border-black/[0.08] bg-background">
                  <BriefcaseBusinessIcon className="size-4 text-foreground" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-foreground">Analista de Gestión y Datos</p>
                  <p className="text-[0.6875rem] text-muted-foreground">Aviso de muestra · Modalidad híbrida · Santiago</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Calce con tu CV:</span>
                <span className="rounded-lg bg-foreground px-2.5 py-1 text-sm font-bold text-background tabular-nums transition-all">
                  {matchCalculation.score}%
                </span>
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Activa o quita herramientas de tu CV de prueba:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {OFFER_SIMULATOR_SKILLS.map((item) => {
                    const active = activeCvSkills.includes(item.name)
                    return (
                      <button
                        key={item.name}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSimSkill(item.name)}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-all",
                          active
                            ? "border-foreground bg-foreground text-background"
                            : "border-dashed border-black/20 bg-[#FAFAFA] text-muted-foreground hover:border-foreground hover:text-foreground",
                        )}
                      >
                        {active ? (
                          <CheckIcon className="size-3.5" aria-hidden="true" />
                        ) : (
                          <PlusIcon className="size-3.5" aria-hidden="true" />
                        )}
                        <span>{item.name}</span>
                        {item.required && (
                          <span className={cn("text-[0.625rem]", active ? "text-background/75" : "text-muted-foreground")}>
                            · Clave
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-foreground transition-all duration-300"
                  style={{ width: `${matchCalculation.score}%` }}
                />
              </div>

              <div className="grid gap-3 rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-foreground">
                    Respaldadas en tu CV ({matchCalculation.matched.length})
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {matchCalculation.matched.length > 0
                      ? matchCalculation.matched.map((s) => s.name).join(", ")
                      : "Ninguna seleccionada aún"}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">
                    Faltan por respaldar ({matchCalculation.missing.length})
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {matchCalculation.missing.length > 0
                      ? matchCalculation.missing.map((s) => s.name).join(", ")
                      : "Cubres todas las herramientas pedidas"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ESTACIÓN 3: TRES DEMOSTRACIONES INTERACTIVAS DE ARQUITECTURA (REEMPLAZA LAS 16 CAJAS ESTÁTICAS) */}
      <section aria-labelledby="arquitectura-cv-titulo" className="p-4 py-12 md:p-8 md:py-16 xl:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Diseñado para postular en serio
          </p>
          <h2 id="arquitectura-cv-titulo" className="display mt-2 text-[clamp(2.25rem,4.6vw,3.6rem)] leading-[0.98] tracking-[-0.025em]">
            Conectado a tu perfil, privado y en el <em className="italic">formato exacto</em>.
          </h2>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {/* Tarjeta interactiva 1: De Perfil progresivo a CV */}
          <article className="flex flex-col justify-between rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                  <UserCheckIcon className="size-4 text-foreground" aria-hidden="true" />
                </span>
                <div className="inline-flex rounded-lg border border-black/[0.08] bg-[#FAFAFA] p-0.5" role="group" aria-label="Simular nivel de perfil">
                  {([1, 2, 3, 4] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSimLevel(lvl)}
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[0.6875rem] font-semibold transition-colors tabular-nums",
                        simLevel === lvl ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      N{lvl}
                    </button>
                  ))}
                </div>
              </div>

              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                De tu perfil al CV en un clic
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Entras solo con correo y contraseña. A medida que sumas niveles en tu perfil, tu hoja se arma sola:
              </p>

              <div className="mt-4 space-y-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {simLevel >= 2 ? "Camila Rojas · +56 9 0000 0000" : "camila.rojas@ejemplo.cl"}
                  </span>
                  <span className="text-[0.625rem] text-muted-foreground">Nivel {simLevel}/4</span>
                </div>
                {simLevel >= 3 ? (
                  <p className="text-[0.6875rem] font-medium text-foreground">
                    Analista de datos · SQL, Excel, Python
                  </p>
                ) : (
                  <p className="text-[0.6875rem] text-muted-foreground">Especialidad pendiente de completar</p>
                )}
                {simLevel >= 4 ? (
                  <p className="border-t border-black/[0.06] pt-2 text-[0.6875rem] leading-snug text-muted-foreground">
                    + Historial laboral y estudios volcados al editor y al Asistente IA.
                  </p>
                ) : (
                  <p className="border-t border-black/[0.06] pt-2 text-[0.6875rem] text-muted-foreground">
                    Prueba N3 y N4 arriba para ver qué se autocompleta.
                  </p>
                )}
              </div>
            </div>

            <p className="mt-4 text-[0.6875rem] text-muted-foreground">
              También funciona al revés: si importas tu PDF, rellena tu perfil automáticamente.
            </p>
          </article>

          {/* Tarjeta interactiva 2: Escudo de privacidad en vivo */}
          <article className="flex flex-col justify-between rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                  <ShieldCheckIcon className="size-4 text-foreground" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  onClick={() => setMaskedPrivacy((v) => !v)}
                  className="inline-flex min-h-7.5 items-center gap-1.5 rounded-lg border border-black/[0.09] bg-[#FAFAFA] px-2.5 text-[0.6875rem] font-medium text-foreground hover:bg-muted"
                >
                  {maskedPrivacy ? (
                    <>
                      <EyeIcon className="size-3.5" aria-hidden="true" />
                      Ver texto original
                    </>
                  ) : (
                    <>
                      <EyeOffIcon className="size-3.5" aria-hidden="true" />
                      Ver cómo se protege
                    </>
                  )}
                </button>
              </div>

              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                Enmascarado automático de datos sensibles
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Antes de procesar cualquier revisión con IA, filtramos identificadores personales en memoria:
              </p>

              <div className="mt-4 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5 font-mono text-[0.72rem] leading-relaxed">
                <p className="text-foreground">Camila Rojas Soto (ejemplo ficticio)</p>
                <p className="mt-1 text-muted-foreground">
                  RUT:{" "}
                  <span className={cn("rounded px-1 py-0.5 font-semibold", maskedPrivacy ? "bg-foreground text-background" : "bg-muted text-foreground")}>
                    {maskedPrivacy ? "[RUT PROTEGIDO]" : "19.000.000-K"}
                  </span>
                </p>
                <p className="mt-1 text-muted-foreground">
                  Tel:{" "}
                  <span className={cn("rounded px-1 py-0.5 font-semibold", maskedPrivacy ? "bg-foreground text-background" : "bg-muted text-foreground")}>
                    {maskedPrivacy ? "[TELÉFONO PROTEGIDO]" : "+56 9 0000 0000"}
                  </span>
                </p>
                <p className="mt-1 text-muted-foreground">
                  Email:{" "}
                  <span className={cn("rounded px-1 py-0.5 font-semibold", maskedPrivacy ? "bg-foreground text-background" : "bg-muted text-foreground")}>
                    {maskedPrivacy ? "[CORREO PROTEGIDO]" : "camila.rojas@ejemplo.cl"}
                  </span>
                </p>
              </div>
            </div>

            <p className="mt-4 text-[0.6875rem] text-muted-foreground">
              El archivo original del analizador se procesa en memoria y se descarta al terminar.
            </p>
          </article>

          {/* Tarjeta interactiva 3: Selector de formatos de exportación */}
          <article className="flex flex-col justify-between rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                  <FileTextIcon className="size-4 text-foreground" aria-hidden="true" />
                </span>
                <div className="inline-flex rounded-lg border border-black/[0.08] bg-[#FAFAFA] p-0.5" role="group" aria-label="Formato de descarga">
                  {EXPORT_FORMATS.map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setExportFormat(fmt.id)}
                      className={cn(
                        "rounded-md px-2.5 py-0.5 text-[0.6875rem] font-semibold transition-colors",
                        exportFormat === fmt.id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {fmt.badge}
                    </button>
                  ))}
                </div>
              </div>

              <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                {activeFormat.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {activeFormat.when}
              </p>

              <ul className="mt-4 space-y-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3.5 text-xs">
                {activeFormat.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-foreground">
                    <CheckIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-4 text-[0.6875rem] text-muted-foreground">
              Exportación ilimitada y sin marcas de agua, gratis y sin registro.
            </p>
          </article>
        </div>
      </section>
    </>
  )
}

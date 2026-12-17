"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  RotateCcwIcon,
} from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"

export interface JdCargoOption {
  slug: string
  name: string
  ciuoName: string
  overview: string
  dailyTasks: [string, string, string]
  salaryDrivers: string
}

type Modality = "presencial" | "hibrida" | "remota"
type Seniority = "junior" | "semi-senior" | "senior"

const MODALITY_LABELS: Record<Modality, string> = {
  presencial: "Presencial",
  hibrida: "Híbrida",
  remota: "100% Remota",
}

const SENIORITY_LABELS: Record<Seniority, string> = {
  junior: "Júnior (0 a 2 años de experiencia)",
  "semi-senior": "Semi-Sénior (2 a 5 años de experiencia)",
  senior: "Sénior (5+ años de experiencia)",
}

const SENIORITY_SHORT: Record<Seniority, string> = {
  junior: "Júnior",
  "semi-senior": "Semi-Sénior",
  senior: "Sénior",
}

const SENIORITY_EXTRA_TASK: Record<Seniority, string> = {
  junior:
    "Documentar procedimientos operativos y colaborar con el equipo en tareas de seguimiento continuo bajo supervisión directa.",
  "semi-senior":
    "Coordinar entregas con otras áreas, proponer mejoras en los flujos de trabajo y asegurar el cumplimiento de plazos.",
  senior:
    "Liderar definiciones técnicas u operativas del área, mentorear a integrantes con menor experiencia y reportar indicadores a jefaturas.",
}

const SENIORITY_REQUIREMENTS: Record<Seniority, string[]> = {
  junior: [
    "Formación técnica, profesional o portafolio demostrable acorde al cargo.",
    "Capacidad de aprendizaje rápido, orden y comunicación clara con el equipo.",
  ],
  "semi-senior": [
    "Entre 2 y 5 años de experiencia comprobable en funciones equivalentes en Chile.",
    "Autonomía para resolver contingencias operativas y coordinar prioridades.",
  ],
  senior: [
    "Al menos 5 años de experiencia liderando o ejecutando procesos críticos del cargo.",
    "Criterio para tomar decisiones bajo presión y alinear objetivos con distintas áreas.",
  ],
}

const MODALITY_BENEFITS: Record<Modality, string> = {
  presencial: "Jornada presencial acorde a la Ley 21.561 (42 horas semanales vigentes en 2026).",
  hibrida: "Modalidad híbrida con días presenciales coordinados y trabajo remoto.",
  remota: "Modalidad 100% remota con flexibilidad de ubicación dentro de Chile.",
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n|;/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function JdGeneratorTool({ cargos }: { cargos: JdCargoOption[] }) {
  const trackedRef = useRef(false)
  const defaultSlug = cargos[0]?.slug ?? ""

  const [cargoSlug, setCargoSlug] = useState(defaultSlug)
  const [modality, setModality] = useState<Modality>("hibrida")
  const [seniority, setSeniority] = useState<Seniority>("semi-senior")
  const [customRequirements, setCustomRequirements] = useState("")
  const [customBenefits, setCustomBenefits] = useState("")
  const [copied, setCopied] = useState(false)

  const selectedCargo = useMemo(
    () => cargos.find((c) => c.slug === cargoSlug) ?? cargos[0],
    [cargos, cargoSlug],
  )

  useEffect(() => {
    const params = new URLSearchParams()
    if (cargoSlug && cargoSlug !== defaultSlug) params.set("cargo", cargoSlug)
    if (modality !== "hibrida") params.set("modalidad", modality)
    if (seniority !== "semi-senior") params.set("seniority", seniority)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [cargoSlug, defaultSlug, modality, seniority])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "generador-descripcion-cargo" })
    }
  }

  const generated = useMemo(() => {
    if (!selectedCargo) {
      return {
        title: "",
        summary: "",
        responsibilities: [] as string[],
        requirements: [] as string[],
        skills: [] as string[],
        benefits: [] as string[],
        plainText: "",
      }
    }

    const title = `${selectedCargo.name} (${SENIORITY_SHORT[seniority]} · ${MODALITY_LABELS[modality]})`
    const summary = `${selectedCargo.overview} Modalidad ${MODALITY_LABELS[modality].toLowerCase()}, nivel ${SENIORITY_LABELS[seniority].toLowerCase()}.`

    const responsibilities = [...selectedCargo.dailyTasks, SENIORITY_EXTRA_TASK[seniority]]

    const extraReqs = parseLines(customRequirements)
    const requirements = [
      ...SENIORITY_REQUIREMENTS[seniority],
      `Conocimiento práctico de los factores clave del puesto: ${selectedCargo.salaryDrivers}`,
      ...extraReqs,
    ]

    const skills = [
      `Dominio operativo en ${selectedCargo.ciuoName.toLowerCase()}`,
      "Comunicación efectiva y trabajo colaborativo",
      "Orientación a resultados y cumplimiento de metas",
      seniority === "senior" ? "Liderazgo y toma de decisiones" : "Capacidad analítica y resolución de problemas",
    ]

    const extraBenefits = parseLines(customBenefits)
    const benefits = [
      MODALITY_BENEFITS[modality],
      "Contrato conforme al Código del Trabajo vigente en Chile.",
      ...extraBenefits,
    ]

    const plainText = [
      title,
      "=".repeat(title.length),
      "",
      "RESUMEN DEL CARGO",
      summary,
      "",
      "RESPONSABILIDADES PRINCIPALES",
      ...responsibilities.map((item) => `- ${item}`),
      "",
      "REQUISITOS",
      ...requirements.map((item) => `- ${item}`),
      "",
      "HABILIDADES Y COMPETENCIAS",
      ...skills.map((item) => `- ${item}`),
      "",
      "CONDICIONES Y BENEFICIOS",
      ...benefits.map((item) => `- ${item}`),
    ].join("\n")

    return {
      title,
      summary,
      responsibilities,
      requirements,
      skills,
      benefits,
      plainText,
    }
  }, [selectedCargo, modality, seniority, customRequirements, customBenefits])

  async function handleCopy() {
    if (!generated.plainText) return
    markUsed()
    try {
      await navigator.clipboard.writeText(generated.plainText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback silencioso si clipboard no esta disponible
    }
  }

  function handleDownloadTxt() {
    if (!generated.plainText || !selectedCargo) return
    markUsed()
    const blob = new Blob([generated.plainText], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `descripcion-${selectedCargo.slug}.txt`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function handleReset() {
    setCargoSlug(defaultSlug)
    setModality("hibrida")
    setSeniority("semi-senior")
    setCustomRequirements("")
    setCustomBenefits("")
  }

  const panelPublishHref = selectedCargo
    ? `/empresas/panel?vista=publicar&titulo=${encodeURIComponent(selectedCargo.name)}`
    : "/empresas/panel?vista=publicar"

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      <section
        aria-labelledby="config-jd"
        className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <FileTextIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="config-jd" className="text-lg font-semibold tracking-tight text-foreground">
              Configuración del cargo
            </h2>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] px-3 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
          >
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            <span>Restablecer</span>
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="jd-cargo" className="block text-sm font-medium text-foreground">
              Cargo del catálogo
            </label>
            <select
              id="jd-cargo"
              value={cargoSlug}
              onChange={(e) => {
                markUsed()
                setCargoSlug(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {cargos.map((cargo) => (
                <option key={cargo.slug} value={cargo.slug}>
                  {cargo.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="jd-modalidad" className="block text-sm font-medium text-foreground">
              Modalidad de trabajo
            </label>
            <select
              id="jd-modalidad"
              value={modality}
              onChange={(e) => {
                markUsed()
                setModality(e.target.value as Modality)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="presencial">Presencial</option>
              <option value="hibrida">Híbrida</option>
              <option value="remota">100% Remota</option>
            </select>
          </div>

          <div>
            <label htmlFor="jd-seniority" className="block text-sm font-medium text-foreground">
              Nivel / Seniority
            </label>
            <select
              id="jd-seniority"
              value={seniority}
              onChange={(e) => {
                markUsed()
                setSeniority(e.target.value as Seniority)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="junior">Júnior (0-2 años)</option>
              <option value="semi-senior">Semi-Sénior (2-5 años)</option>
              <option value="senior">Sénior (5+ años)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="jd-reqs" className="block text-sm font-medium text-foreground">
              Requisitos adicionales (uno por línea, opcional)
            </label>
            <textarea
              id="jd-reqs"
              rows={3}
              value={customRequirements}
              onChange={(e) => {
                markUsed()
                setCustomRequirements(e.target.value)
              }}
              placeholder="Ej: Licencia de conducir clase B al día&#10;Inglés intermedio para lectura técnica"
              className="mt-1.5 w-full rounded-xl border border-black/[0.14] bg-background p-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="jd-benefits" className="block text-sm font-medium text-foreground">
              Beneficios de la empresa (uno por línea, opcional)
            </label>
            <textarea
              id="jd-benefits"
              rows={3}
              value={customBenefits}
              onChange={(e) => {
                markUsed()
                setCustomBenefits(e.target.value)
              }}
              placeholder="Ej: Seguro complementario de salud&#10;Bono de colación y movilización"
              className="mt-1.5 w-full rounded-xl border border-black/[0.14] bg-background p-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Descripción generada
        </p>
        <h3 className="mt-1 font-serif text-2xl tracking-tight text-foreground">
          {generated.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{generated.summary}</p>

        <div className="mt-5 space-y-4 border-t border-black/[0.08] pt-4 text-sm">
          <div>
            <h4 className="font-semibold text-foreground">Responsabilidades principales</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
              {generated.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground">Requisitos del puesto</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
              {generated.requirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground">Habilidades clave</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
              {generated.skills.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground">Condiciones y beneficios</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
              {generated.benefits.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/[0.08] pt-4">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-white"
          >
            {copied ? (
              <>
                <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>Texto copiado</span>
              </>
            ) : (
              <>
                <CopyIcon className="size-3.5 text-foreground" aria-hidden="true" />
                <span>Copiar descripción</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-white"
          >
            <DownloadIcon className="size-3.5 text-foreground" aria-hidden="true" />
            <span>Descargar .txt</span>
          </button>

          <Link
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
          >
            <span>Usar en mi aviso</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>

          <Link
            href={panelPublishHref}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-white"
          >
            <span>Abrir en panel</span>
          </Link>
        </div>

        <div className="mt-4 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="generador-descripcion-cargo"
            title="Generador de descripción de cargo"
            summary={generated.title}
          />
        </div>
      </aside>
    </div>
  )
}

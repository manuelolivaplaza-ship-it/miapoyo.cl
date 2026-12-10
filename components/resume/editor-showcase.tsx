"use client"

import {
  CaretDownIcon,
  CheckIcon,
  DotsSixVerticalIcon,
  PlusIcon,
  SidebarSimpleIcon,
} from "@phosphor-icons/react"
import { useEffect, useId, useRef, useState } from "react"
import type { Template } from "@reactive-resume/schema/templates"
import { sampleResumeData } from "@reactive-resume/schema/resume/sample"
import { getSectionIcon } from "@rr-web/libs/resume/section"
import { Progress } from "@/components/ui/progress"
import { blankResume, type Resume, templates as resumeTemplates } from "@/lib/resume/model"
import { scoreResume } from "@/lib/resume/score"
import { cn } from "@/lib/utils"
import { ResumePreview } from "./resume-preview"
import { ScaledPaper } from "./scaled-paper"

const leftRail = ["picture", "basics", "summary", "profiles", "experience", "education", "skills", "languages"] as const
const rightRail = ["template", "layout", "typography", "design", "page", "export"] as const

type ShowcaseTemplateKey = keyof typeof resumeTemplates

interface ShowcasePreset {
  id: string
  shortLabel: string
  instruction: string
  before: string
  after: string
  resume: Resume
}

const PRESETS: ShowcasePreset[] = [
  {
    id: "datos",
    shortLabel: "Analista de datos",
    instruction: "Ordena y aclara mi experiencia actual sin inventar cifras.",
    before: "Reportes mensuales de ventas, Excel y SQL, área comercial.",
    after: "Elaboré los reportes mensuales de ventas en Excel y SQL para la toma de decisiones del área comercial.",
    resume: {
      ...blankResume(),
      basics: {
        name: "Camila Rojas Soto",
        role: "Analista de datos comerciales",
        email: "camila.rojas@ejemplo.cl",
        phone: "+56 9 0000 0000",
        location: "Providencia, Santiago, Chile",
        url: "ejemplo.cl/camila-rojas",
      },
      profile:
        "Analista enfocada en reportería comercial y control de gestión. Transformo bases operativas en indicadores revisados con SQL, Excel y Power BI.",
      experience: [
        {
          title: "Analista comercial",
          organization: "Comercial Andina Ltda.",
          from: "Mar 2023",
          to: "Actualidad",
          description: "Reportes mensuales de ventas, Excel y SQL, área comercial.",
        },
        {
          title: "Asistente de operaciones",
          organization: "Distribuidora Pacífico SpA",
          from: "Ene 2021",
          to: "Feb 2023",
          description: "Seguimiento semanal de despachos, conciliación de inventario y atención a sucursales.",
        },
      ],
      education: [
        {
          title: "Ingeniería Comercial",
          organization: "Universidad de ejemplo, Santiago",
          from: "2016",
          to: "2020",
          description: "",
        },
      ],
      skills: ["SQL", "Excel avanzado", "Power BI", "Python", "Control de gestión"],
      languages: [{ title: "Inglés", organization: "Intermedio (B2)", from: "", to: "", description: "" }],
    },
  },
  {
    id: "admin",
    shortLabel: "Administración",
    instruction: "Haz más concreto mi rol en facturación y proveedores.",
    before: "Facturas, pago a proveedores en SAP y orden de documentos mensuales.",
    after: "Gestioné el registro de facturas y la nómina de pago a proveedores en SAP para el cierre contable mensual.",
    resume: {
      ...blankResume(),
      basics: {
        name: "Matías Fuentes Araya",
        role: "Administrativo contable",
        email: "matias.fuentes@ejemplo.cl",
        phone: "+56 9 0000 0000",
        location: "Viña del Mar, Valparaíso, Chile",
        url: "",
      },
      profile:
        "Técnico en administración con experiencia en facturación electrónica, conciliaciones bancarias y respaldo documental para auditorías internas.",
      experience: [
        {
          title: "Asistente administrativo contable",
          organization: "Servicios Portuarios Pacífico",
          from: "Abr 2022",
          to: "Actualidad",
          description: "Facturas, pago a proveedores en SAP y orden de documentos mensuales.",
        },
        {
          title: "Administrativo de adquisiciones",
          organization: "Constructora del Valle",
          from: "Mar 2020",
          to: "Mar 2022",
          description: "Emisión de órdenes de compra, cotizaciones y recepción de guías de despacho.",
        },
      ],
      education: [
        {
          title: "Técnico en Administración Financiera",
          organization: "Duoc UC",
          from: "2018",
          to: "2020",
          description: "",
        },
      ],
      skills: ["SAP Business One", "Facturación SII", "Excel", "Conciliación bancaria"],
      languages: [],
    },
  },
  {
    id: "logistica",
    shortLabel: "Operaciones",
    instruction: "Redacta mejor mis tareas de bodega y despacho.",
    before: "Control de stock, preparación de pedidos con WMS y turnos de recepción.",
    after: "Coordiné la recepción de mercadería, preparación de pedidos y cuadratura diaria de stock mediante sistema WMS.",
    resume: {
      ...blankResume(),
      basics: {
        name: "Valentina Muñoz Pino",
        role: "Encargada de bodega e inventario",
        email: "valentina.munoz@ejemplo.cl",
        phone: "+56 9 0000 0000",
        location: "Concepción, Biobío, Chile",
        url: "",
      },
      profile:
        "Especialista en operaciones logísticas, control de inventarios cíclicos y coordinación de despachos regionales con trazabilidad en WMS.",
      experience: [
        {
          title: "Supervisora de inventario",
          organization: "Centro Logístico Biobío",
          from: "Jun 2022",
          to: "Actualidad",
          description: "Control de stock, preparación de pedidos con WMS y turnos de recepción.",
        },
        {
          title: "Operadora administrativa de bodega",
          organization: "Transportes Austral",
          from: "Feb 2020",
          to: "May 2022",
          description: "Registro de guías electrónicas, despacho a ruta y control de mermas.",
        },
      ],
      education: [
        {
          title: "Técnico en Gestión Logística",
          organization: "INACAP",
          from: "2017",
          to: "2019",
          description: "",
        },
      ],
      skills: ["WMS", "Control de inventario", "Excel", "Guías de despacho", "Seguridad en bodega"],
      languages: [],
    },
  },
]

const TEMPLATE_TABS: { id: ShowcaseTemplateKey; label: string }[] = [
  { id: "onyx", label: "Clásica una columna" },
  { id: "bronzor", label: "Ejecutiva centrada" },
  { id: "moderna", label: "Moderna" },
  { id: "clasica", label: "Clásica" },
  { id: "compacta", label: "Compacta" },
]

export function EditorShowcase() {
  const id = useId()
  const [presetId, setPresetId] = useState<string>("datos")
  const [template, setTemplate] = useState<ShowcaseTemplateKey>("onyx")
  const [lang, setLang] = useState<"es" | "en">("es")
  const [applied, setApplied] = useState(false)

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]

  const liveResume: Resume = {
    ...preset.resume,
    template,
    language: lang,
    experience: preset.resume.experience.map((exp, idx) =>
      idx === 0 ? { ...exp, description: applied ? preset.after : preset.before } : exp,
    ),
  }

  const { value, improvements } = scoreResume(liveResume)

  return (
    <div className="overflow-hidden rounded-2xl border border-black/[0.1] bg-background text-left shadow-[0_36px_80px_-34px_rgb(0_0_0/0.32)]">
      {/* Barra interactiva superior: cambia perfil, plantilla e idioma sobre el documento real */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] bg-[#FAFAFA] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Ejemplos de cargo">
          <span className="mr-1 hidden text-[0.6875rem] font-medium text-muted-foreground sm:inline">
            Perfil de prueba:
          </span>
          {PRESETS.map((item) => {
            const active = item.id === preset.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setPresetId(item.id)
                  setApplied(false)
                }}
                className={cn(
                  "inline-flex min-h-7.5 items-center rounded-lg px-2.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-foreground text-background shadow-2xs"
                    : "text-muted-foreground hover:bg-black/[0.05] hover:text-foreground",
                )}
              >
                {item.shortLabel}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden items-center gap-0.5 rounded-lg border border-black/[0.08] bg-background p-0.5 md:flex" role="group" aria-label="Plantilla en vivo">
            {TEMPLATE_TABS.map((tpl) => {
              const active = tpl.id === template
              return (
                <button
                  key={tpl.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTemplate(tpl.id)}
                  className={cn(
                    "rounded-md px-2 py-1 text-[0.6875rem] font-medium transition-colors",
                    active ? "bg-[#F1F1EE] font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tpl.label}
                </button>
              )
            })}
          </div>

          <div className="inline-flex items-center rounded-lg border border-black/[0.08] bg-background p-0.5" role="group" aria-label="Idioma de títulos">
            {(["es", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={cn(
                  "rounded-md px-2 py-1 text-[0.6875rem] font-semibold uppercase transition-colors",
                  lang === code ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cuerpo del editor interactivo */}
      <div className="grid h-[22rem] sm:h-[25rem] lg:h-[28.5rem] lg:grid-cols-[2.5rem_13.5rem_minmax(0,1fr)_17.5rem_2.5rem]">
        {/* Riel de secciones izquierdo */}
        <div aria-hidden="true" className="hidden flex-col items-center justify-center gap-2.5 border-r bg-popover lg:flex">
          {leftRail.map((section) => (
            <span
              key={section}
              className={section === "experience" ? "rounded-md bg-secondary p-1.5 text-foreground" : "p-1.5 text-muted-foreground"}
            >
              {getSectionIcon(section, { size: 15 })}
            </span>
          ))}
        </div>

        {/* Columna de estructura */}
        <div aria-hidden="true" className="hidden space-y-3.5 overflow-hidden border-r bg-background p-4 lg:block">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <SidebarSimpleIcon className="size-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold tracking-tight">Experiencia</span>
            </div>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] text-muted-foreground tabular-nums">
              {liveResume.experience.length} ítems
            </span>
          </div>

          <div className="divide-y rounded-lg border border-black/[0.08] text-xs">
            {liveResume.experience.map((entry) => (
              <div key={entry.title + entry.organization} className="flex items-center gap-2 p-2.5">
                <DotsSixVerticalIcon className="size-3.5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="truncate text-[0.75rem] font-medium text-foreground">{entry.organization}</p>
                  <p className="truncate text-[0.6875rem] text-muted-foreground">{entry.title}</p>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-1.5 p-2 text-[0.6875rem] text-muted-foreground">
              <PlusIcon className="size-3" /> Añadir experiencia
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <p className="text-xs font-semibold tracking-tight">Habilidades sincronizadas</p>
            <div className="flex flex-wrap gap-1">
              {liveResume.skills.map((skill) => (
                <span key={skill} className="rounded border border-black/[0.08] bg-[#FAFAFA] px-1.5 py-0.5 text-[0.625rem] font-medium">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Lienzo central con hoja A4 viva */}
        <div className="relative overflow-hidden bg-[#F1F1EE] px-5 pt-5 sm:px-9 sm:pt-7">
          <div className="mb-2 flex justify-center">
            <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-background/95 px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
              Ejemplo ficticio
            </span>
          </div>
          <div className="mx-auto max-w-[24.5rem] shadow-[0_24px_60px_-26px_rgb(0_0_0/0.4)] ring-1 ring-black/8">
            <ScaledPaper crop={0.9}>
              <ResumePreview
                resume={liveResume}
                variant="page"
                highlight={applied ? preset.after : undefined}
              />
            </ScaledPaper>
          </div>
        </div>

        {/* Panel derecho interactivo del Asistente */}
        <section aria-labelledby={`${id}-asistente`} className="hidden flex-col gap-3 overflow-hidden border-l bg-background p-4 lg:flex">
          <div className="flex items-center gap-1.5">
            <CaretDownIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <h2 id={`${id}-asistente`} className="text-sm font-semibold tracking-tight">
              Asistente de redacción
            </h2>
            <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
              Interactivo
            </span>
          </div>

          <p className="ml-auto max-w-[92%] rounded-xl rounded-br-xs bg-[#F3F3F1] px-3 py-2 text-xs leading-relaxed text-foreground">
            {preset.instruction}
          </p>

          <div className="rounded-xl border border-black/[0.09] bg-[#FAFAFA] p-3 text-xs" aria-live="polite">
            {applied ? (
              <div className="fade-rise">
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <CheckIcon aria-hidden="true" className="size-3.5" weight="bold" />
                  Cambio aplicado en la hoja
                </p>
                <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted-foreground">
                  Observa la línea resaltada en el documento central.
                </p>
                <button
                  type="button"
                  onClick={() => setApplied(false)}
                  className="mt-2.5 inline-flex min-h-8 items-center rounded-lg border border-black/[0.1] bg-background px-3 text-xs font-medium transition-colors hover:bg-muted"
                >
                  Deshacer cambio
                </button>
              </div>
            ) : (
              <div>
                <p className="leading-relaxed text-muted-foreground line-through decoration-foreground/35">
                  <span className="sr-only">Texto actual: </span>
                  {preset.before}
                </p>
                <p className="mt-1.5 leading-relaxed font-medium text-foreground">
                  <span className="sr-only">Texto sugerido: </span>
                  {preset.after}
                </p>
                <button
                  type="button"
                  onClick={() => setApplied(true)}
                  className="mt-3 inline-flex min-h-8.5 w-full items-center justify-center rounded-lg bg-foreground px-3 text-xs font-medium text-background transition-colors hover:bg-foreground/85"
                >
                  Probar cambio en la hoja
                </button>
              </div>
            )}
          </div>

          <div className="mt-auto border-t border-black/[0.07] pt-3">
            <div className="flex items-baseline justify-between">
              <p className="text-[0.6875rem] font-medium text-muted-foreground">Revisión de estructura</p>
              <p className="text-xs tabular-nums">
                <strong className="text-base font-semibold text-foreground">{value}</strong>
                <span className="text-muted-foreground"> / 100</span>
              </p>
            </div>
            <Progress value={value} aria-label="Puntaje de revisión del CV de ejemplo" className="mt-1.5 h-1.5 [&>*]:duration-500" />
            <p className="mt-1.5 line-clamp-2 text-[0.6875rem] leading-relaxed text-muted-foreground">
              {improvements[0] ?? "Contacto, secciones y verbos de acción verificados."}
            </p>
          </div>
        </section>

        {/* Riel de diseño derecho */}
        <div aria-hidden="true" className="hidden flex-col items-center justify-center gap-2.5 border-l bg-popover lg:flex">
          {rightRail.map((section) => (
            <span key={section} className="p-1.5 text-muted-foreground">
              {getSectionIcon(section, { size: 15 })}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ReactiveTemplatePreview({ template }: { template: Template }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")

  useEffect(() => {
    let cancelled = false
    let loading: { promise: Promise<import("pdfjs-dist").PDFDocumentProxy>; destroy: () => Promise<void> } | undefined
    async function render() {
      try {
        const [{ createResumePdfBlob }, { getDocument, GlobalWorkerOptions }] = await Promise.all([
          import("@rr-web/libs/resume/pdf-document"),
          import("pdfjs-dist"),
        ])
        // Mismo pdf.js y worker que el editor (vendor/reactive-resume/web/src/components/resume/pdf-canvas.tsx).
        GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs"
        if (cancelled) return
        const data = {
          ...sampleResumeData,
          metadata: { ...sampleResumeData.metadata, template },
        }
        const blob = await createResumePdfBlob(data, template)
        if (cancelled) return
        const bytes = await blob.arrayBuffer()
        if (cancelled) return
        loading = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true })
        const doc = await loading.promise
        if (cancelled) return
        const page = await doc.getPage(1)
        const baseViewport = page.getViewport({ scale: 1 })
        const scale = 794 / baseViewport.width
        const viewport = page.getViewport({ scale })
        const canvas = window.document.createElement("canvas")
        canvas.width = 794
        canvas.height = 1123
        canvas.className = "block h-full w-full bg-white"
        await page.render({ canvas, viewport }).promise
        if (cancelled) return
        containerRef.current?.replaceChildren(canvas)
        setStatus("ready")
      } catch {
        if (!cancelled) setStatus("error")
      } finally {
        await loading?.destroy().catch(() => undefined)
      }
    }
    void render()
    return () => {
      cancelled = true
    }
  }, [template])

  return (
    <div
      className="relative h-full w-full bg-white"
      data-preview-status={status}
    >
      <div ref={containerRef} className="h-full w-full" />
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-white text-xs text-neutral-500">
          Generando vista previa...
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center bg-white p-6 text-center text-xs text-neutral-600">
          No fue posible renderizar la plantilla en este navegador.
        </div>
      )}
    </div>
  )
}

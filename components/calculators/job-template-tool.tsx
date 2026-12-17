"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  RotateCcwIcon,
} from "lucide-react"
import { CalculatorShareBar } from "@/components/calculators/share-bar"
import { track } from "@/lib/analytics"

export interface TemplateCargoOption {
  slug: string
  name: string
  overview: string
  dailyTasks: [string, string, string]
  salaryDrivers: string
}

export interface TemplateRegionOption {
  slug: string
  name: string
}

type Modality = "presencial" | "hibrida" | "remota"
type ContractOption = "indefinido" | "plazo-fijo" | "honorarios"
type PortalTarget = "miapoyo" | "general"

const MODALITY_LABELS: Record<Modality, string> = {
  presencial: "Presencial",
  hibrida: "Híbrida",
  remota: "100% Remota",
}

const CONTRACT_LABELS: Record<ContractOption, string> = {
  indefinido: "Contrato indefinido (o plazo fijo con paso a indefinido)",
  "plazo-fijo": "Contrato a plazo fijo",
  honorarios: "Prestación de servicios / honorarios",
}

export function JobTemplateTool({
  cargos,
  regions,
}: {
  cargos: TemplateCargoOption[]
  regions: TemplateRegionOption[]
}) {
  const trackedRef = useRef(false)
  const defaultCargo = cargos[0]?.slug ?? ""

  const [cargoSlug, setCargoSlug] = useState(defaultCargo)
  const [regionSlug, setRegionSlug] = useState("metropolitana")
  const [companyName, setCompanyName] = useState("")
  const [modality, setModality] = useState<Modality>("hibrida")
  const [contractType, setContractType] = useState<ContractOption>("indefinido")
  const [salaryRange, setSalaryRange] = useState("")
  const [portalTarget, setPortalTarget] = useState<PortalTarget>("miapoyo")
  const [copied, setCopied] = useState(false)
  const [downloadingDocx, setDownloadingDocx] = useState(false)

  const selectedCargo = useMemo(
    () => cargos.find((c) => c.slug === cargoSlug) ?? cargos[0],
    [cargos, cargoSlug],
  )

  const regionLabel = useMemo(() => {
    if (regionSlug === "nacional") return "Todo Chile (remoto o varias regiones)"
    return regions.find((r) => r.slug === regionSlug)?.name ?? "Región Metropolitana"
  }, [regions, regionSlug])

  useEffect(() => {
    const params = new URLSearchParams()
    if (cargoSlug && cargoSlug !== defaultCargo) params.set("cargo", cargoSlug)
    if (regionSlug !== "metropolitana") params.set("region", regionSlug)
    if (modality !== "hibrida") params.set("modalidad", modality)

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [cargoSlug, defaultCargo, regionSlug, modality])

  function markUsed() {
    if (!trackedRef.current) {
      trackedRef.current = true
      track("calc_use", { calculator: "plantilla-aviso-empleo" })
    }
  }

  const template = useMemo(() => {
    if (!selectedCargo) {
      return {
        headline: "",
        sections: [] as { heading: string; body?: string; bullets?: string[] }[],
        plainText: "",
      }
    }

    const empresa = companyName.trim() || "Nuestra organización"
    const sueldoTexto = salaryRange.trim() || "Renta líquida acorde a mercado (referencia INE ESI)"
    const headline = `${selectedCargo.name} — ${MODALITY_LABELS[modality]} (${regionLabel})`

    const applyChannel =
      portalTarget === "miapoyo"
        ? "Postula directamente a través de nuestra publicación oficial en MiApoyo.cl adjuntando tu CV actualizado y disponibilidad."
        : "Envía tu currículum actualizado indicando pretensiones de renta líquida y disponibilidad en el asunto de tu postulación."

    const sections: { heading: string; body?: string; bullets?: string[] }[] = [
      {
        heading: "Sobre el cargo",
        body: `En ${empresa} buscamos incorporar a un/a ${selectedCargo.name} para desempeñarse en modalidad ${MODALITY_LABELS[modality].toLowerCase()} en ${regionLabel}. ${selectedCargo.overview}`,
      },
      {
        heading: "Funciones principales",
        bullets: [...selectedCargo.dailyTasks],
      },
      {
        heading: "Requisitos y perfil buscado",
        bullets: [
          selectedCargo.salaryDrivers,
          "Disponibilidad para integrarse según jornada laboral vigente en Chile (Ley 21.561).",
          "Capacidad de trabajo en equipo, orden operativo y orientación a resultados.",
        ],
      },
      {
        heading: "Condiciones ofrecidas",
        bullets: [
          `Tipo de contrato: ${CONTRACT_LABELS[contractType]}.`,
          `Modalidad: ${MODALITY_LABELS[modality]} · Ubicación: ${regionLabel}.`,
          `Renta referencial: ${sueldoTexto}.`,
          "Proceso de selección abierto conforme a la Ley N° 21.015 de inclusión laboral y Art. 2 del Código del Trabajo.",
        ],
      },
      {
        heading: "Cómo postular",
        body: applyChannel,
      },
    ]

    const plainText = [
      headline,
      "=".repeat(headline.length),
      "",
      ...sections.flatMap((sec) => {
        const lines: string[] = [sec.heading.toUpperCase()]
        if (sec.body) lines.push(sec.body)
        if (sec.bullets) lines.push(...sec.bullets.map((b) => `- ${b}`))
        lines.push("")
        return lines
      }),
    ].join("\n")

    return { headline, sections, plainText }
  }, [selectedCargo, companyName, modality, regionLabel, contractType, salaryRange, portalTarget])

  async function handleCopy() {
    if (!template.plainText) return
    markUsed()
    try {
      await navigator.clipboard.writeText(template.plainText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback silencioso
    }
  }

  function handleDownloadTxt() {
    if (!template.plainText || !selectedCargo) return
    markUsed()
    const blob = new Blob([template.plainText], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `aviso-${selectedCargo.slug}.txt`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  async function handleDownloadDocx() {
    if (!selectedCargo || downloadingDocx) return
    markUsed()
    setDownloadingDocx(true)
    try {
      const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx")

      const children = [
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: template.headline,
              bold: true,
              size: 30,
              language: { value: "es-CL" },
            }),
          ],
        }),
        ...template.sections.flatMap((sec) => {
          const items = [
            new Paragraph({
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 240, after: 100 },
              children: [
                new TextRun({
                  text: sec.heading,
                  bold: true,
                  size: 24,
                  language: { value: "es-CL" },
                }),
              ],
            }),
          ]
          if (sec.body) {
            items.push(
              new Paragraph({
                spacing: { after: 120 },
                children: [
                  new TextRun({
                    text: sec.body,
                    size: 22,
                    language: { value: "es-CL" },
                  }),
                ],
              }),
            )
          }
          if (sec.bullets) {
            for (const bullet of sec.bullets) {
              items.push(
                new Paragraph({
                  bullet: { level: 0 },
                  spacing: { after: 80 },
                  children: [
                    new TextRun({
                      text: bullet,
                      size: 22,
                      language: { value: "es-CL" },
                    }),
                  ],
                }),
              )
            }
          }
          return items
        }),
      ]

      const doc = new Document({
        title: template.headline,
        sections: [{ children }],
      })

      const blob = await Packer.toBlob(doc)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `aviso-${selectedCargo.slug}.docx`
      anchor.click()
      URL.revokeObjectURL(url)
    } finally {
      setDownloadingDocx(false)
    }
  }

  function handleReset() {
    setCargoSlug(defaultCargo)
    setRegionSlug("metropolitana")
    setCompanyName("")
    setModality("hibrida")
    setContractType("indefinido")
    setSalaryRange("")
    setPortalTarget("miapoyo")
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      <section
        aria-labelledby="config-plantilla"
        className="rounded-2xl border border-black/[0.1] bg-background p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheetIcon className="size-4 text-foreground" aria-hidden="true" />
            <h2 id="config-plantilla" className="text-lg font-semibold tracking-tight text-foreground">
              Datos del aviso de empleo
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
            <label htmlFor="tpl-cargo" className="block text-sm font-medium text-foreground">
              Cargo a publicar
            </label>
            <select
              id="tpl-cargo"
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
            <label htmlFor="tpl-region" className="block text-sm font-medium text-foreground">
              Región
            </label>
            <select
              id="tpl-region"
              value={regionSlug}
              onChange={(e) => {
                markUsed()
                setRegionSlug(e.target.value)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="nacional">Todo Chile</option>
              {regions.map((reg) => (
                <option key={reg.slug} value={reg.slug}>
                  {reg.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tpl-modalidad" className="block text-sm font-medium text-foreground">
              Modalidad
            </label>
            <select
              id="tpl-modalidad"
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
            <label htmlFor="tpl-contrato" className="block text-sm font-medium text-foreground">
              Tipo de contrato
            </label>
            <select
              id="tpl-contrato"
              value={contractType}
              onChange={(e) => {
                markUsed()
                setContractType(e.target.value as ContractOption)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="indefinido">Indefinido</option>
              <option value="plazo-fijo">Plazo fijo</option>
              <option value="honorarios">Honorarios</option>
            </select>
          </div>

          <div>
            <label htmlFor="tpl-portal" className="block text-sm font-medium text-foreground">
              Formato de salida
            </label>
            <select
              id="tpl-portal"
              value={portalTarget}
              onChange={(e) => {
                markUsed()
                setPortalTarget(e.target.value as PortalTarget)
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              <option value="miapoyo">Listo para MiApoyo.cl</option>
              <option value="general">Para cualquier portal</option>
            </select>
          </div>

          <div>
            <label htmlFor="tpl-empresa" className="block text-sm font-medium text-foreground">
              Nombre de la empresa (opcional)
            </label>
            <input
              id="tpl-empresa"
              type="text"
              value={companyName}
              onChange={(e) => {
                markUsed()
                setCompanyName(e.target.value)
              }}
              placeholder="Ej: Comercial Andina SpA"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tpl-renta" className="block text-sm font-medium text-foreground">
              Rango de renta (opcional)
            </label>
            <input
              id="tpl-renta"
              type="text"
              value={salaryRange}
              onChange={(e) => {
                markUsed()
                setSalaryRange(e.target.value)
              }}
              placeholder="Ej: $1.100.000 - $1.400.000 líquidos"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-black/[0.14] bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>
        </div>
      </section>

      <aside className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Vista previa del aviso
        </p>
        <h3 className="mt-1 font-serif text-2xl tracking-tight text-foreground">
          {template.headline}
        </h3>

        <div className="mt-5 space-y-4 border-t border-black/[0.08] pt-4 text-sm">
          {template.sections.map((sec) => (
            <div key={sec.heading}>
              <h4 className="font-semibold text-foreground">{sec.heading}</h4>
              {sec.body && (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{sec.body}</p>
              )}
              {sec.bullets && (
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
                  {sec.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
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
                <span>Copiar aviso</span>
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

          <button
            type="button"
            onClick={handleDownloadDocx}
            disabled={downloadingDocx}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-white disabled:opacity-60"
          >
            <DownloadIcon className="size-3.5 text-foreground" aria-hidden="true" />
            <span>{downloadingDocx ? "Generando .docx..." : "Descargar .docx"}</span>
          </button>

          <Link
            href="/empresas/publicar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
          >
            <span>Publicar aviso en MiApoyo</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 border-t border-black/[0.08] pt-4">
          <CalculatorShareBar
            slug="plantilla-aviso-empleo"
            title="Plantilla de aviso de empleo"
            summary={template.headline}
          />
        </div>
      </aside>
    </div>
  )
}

import { Suspense, type ReactNode } from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  CalculatorIcon,
  ScaleIcon,
} from "lucide-react"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { formatClp, LABOR_PARAMS } from "@/lib/calculators/chile-laboral"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"
import type { FaqItem } from "@/types"

export interface ToolTableSection {
  title: string
  subtitle?: string
  headers: string[]
  rows: (string | number)[][]
}

export interface ToolExample {
  title: string
  description: string
  resultLabel: string
}

export interface ToolCommonError {
  title: string
  description: string
}

export interface ToolLegalBasisItem {
  title: string
  detail: string
  url?: string
  linkLabel?: string
}

export interface ToolSiblingLink {
  href: string
  title: string
  description: string
}

export interface ToolPageShellProps {
  /** Nombre completo para JSON-LD WebApplication. */
  seoTitle: string
  seoDescription: string
  path: string
  /** Título visible (H1). */
  title: string
  description: string
  /** Nombre corto para el último elemento del breadcrumb. */
  crumbLabel: string
  /** Nota breve bajo el título junto a la fecha de revisión de parámetros. */
  paramsNote?: string
  /** Calculadora interactiva (se envuelve en Suspense). */
  children: ReactNode
  tableSection: ToolTableSection
  examples: ToolExample[]
  commonErrors: ToolCommonError[]
  faqs: FaqItem[]
  legalBasis: ToolLegalBasisItem[]
  siblingTools: ToolSiblingLink[]
  programbiCampaign: string
  programbiCourse?: string
  programbiPath?: string
  programbiDescription?: string
}

export function ToolPageShell({
  seoTitle,
  seoDescription,
  path,
  title,
  description,
  crumbLabel,
  paramsNote,
  children,
  tableSection,
  examples,
  commonErrors,
  faqs,
  legalBasis,
  siblingTools,
  programbiCampaign,
  programbiCourse = "excel",
  programbiPath = "/cursos/excel",
  programbiDescription = "Aprende a armar liquidaciones, finiquitos, proyecciones y planillas laborales automatizadas en Excel con los cursos prácticos de ProgramBI.",
}: ToolPageShellProps) {
  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: seoTitle, description: seoDescription, path }),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Herramientas", path: "/herramientas" },
            { name: crumbLabel, path },
          ]),
          faqSchema(faqs),
        ]}
      />

      <PageHeader
        title={title}
        description={description}
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/herramientas", label: "Herramientas" },
        ]}
      >
        <p className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3.5 py-2 text-xs text-foreground/80">
          <ScaleIcon className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
          <span>
            Parámetros revisados el {LABOR_PARAMS.revisadoEl} ({LABOR_PARAMS.vigenciaLabel}) · UF{" "}
            {formatClp(LABOR_PARAMS.defaultUf)} · UTM {formatClp(LABOR_PARAMS.defaultUtm)} · IMM{" "}
            {formatClp(LABOR_PARAMS.imm)}
            {paramsNote ? ` · ${paramsNote}` : ""}
          </span>
        </p>
      </PageHeader>

      <div className="container-page space-y-12 py-10">
        {/* Herramienta interactiva sobre el pliegue */}
        <Suspense
          fallback={
            <div
              className="h-96 rounded-2xl border border-black/[0.1] bg-[#FAFAFA]"
              aria-label="Cargando calculadora"
            />
          }
        >
          {children}
        </Suspense>

        {/* Tabla precalculada de referencia */}
        <section aria-labelledby="tabla-referencia" className="max-w-4xl border-t pt-8">
          <h2 id="tabla-referencia" className="text-lg font-semibold tracking-tight text-foreground">
            {tableSection.title}
          </h2>
          {tableSection.subtitle && (
            <p className="mt-1 text-xs text-muted-foreground">{tableSection.subtitle}</p>
          )}
          <div className="mt-4 overflow-x-auto rounded-2xl border border-black/[0.1]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-xs font-medium text-muted-foreground">
                <tr>
                  {tableSection.headers.map((header, idx) => (
                    <th
                      key={header}
                      className={`px-4 py-3 ${
                        idx === tableSection.headers.length - 1 ? "font-semibold text-foreground" : ""
                      }`}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] tabular-nums">
                {tableSection.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#FAFAFA]">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 ${
                          cIdx === 0
                            ? "font-medium text-foreground"
                            : cIdx === row.length - 1
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Ejemplos prácticos resueltos (2 a 3) */}
        <section aria-labelledby="ejemplos-practicos" className="max-w-4xl border-t pt-8">
          <h2 id="ejemplos-practicos" className="text-lg font-semibold tracking-tight text-foreground">
            Ejemplos prácticos resueltos
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {examples.map((ex) => (
              <article key={ex.title} className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5">
                <h3 className="text-sm font-semibold text-foreground">{ex.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{ex.description}</p>
                <p className="mt-3 text-sm font-medium text-foreground tabular-nums">{ex.resultLabel}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Errores comunes al calcular */}
        <section aria-labelledby="errores-comunes" className="max-w-4xl border-t pt-8">
          <h2 id="errores-comunes" className="text-lg font-semibold tracking-tight text-foreground">
            Errores comunes que debes evitar
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {commonErrors.map((err) => (
              <article key={err.title} className="rounded-2xl border border-black/[0.08] bg-background p-5">
                <h3 className="flex items-start gap-2 text-sm font-semibold text-foreground">
                  <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
                  <span>{err.title}</span>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{err.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Preguntas frecuentes (6 a 10) */}
        <section aria-labelledby="preguntas-frecuentes" className="max-w-4xl border-t pt-8">
          <h2 id="preguntas-frecuentes" className="text-lg font-semibold tracking-tight text-foreground">
            Preguntas frecuentes
          </h2>
          <dl className="mt-4 grid gap-4 md:grid-cols-2">
            {faqs.map((item) => (
              <div key={item.question} className="rounded-2xl border border-black/[0.08] p-5">
                <dt className="text-sm font-semibold text-foreground">{item.question}</dt>
                <dd className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Base legal y fuentes oficiales */}
        <section aria-labelledby="base-legal" className="max-w-4xl border-t pt-8">
          <h2 id="base-legal" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
            <BookOpenIcon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
            <span>Base legal y fuentes oficiales</span>
          </h2>
          <ul className="mt-4 space-y-3">
            {legalBasis.map((item) => (
              <li key={item.title} className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 text-xs leading-relaxed text-muted-foreground">
                <strong className="font-semibold text-foreground">{item.title}:</strong> {item.detail}
                {item.url && (
                  <>
                    {" "}
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:no-underline"
                    >
                      <span>{item.linkLabel ?? "Consultar fuente oficial"}</span>
                      <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Parámetros revisados el {LABOR_PARAMS.revisadoEl}. Cálculos referenciales; no reemplazan asesoría jurídica ni fiscalización de la Dirección del Trabajo.
          </p>
        </section>

        {/* CTA ProgramBI + Enlaces cruzados */}
        <section className="grid gap-6 border-t pt-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6">
            <h2 className="text-base font-semibold text-foreground">Hazlo en Excel en ProgramBI</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{programbiDescription}</p>
            <a
              href={programbiUrl(programbiCampaign, programbiPath, programbiCourse)}
              target="_blank"
              rel="noopener"
              data-track="click_programbi"
              data-section={programbiCampaign}
              data-course={programbiCourse}
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
            >
              <span>Hazlo en Excel en ProgramBI</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          </div>

          <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6">
            <h2 className="text-base font-semibold text-foreground">Guía metodológica y mercado laboral</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Revisa cómo documentamos los parámetros oficiales, compara remuneraciones reales del INE por cargo o explora vacantes vigentes en Chile.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href="/metodologia"
                className="inline-flex min-h-10 items-center rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
              >
                Ver metodología
              </Link>
              <Link
                href="/sueldos"
                className="inline-flex min-h-10 items-center rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
              >
                Sueldos por cargo
              </Link>
              <Link
                href="/empleos"
                className="inline-flex min-h-10 items-center rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
              >
                Empleos en Chile
              </Link>
            </div>
          </div>
        </section>

        {/* Herramientas relacionadas */}
        {siblingTools.length > 0 && (
          <section aria-labelledby="herramientas-relacionadas" className="border-t pt-8">
            <h2 id="herramientas-relacionadas" className="text-lg font-semibold tracking-tight text-foreground">
              Otras calculadoras laborales relacionadas
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {siblingTools.map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group flex flex-col justify-between rounded-2xl border border-black/[0.1] bg-background p-5 transition-colors hover:border-foreground"
                >
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <CalculatorIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      Herramienta laboral
                    </span>
                    <h3 className="mt-2 text-sm font-semibold text-foreground group-hover:underline underline-offset-4">
                      {tool.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{tool.description}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                    <span>Abrir calculadora</span>
                    <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

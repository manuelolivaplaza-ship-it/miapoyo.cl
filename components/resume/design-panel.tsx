"use client"

import { CheckIcon } from "lucide-react"
import { showcaseResumeEdited } from "@/content/cv-creador"
import { hasContent, templates, type Resume } from "@/lib/resume/model"
import { cn } from "@/lib/utils"
import { ResumePreview } from "./resume-preview"
import { ScaledPaper } from "./scaled-paper"

const templateIds = Object.keys(templates) as Resume["template"][]
const languages = [{ value: "es", label: "Español" }, { value: "en", label: "Inglés" }] as const

// Pestaña «Diseño»: plantilla con miniaturas del propio CV e idioma de los títulos de sección.
export function DesignPanel({ resume, onChange }: { resume: Resume; onChange: (resume: Resume) => void }) {
  const sample = !hasContent(resume)
  const shown = sample ? { ...showcaseResumeEdited, language: resume.language } : resume
  return (
    <div className="space-y-7 p-4">
      <section aria-labelledby="diseno-plantilla">
        <h3 id="diseno-plantilla" className="text-sm font-semibold">Plantilla</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Todas usan una columna. {sample ? "Las miniaturas muestran un CV de ejemplo hasta que escribas el tuyo." : "Las miniaturas muestran tu CV."}
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-3">
          {templateIds.map((template) => {
            const active = resume.template === template
            return (
              <li key={template}>
                <button type="button" aria-pressed={active} onClick={() => { if (!active) onChange({ ...resume, template }) }}
                  className="group block w-full text-left">
                  <span className={cn("relative block overflow-hidden rounded-lg bg-muted p-2.5 ring-1 transition", active ? "ring-2 ring-foreground" : "ring-border group-hover:ring-foreground/40")}>
                    <span className="block shadow-sm">
                      <ScaledPaper crop={0.55}>
                        <ResumePreview resume={{ ...shown, template }} variant="page" />
                      </ScaledPaper>
                    </span>
                    {active && (
                      <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-foreground text-background">
                        <CheckIcon className="size-3" aria-hidden="true" />
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 block text-xs font-medium">{templates[template].label}</span>
                  <span className="block text-[0.6875rem] text-muted-foreground">{templates[template].detail}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="diseno-idioma">
        <h3 id="diseno-idioma" className="text-sm font-semibold">Idioma de los títulos</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Cambia «Experiencia», «Educación» y el resto de los títulos. Tu texto no se traduce.</p>
        <div role="group" aria-label="Idioma de los títulos" className="mt-3 grid grid-cols-2 gap-0.5 rounded-full border p-0.5">
          {languages.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={resume.language === value}
              onClick={() => { if (resume.language !== value) onChange({ ...resume, language: value }) }}
              className={cn("min-h-9 rounded-full text-xs font-medium transition-colors",
                resume.language === value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

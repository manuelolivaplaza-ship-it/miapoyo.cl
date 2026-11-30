"use client"

import { ArrowUpRightIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { sampleResume } from "@/content/cv-creador"
import { templates, type Resume } from "@/lib/resume/model"
import { cn } from "@/lib/utils"
import { ResumePreview } from "./resume-preview"

const templateIds = Object.keys(templates) as Resume["template"][]

export function TemplateShowcase() {
  const id = useId()
  const [template, setTemplate] = useState<Resume["template"]>(sampleResume.template)
  const label = templates[template].label

  return (
    <section aria-labelledby={`${id}-titulo`} className="dark min-w-0 rounded-[1.75rem] border bg-background p-3.5 text-foreground shadow-[0_28px_70px_-40px_rgb(0_0_0/0.65)] sm:p-4">
      <div className="flex items-baseline justify-between gap-2 px-1.5 pt-0.5 pb-3">
        <h2 id={`${id}-titulo`} className="text-sm font-semibold">Vista previa del CV</h2>
        <span className="text-xs text-muted-foreground">Ejemplo ficticio</span>
      </div>
      <div className="rounded-2xl border border-white/10 bg-neutral-800 p-3 sm:p-5">
        <div id={`${id}-documento`} role="group" className="flex min-h-[17.25rem] items-center justify-center sm:min-h-[18rem]" aria-label="Documento de ejemplo">
          <ResumePreview resume={{ ...sampleResume, template }} compact />
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Plantillas de currículum" className="grid grid-cols-3 gap-0.5 rounded-xl border bg-neutral-900 p-0.5">
          {templateIds.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={template === value}
              aria-controls={`${id}-documento`}
              onClick={() => setTemplate(value)}
              className={cn(
                "min-h-10 rounded-lg px-2.5 text-xs font-medium transition-colors",
                template === value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-neutral-800 hover:text-foreground",
              )}
            >
              {templates[value].label}
            </button>
          ))}
        </div>
        <Button asChild variant="ghost" className="h-11 justify-between rounded-lg px-2 text-xs text-foreground hover:bg-neutral-800 sm:justify-center">
          <Link href={`/cv/crear/editor?modo=manual&plantilla=${template}`} prefetch={false} aria-label={`Usar plantilla ${label}`}>
            Usar plantilla <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  )
}

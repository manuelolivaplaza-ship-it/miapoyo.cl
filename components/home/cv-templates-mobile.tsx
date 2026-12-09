"use client"

import { ArrowRightIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { TEMPLATES } from "@/components/site/cv-templates"
import { cn } from "@/lib/utils"

// Versión celular de las plantillas: carrusel con snap en vez del marquee de miniaturas.
// Escritorio sigue usando CvTemplates (components/site/cv-templates.tsx).
const sectionTitle = "display text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[0.98] tracking-[-0.025em]"

type Filter = "todas" | "ats" | "dos-columnas" | "minimalistas"

const FILTERS: readonly (readonly [Filter, string])[] = [
  ["todas", `Todas (${TEMPLATES.length})`],
  ["ats", "1 columna · ATS"],
  ["dos-columnas", "2 columnas"],
  ["minimalistas", "Minimalistas"],
]

export function CvTemplatesMobile({ title, text }: { title: string; text: string }) {
  const [filter, setFilter] = useState<Filter>("todas")
  const items = TEMPLATES.filter((t) =>
    filter === "todas" ? true : filter === "ats" ? t.ats : filter === "dos-columnas" ? t.twoColumn : t.minimal,
  )

  return (
    <section
      id="plantillas-movil"
      aria-labelledby="plantillas-movil-titulo"
      className="scroll-mt-24 overflow-hidden p-4 py-10 sm:py-14 md:hidden"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="plantillas-movil-titulo" className={sectionTitle}>
            {title}
          </h2>
          <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-[#FAFAFA] px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
            Ejemplo ficticio
          </span>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{text}</p>
      </div>

      <div
        role="group"
        aria-label="Filtrar estilo de plantilla"
        className="no-scrollbar relative -mx-4 mt-5 flex gap-2 overflow-x-auto px-4"
      >
        {FILTERS.map(([id, label]) => {
          const active = filter === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(id)}
              className={cn(
                "inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-black/[0.1] bg-background text-muted-foreground hover:border-foreground/35 hover:text-foreground",
              )}
            >
              {label}
            </button>
          )
        })}
      </div>

      <ul className="no-scrollbar relative -mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {items.map((t) => (
          <li key={t.id} className="w-[78%] shrink-0 snap-start">
            <Link
              href={`/app/cv/editor?modo=manual&plantilla=${t.id}`}
              prefetch={false}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-black/[0.09] bg-background p-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <div className="aspect-page overflow-hidden rounded-xl border border-black/[0.06] bg-muted">
                <Image
                  src={t.imageUrl}
                  alt={`Vista previa de la plantilla ${t.name} con un CV de ejemplo`}
                  width={510}
                  height={720}
                  sizes="78vw"
                  loading="lazy"
                  className="size-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between px-1.5 pt-3 pb-1">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{t.name}</h3>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                      {t.style.startsWith("1") ? "1 col." : "2 col."}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{t.ideal}</p>
                </div>
                <span className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-foreground">
                  Elegir {t.name}
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

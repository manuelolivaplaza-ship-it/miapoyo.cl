"use client"

import {
  ArrowRightIcon,
  CoinsIcon,
  FilesIcon,
  FileUpIcon,
  GraduationCapIcon,
  LayoutGridIcon,
  ListChecksIcon,
  MapIcon,
  TrendingDownIcon,
  type LucideIcon,
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { type ReactNode, useMemo, useState } from "react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { cn } from "@/lib/utils"

export const sectionTitle = "display text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[0.98] tracking-[-0.025em]"

/** Marco editorial de la página: líneas verticales a los lados y divisores limpios entre bloques. */
export function CvFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
      <div className="border-x [&>section]:border-t [&>section:first-child]:border-t-0">{children}</div>
    </div>
  )
}

export function Reveal({
  children,
  className,
}: {
  children: ReactNode
  className?: string
  delay?: number
  x?: number
}) {
  return <div className={className}>{children}</div>
}

// ---------- Cifras verificables ----------

export function CvStats({ stats }: { stats: { id: string; value: number; label: string }[] }) {
  const icons: Record<string, LucideIcon> = {
    plantillas: LayoutGridIcon,
    secciones: ListChecksIcon,
    cargos: CoinsIcon,
    caminos: FileUpIcon,
    regiones: MapIcon,
    desocupacion: TrendingDownIcon,
    carreras: GraduationCapIcon,
  }
  return (
    <section aria-labelledby="cifras-cv">
      <h2 id="cifras-cv" className="sr-only">
        El creador en cifras
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4">
        {stats.map(({ id, value, label }) => {
          const StatIcon = icons[id] ?? FilesIcon
          return (
            <div
              key={id}
              className="group relative flex flex-col items-center justify-center gap-y-3 overflow-hidden border-b p-8 text-center transition-colors not-nth-[2n]:border-r hover:bg-secondary/30 lg:border-b-0 lg:not-last:border-r xl:py-11"
            >
              <div aria-hidden="true" className="relative rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                <StatIcon className="size-[22px]" strokeWidth={1.75} />
              </div>
              <span aria-hidden="true" className="relative text-4xl font-bold tracking-tight tabular-nums md:text-5xl">
                {value}
              </span>
              <p className="relative text-sm font-medium tracking-tight text-muted-foreground">
                <span className="sr-only">{value} </span>
                {label}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ---------- Explorador interactivo de las 14 plantillas ----------

interface TemplateInfo {
  id: string
  name: string
  imageUrl: string
  style: string
  ideal: string
  ats: boolean
  twoColumn: boolean
  minimal: boolean
}

const TEMPLATES: readonly TemplateInfo[] = [
  {
    id: "azurill",
    name: "Moderna barra lateral",
    imageUrl: "/templates/jpg/azurill.jpg",
    style: "2 columnas con barra lateral",
    ideal: "Perfiles digitales, producto y tecnología",
    ats: false,
    twoColumn: true,
    minimal: false,
  },
  {
    id: "bronzor",
    name: "Ejecutiva centrada",
    imageUrl: "/templates/jpg/bronzor.jpg",
    style: "Encabezado centrado clásico",
    ideal: "Finanzas, contabilidad, derecho y administración",
    ats: false,
    twoColumn: true,
    minimal: true,
  },
  {
    id: "chikorita",
    name: "Editorial suave",
    imageUrl: "/templates/jpg/chikorita.jpg",
    style: "2 columnas con acento suave",
    ideal: "Recursos humanos, comunicaciones y atención",
    ats: false,
    twoColumn: true,
    minimal: false,
  },
  {
    id: "ditgar",
    name: "Técnica oscura",
    imageUrl: "/templates/jpg/ditgar.jpg",
    style: "2 columnas técnicas",
    ideal: "Desarrollo de software, datos e ingeniería",
    ats: false,
    twoColumn: true,
    minimal: false,
  },
  {
    id: "ditto",
    name: "Sobria dos columnas",
    imageUrl: "/templates/jpg/ditto.jpg",
    style: "2 columnas sin adornos",
    ideal: "Lectura directa compatible con portales corporativos",
    ats: true,
    twoColumn: true,
    minimal: true,
  },
  {
    id: "gengar",
    name: "Equilibrada dos columnas",
    imageUrl: "/templates/jpg/gengar.jpg",
    style: "2 columnas equilibradas",
    ideal: "Analistas de negocio, comercial y proyectos",
    ats: false,
    twoColumn: true,
    minimal: false,
  },
  {
    id: "glalie",
    name: "Corporativa gris",
    imageUrl: "/templates/jpg/glalie.jpg",
    style: "2 columnas sobrias",
    ideal: "Operaciones, banca, consultoría y gestión",
    ats: false,
    twoColumn: true,
    minimal: true,
  },
  {
    id: "kakuna",
    name: "Compacta ATS",
    imageUrl: "/templates/jpg/kakuna.jpg",
    style: "1 columna compacta",
    ideal: "Primer empleo, prácticas y postulaciones rápidas",
    ats: true,
    twoColumn: false,
    minimal: false,
  },
  {
    id: "lapras",
    name: "Senior estructurada",
    imageUrl: "/templates/jpg/lapras.jpg",
    style: "1 columna ejecutiva",
    ideal: "Jefaturas, coordinación y trayectoria extensa",
    ats: true,
    twoColumn: false,
    minimal: false,
  },
  {
    id: "leafish",
    name: "Serena dos columnas",
    imageUrl: "/templates/jpg/leafish.jpg",
    style: "2 columnas serenas",
    ideal: "Salud, educación, sector público y fundaciones",
    ats: false,
    twoColumn: true,
    minimal: false,
  },
  {
    id: "meowth",
    name: "Densa una página",
    imageUrl: "/templates/jpg/meowth.jpg",
    style: "1 columna densa en línea",
    ideal: "Máximo aprovechamiento de espacio en una página",
    ats: true,
    twoColumn: false,
    minimal: false,
  },
  {
    id: "onyx",
    name: "Clásica una columna",
    imageUrl: "/templates/jpg/onyx.jpg",
    style: "1 columna estructurada",
    ideal: "Versátil para cargos técnicos, analíticos o corporativos",
    ats: true,
    twoColumn: false,
    minimal: false,
  },
  {
    id: "pikachu",
    name: "Creativa con acento",
    imageUrl: "/templates/jpg/pikachu.jpg",
    style: "2 columnas modernas",
    ideal: "Marketing, diseño y roles creativos",
    ats: false,
    twoColumn: true,
    minimal: false,
  },
  {
    id: "rhyhorn",
    name: "Minimalista aireada",
    imageUrl: "/templates/jpg/rhyhorn.jpg",
    style: "1 columna minimalista",
    ideal: "Diseño limpio con alto aire visual",
    ats: true,
    twoColumn: false,
    minimal: true,
  },
]

type TemplateFilter = "todas" | "ats" | "dos-columnas" | "minimalistas"

function TemplateItem({ template }: { template: TemplateInfo }) {
  return (
    <div className="group relative shrink-0 transition-transform duration-300 hover:z-20 hover:scale-[1.04]">
      <Link
        href={`/app/cv/editor?modo=manual&plantilla=${template.id}`}
        prefetch={false}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-page w-48 overflow-hidden rounded-lg border bg-card shadow-lg transition-shadow duration-300 group-hover:shadow-2xl sm:w-56 md:w-64 lg:w-68"
      >
        <Image
          src={template.imageUrl}
          alt={`Vista previa de la plantilla ${template.name} con un CV de ejemplo`}
          width={510}
          height={720}
          sizes="18rem"
          className="size-full object-cover"
        />
        <span className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <span className="absolute inset-x-0 bottom-0 translate-y-full p-4 transition-transform duration-300 group-hover:translate-y-0">
          <span className="block text-sm font-semibold text-white">{template.name}</span>
          <span className="mt-0.5 block text-xs text-white/80">{template.style}</span>
        </span>
      </Link>
    </div>
  )
}

function MarqueeRow({
  items,
  direction,
  duration,
}: {
  items: readonly TemplateInfo[]
  direction: "left" | "right"
  duration: number
}) {
  return (
    <div
      className={cn(
        "flex w-max gap-x-4 will-change-transform sm:gap-x-6",
        direction === "left" ? "animate-[editorial-marquee-left_var(--marquee-dur)_linear_infinite]" : "animate-[editorial-marquee-right_var(--marquee-dur)_linear_infinite]",
      )}
      style={{ "--marquee-dur": `${duration}s` } as React.CSSProperties}
    >
      {items.map((template, index) => (
        <TemplateItem key={`${template.id}-${index}`} template={template} />
      ))}
    </div>
  )
}

export function CvTemplates({
  title = "14 plantillas intercambiables al instante",
  text = "De una columna para portales corporativos o de dos columnas para destacar habilidades. Puedes cambiar de diseño en cualquier momento sin reescribir nada.",
}: { title?: string; text?: string } = {}) {
  const [filter, setFilter] = useState<TemplateFilter>("todas")
  const half = Math.ceil(TEMPLATES.length / 2)
  const first = TEMPLATES.slice(0, half)
  const second = TEMPLATES.slice(half)

  const filteredEntries = useMemo(() => {
    if (filter === "todas") return TEMPLATES
    if (filter === "ats") return TEMPLATES.filter((t) => t.ats)
    if (filter === "dos-columnas") return TEMPLATES.filter((t) => t.twoColumn)
    return TEMPLATES.filter((t) => t.minimal)
  }, [filter])

  return (
    <section
      id="plantillas"
      aria-labelledby="plantillas-titulo"
      className="scroll-mt-24 overflow-hidden p-4 py-12 md:p-8 md:py-16 xl:py-20"
    >
      <style>{`
        @keyframes editorial-marquee-left {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @keyframes editorial-marquee-right {
          from { transform: translateX(-50%); }
          to { transform: translateX(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-\\[editorial-marquee-left_var\\(--marquee-dur\\)_linear_infinite\\],
          .animate-\\[editorial-marquee-right_var\\(--marquee-dur\\)_linear_infinite\\] {
            animation: none !important;
          }
        }
      `}</style>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="plantillas-titulo" className={sectionTitle}>
              {title}
            </h2>
            <span className="inline-flex items-center rounded-full border border-black/[0.1] bg-[#FAFAFA] px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
              Ejemplo ficticio
            </span>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{text}</p>
        </div>

        {/* Filtros interactivos de categoría */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar estilo de plantilla">
          {(
            [
              ["todas", "Vista dinámica (14)"],
              ["ats", "1 columna · ATS"],
              ["dos-columnas", "2 columnas"],
              ["minimalistas", "Minimalistas"],
            ] as const
          ).map(([id, label]) => {
            const active = filter === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(id)}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3.5 text-xs font-medium transition-colors",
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
      </div>

      {filter === "todas" ? (
        <div className="relative mt-8 -rotate-2 py-6 sm:-rotate-3 lg:mt-4">
          <div className="flex min-h-[280px] flex-col gap-y-4 sm:min-h-[320px] sm:gap-y-6 md:min-h-[380px]">
            <MarqueeRow items={[...first, ...first]} direction="left" duration={45} />
            <MarqueeRow items={[...second, ...second]} direction="right" duration={50} />
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:gap-6">
          {filteredEntries.map((template) => (
            <Link
              key={template.id}
              href={`/app/cv/editor?modo=manual&plantilla=${template.id}`}
              prefetch={false}
              className="group flex flex-col overflow-hidden rounded-2xl border border-black/[0.09] bg-background p-2.5 transition-all hover:-translate-y-0.5 hover:border-foreground/35 hover:shadow-md"
            >
              <div className="aspect-page overflow-hidden rounded-xl border border-black/[0.06] bg-muted">
                <Image
                  src={template.imageUrl}
                  alt={`Vista previa de la plantilla ${template.name} con un CV de ejemplo`}
                  width={510}
                  height={720}
                  sizes="(min-width: 1024px) 22vw, 45vw"
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between px-1.5 pt-3 pb-1">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{template.name}</h3>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                      {template.style.startsWith("1") ? "1 col." : "2 col."}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{template.ideal}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                  Elegir {template.name}
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Acceso rápido accesible a las 14 plantillas (oculto en celular para evitar ruido visual) */}
      <nav aria-label="Elegir plantilla directamente" className="mt-6 hidden flex-wrap items-center gap-1.5 text-xs md:flex">
        <span className="mr-1 font-medium text-muted-foreground">Abrir directo con:</span>
        {TEMPLATES.map((template) => (
          <Link
            key={template.id}
            href={`/app/cv/editor?modo=manual&plantilla=${template.id}`}
            prefetch={false}
            className="inline-flex min-h-8 items-center rounded-lg border border-black/[0.07] bg-[#FAFAFA] px-2.5 text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-background hover:text-foreground"
          >
            {template.name}
          </Link>
        ))}
      </nav>
    </section>
  )
}

// ---------- Preguntas frecuentes ----------

export function CvFaq({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <section
      id="preguntas"
      aria-labelledby="faq-curriculum"
      className="flex flex-col gap-x-16 gap-y-6 p-4 py-12 md:p-8 md:py-16 lg:flex-row xl:py-20"
    >
      <div className="flex-1">
        <h2 id="faq-curriculum" className={cn(sectionTitle, "lg:max-w-xs")}>
          Preguntas <em className="italic">frecuentes</em>
        </h2>
      </div>
      <div className="max-w-2xl flex-[2] lg:ml-auto 2xl:max-w-3xl">
        <Accordion type="multiple">
          {items.map((item) => (
            <div key={item.question} className="last:border-b">
              <AccordionItem value={item.question} className="border-t border-b-0">
                <AccordionTrigger className="py-5 text-left text-base">{item.question}</AccordionTrigger>
                <AccordionContent className="pb-5 leading-relaxed text-muted-foreground">{item.answer}</AccordionContent>
              </AccordionItem>
            </div>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

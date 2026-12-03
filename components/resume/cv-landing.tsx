"use client"

import type { Icon } from "@phosphor-icons/react"
import {
  ArrowRightIcon,
  ChartLineDownIcon,
  ChatTextIcon,
  CheckIcon,
  CoinsIcon,
  FileArrowUpIcon,
  FilesIcon,
  GraduationCapIcon,
  LayoutIcon,
  ListChecksIcon,
  MapTrifoldIcon,
} from "@phosphor-icons/react"
import { animate, MotionConfig, motion, type MotionValue, useMotionValue, useScroll, useTransform } from "motion/react"
import Image from "next/image"
import Link from "next/link"
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { CometCard } from "@rr-web/components/animation/comet-card"
import { CountUp } from "@rr-web/components/animation/count-up"
import { Spotlight } from "@rr-web/components/animation/spotlight"
import { templates } from "@rr-web/dialogs/resume/template/data"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { showcaseEdit, showcaseResumeEdited } from "@/content/cv-creador"
import { useProfile } from "@/lib/alerts/use-local"
import { scoreResume } from "@/lib/resume/score"
import { cn } from "@/lib/utils"
import { EditorShowcase } from "./editor-showcase"

const spotlight = {
  gradientFirst:
    "radial-gradient(68.54% 68.72% at 55.02% 31.46%, hsla(0, 0%, 45%, .10) 0, hsla(0, 0%, 35%, .03) 50%, hsla(0, 0%, 25%, 0) 80%)",
  gradientSecond:
    "radial-gradient(50% 50% at 50% 50%, hsla(0, 0%, 45%, .07) 0, hsla(0, 0%, 35%, .02) 80%, transparent 100%)",
  gradientThird:
    "radial-gradient(50% 50% at 50% 50%, hsla(0, 0%, 45%, .05) 0, hsla(0, 0%, 25%, .02) 80%, transparent 100%)",
}

export const sectionTitle = "display text-[clamp(2.25rem,4.8vw,3.75rem)] leading-[0.98] tracking-[-0.025em]"

/** Marco editorial de la página: líneas verticales a los lados y divisores limpios entre bloques. */
export function CvFrame({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
        <div className="border-x [&>section]:border-t [&>section:first-child]:border-t-0">{children}</div>
      </div>
    </MotionConfig>
  )
}

export function Reveal({
  children,
  className,
  delay = 0,
  x = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
  x?: number
}) {
  return (
    <motion.div
      className={cn("will-change-[transform,opacity]", className)}
      initial={{ opacity: 0, y: x ? 0 : 18, x }}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.42, delay }}
    >
      {children}
    </motion.div>
  )
}

// ---------- Portada editorial + Editor en vivo ----------

const stackCards = [
  { id: "chikorita", x: -92, y: 26, rotate: -11, width: "w-[10.5rem]", z: 10, delay: 0.15 },
  { id: "gengar", x: 92, y: 26, rotate: 11, width: "w-[10.5rem]", z: 10, delay: 0.25 },
  { id: "onyx", x: 0, y: 0, rotate: 0, width: "w-[13rem]", z: 20, delay: 0.05 },
] as const

function StackCard({
  card,
  open,
  scroll,
}: {
  card: (typeof stackCards)[number]
  open: MotionValue<number>
  scroll: MotionValue<number>
}) {
  const x = useTransform(() => card.x * open.get() * (1 + scroll.get() * 0.35))
  const rotate = useTransform(() => card.rotate * open.get() * (1 + scroll.get() * 0.5))
  const meta = templates[card.id]
  return (
    <motion.div
      className={cn("absolute top-3 left-1/2", card.width)}
      style={{ zIndex: card.z, translateX: "-50%" }}
      initial={{ opacity: 0, y: 70 }}
      animate={{ opacity: 1, y: card.y }}
      transition={{ type: "spring", stiffness: 110, damping: 15, delay: card.delay }}
    >
      <motion.div style={{ x, rotate }} className="will-change-transform">
        <Image
          src={meta.imageUrl}
          alt={`Vista previa de la plantilla ${meta.name} con un CV de ejemplo`}
          width={510}
          height={720}
          priority={card.id === "onyx"}
          sizes="12rem"
          className="h-auto w-full rounded-md bg-white shadow-[0_28px_50px_-22px_rgb(0_0_0/0.55)] ring-1 ring-black/10"
        />
      </motion.div>
    </motion.div>
  )
}

function HeroStack() {
  const ref = useRef<HTMLDivElement>(null)
  const open = useMotionValue(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const score = scoreResume(showcaseResumeEdited).value

  useEffect(() => {
    const controls = animate(open, 1, { type: "spring", stiffness: 70, damping: 14, delay: 0.35 })
    return () => controls.stop()
  }, [open])

  return (
    <div ref={ref} aria-hidden="true" className="relative mx-auto mt-8 h-[23rem] w-full max-w-[23rem] md:hidden">
      {stackCards.map((card) => (
        <StackCard key={card.id} card={card} open={open} scroll={scrollYProgress} />
      ))}

      <motion.div
        className="absolute top-34 -right-1 z-30 w-[11.5rem] rounded-xl border bg-background/95 p-2.5 text-left shadow-lg backdrop-blur-xs"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 16, delay: 0.65 }}
      >
        <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold">
          <ChatTextIcon className="size-3.5" weight="fill" /> Redacción
          <span className="ml-auto flex items-center gap-0.5 font-medium text-muted-foreground">
            <CheckIcon className="size-3" weight="bold" /> Aplicado
          </span>
        </p>
        <p className="mt-1 line-clamp-2 text-[0.6875rem] leading-snug text-muted-foreground">{showcaseEdit.after}</p>
      </motion.div>

      <motion.div
        className="absolute bottom-14 -left-1 z-30 w-[9.75rem] rounded-xl border bg-background/95 p-2.5 text-left shadow-lg backdrop-blur-xs"
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 16, delay: 0.8 }}
      >
        <p className="text-[0.6875rem] text-muted-foreground">Revisión MiApoyo</p>
        <p className="mt-0.5 text-sm tabular-nums">
          <CountUp to={score} duration={0.9} delay={0.85} className="text-xl font-bold tracking-tight" aria-hidden="true" />
          <span className="text-muted-foreground"> / 100</span>
        </p>
      </motion.div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-linear-to-b from-transparent to-background" />
    </div>
  )
}

export function CvHero() {
  const { profile } = useProfile()
  const primaryHref = profile ? "/app/cv" : "/app/cv/editor"
  const primaryLabel = profile ? "Abrir mi CV en la app" : "Crear mi CV gratis"

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, delay, ease: "easeOut" as const },
  })

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="curriculum-titulo"
        className="relative flex w-full flex-col items-center overflow-hidden border-b bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,#F4F4F1_0%,#FFFFFF_75%)] pt-14 pb-14 sm:pt-20 sm:pb-20"
      >
        <Spotlight {...spotlight} />

        {/* Titular editorial arriba para impacto inmediato */}
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
          <motion.div
            {...rise(0.04)}
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs"
          >
            <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
            <span>Creador, analizador y 14 plantillas · 100% gratis sin registro</span>
          </motion.div>

          <h1
            id="curriculum-titulo"
            className="display mt-5 max-w-3xl text-[clamp(2.85rem,7.8vw,5.5rem)] leading-[0.95] tracking-[-0.025em] text-foreground"
          >
            Tu experiencia vale.
            <span className="block">
              Haz que en tu CV <em className="italic">se note</em>.
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Ármalo desde cero, importa tu PDF actual o rellénalo en un clic desde tu perfil. Prueba plantillas en vivo, revísalo con sueldos oficiales del INE y descárgalo en PDF o Word.
          </p>

          <motion.div
            {...rise(0.32)}
            className="mt-7 flex w-full flex-col items-stretch justify-center gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3.5"
          >
            <Link
              href={primaryHref}
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-colors hover:bg-foreground/85"
            >
              {primaryLabel}
              <ArrowRightIcon aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#laboratorio"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground/35 hover:bg-[#FAFAFA]"
            >
              Probar el taller interactivo
            </a>
          </motion.div>

          <motion.ul
            {...rise(0.4)}
            className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground"
          >
            <li className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3.5 text-foreground" weight="bold" aria-hidden="true" />
              Exporta en PDF y Word (.docx)
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3.5 text-foreground" weight="bold" aria-hidden="true" />
              Sincronizado con tu Radar de empleos
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3.5 text-foreground" weight="bold" aria-hidden="true" />
              RUT y teléfonos protegidos
            </li>
          </motion.ul>
        </div>

        {/* Celular: abanico animado de plantillas */}
        <HeroStack />

        {/* Tablet y escritorio: mesa de edición interactiva en vivo */}
        <motion.div
          className="relative z-10 mt-10 hidden w-full will-change-[transform,opacity] md:block lg:mt-12"
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.25, ease: "easeOut" }}
        >
          <CometCard
            glareOpacity={0}
            rotateDepth={5}
            translateDepth={7}
            scaleFactor={1.01}
            className="relative mx-auto max-w-6xl px-4 md:px-8 lg:px-10"
          >
            <EditorShowcase />
          </CometCard>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Interactivo: cambia de perfil, plantilla o idioma en la barra superior del editor y prueba el asistente a la derecha.
          </p>
        </motion.div>
      </section>
    </MotionConfig>
  )
}

// ---------- Cifras verificables ----------

export function CvStats({ stats }: { stats: { id: string; value: number; label: string }[] }) {
  const icons: Record<string, Icon> = {
    plantillas: LayoutIcon,
    secciones: ListChecksIcon,
    cargos: CoinsIcon,
    caminos: FileArrowUpIcon,
    regiones: MapTrifoldIcon,
    desocupacion: ChartLineDownIcon,
    carreras: GraduationCapIcon,
  }
  return (
    <section aria-labelledby="cifras-cv">
      <h2 id="cifras-cv" className="sr-only">
        El creador en cifras
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4">
        {stats.map(({ id, value, label }, index) => {
          const StatIcon = icons[id] ?? FilesIcon
          return (
            <motion.div
              key={id}
              className="group relative flex flex-col items-center justify-center gap-y-3 overflow-hidden border-b p-8 text-center transition-colors not-nth-[2n]:border-r hover:bg-secondary/30 lg:border-b-0 lg:not-last:border-r xl:py-11"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.45, delay: index * 0.08, ease: "easeOut" }}
            >
              <div aria-hidden="true" className="relative rounded-xl border border-black/[0.07] bg-[#FAFAFA] p-2.5">
                <StatIcon size={22} weight="regular" />
              </div>
              <CountUp
                to={value}
                duration={0.8}
                aria-hidden="true"
                className="relative text-4xl font-bold tracking-tight tabular-nums md:text-5xl"
              />
              <p className="relative text-sm font-medium tracking-tight text-muted-foreground">
                <span className="sr-only">{value} </span>
                {label}
              </p>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}

// ---------- Explorador interactivo de las 14 plantillas ----------

type TemplateEntry = [string, (typeof templates)[keyof typeof templates]]
type TemplateFilter = "todas" | "ats" | "dos-columnas" | "minimalistas"

const SPANISH_TEMPLATE_NOTES: Record<string, { style: string; ideal: string }> = {
  onyx: { style: "1 columna estructurada", ideal: "Versátil para cargos técnicos, analíticos o corporativos" },
  bronzor: { style: "Encabezado centrado clásico", ideal: "Finanzas, contabilidad, derecho y administración" },
  kakuna: { style: "1 columna compacta", ideal: "Primer empleo, prácticas y postulaciones rápidas" },
  lapras: { style: "1 columna ejecutiva", ideal: "Jefaturas, coordinación y trayectoria extensa" },
  meowth: { style: "1 columna densa en línea", ideal: "Máximo aprovechamiento de espacio en una página" },
  rhyhorn: { style: "1 columna minimalista", ideal: "Diseño limpio con alto aire visual" },
  ditto: { style: "2 columnas sin adornos", ideal: "Lectura directa compatible con portales corporativos" },
  glalie: { style: "2 columnas sobrias", ideal: "Operaciones, banca, consultoría y gestión" },
  gengar: { style: "2 columnas equilibradas", ideal: "Analistas de negocio, comercial y proyectos" },
  azurill: { style: "2 columnas con barra lateral", ideal: "Perfiles digitales, producto y tecnología" },
  chikorita: { style: "2 columnas con acento suave", ideal: "Recursos humanos, comunicaciones y atención" },
  ditgar: { style: "2 columnas técnicas", ideal: "Desarrollo de software, datos e ingeniería" },
  leafish: { style: "2 columnas serenas", ideal: "Salud, educación, sector público y fundaciones" },
  pikachu: { style: "2 columnas modernas", ideal: "Marketing, diseño y roles creativos" },
}

function TemplateItem({ id, metadata }: { id: string; metadata: TemplateEntry[1] }) {
  const note = SPANISH_TEMPLATE_NOTES[id]
  return (
    <motion.div
      className="group relative shrink-0 will-change-transform"
      initial={{ scale: 1, zIndex: 10 }}
      whileHover={{ scale: 1.05, zIndex: 20 }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      <Link
        href={`/app/cv/editor?modo=manual&plantilla=${id}`}
        prefetch={false}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-page w-48 overflow-hidden rounded-lg border bg-card shadow-lg transition-shadow duration-300 group-hover:shadow-2xl sm:w-56 md:w-64 lg:w-68"
      >
        <Image
          src={metadata.imageUrl}
          alt={`Vista previa de la plantilla ${metadata.name} con un CV de ejemplo`}
          width={510}
          height={720}
          sizes="18rem"
          className="size-full object-cover"
        />
        <span className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <span className="absolute inset-x-0 bottom-0 translate-y-full p-4 transition-transform duration-300 group-hover:translate-y-0">
          <span className="block text-sm font-semibold text-white">{metadata.name}</span>
          {note && <span className="mt-0.5 block text-xs text-white/80">{note.style}</span>}
        </span>
      </Link>
    </motion.div>
  )
}

function MarqueeRow({ items, direction, duration }: { items: TemplateEntry[]; direction: "left" | "right"; duration: number }) {
  return (
    <motion.div
      className="flex gap-x-4 will-change-transform sm:gap-x-6"
      animate={{ x: direction === "left" ? ["0%", "-50%"] : ["-50%", "0%"] }}
      transition={{ x: { repeat: Number.POSITIVE_INFINITY, repeatType: "loop", duration, ease: "linear" } }}
    >
      {items.map(([id, metadata], index) => (
        <TemplateItem key={`${id}-${index}`} id={id} metadata={metadata} />
      ))}
    </motion.div>
  )
}

export function CvTemplates({
  title = "14 plantillas intercambiables al instante",
  text = "De una columna para portales corporativos o de dos columnas para destacar habilidades. Puedes cambiar de diseño en cualquier momento sin reescribir nada.",
}: { title?: string; text?: string } = {}) {
  const [filter, setFilter] = useState<TemplateFilter>("todas")
  const entries = useMemo(() => Object.entries(templates) as TemplateEntry[], [])
  const half = Math.ceil(entries.length / 2)
  const first = entries.slice(0, half)
  const second = entries.slice(half)

  const filteredEntries = useMemo(() => {
    if (filter === "todas") return entries
    const hasTag = (tags: readonly string[], tag: string) => tags.includes(tag)
    if (filter === "ats") {
      return entries.filter(([, meta]) => hasTag(meta.tags, "Single-column") || hasTag(meta.tags, "ATS friendly"))
    }
    if (filter === "dos-columnas") {
      return entries.filter(([, meta]) => hasTag(meta.tags, "Two-column"))
    }
    return entries.filter(([, meta]) => hasTag(meta.tags, "Minimal") || hasTag(meta.tags, "Clean"))
  }, [entries, filter])

  return (
    <section id="plantillas" aria-labelledby="plantillas-titulo" className="scroll-mt-24 overflow-hidden p-4 py-12 md:p-8 md:py-16 xl:py-20">
      <Reveal className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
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
                  "inline-flex min-h-9 items-center rounded-full border px-3.5 text-xs font-medium transition-colors",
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
      </Reveal>

      {filter === "todas" ? (
        <div className="relative mt-8 -rotate-2 py-6 sm:-rotate-3 lg:mt-4">
          <div className="flex min-h-[280px] flex-col gap-y-4 sm:min-h-[320px] sm:gap-y-6 md:min-h-[380px]">
            <MarqueeRow items={[...first, ...first]} direction="left" duration={45} />
            <MarqueeRow items={[...second, ...second]} direction="right" duration={50} />
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:gap-6">
          {filteredEntries.map(([id, metadata]) => {
            const note = SPANISH_TEMPLATE_NOTES[id]
            return (
              <Link
                key={id}
                href={`/app/cv/editor?modo=manual&plantilla=${id}`}
                prefetch={false}
                className="group flex flex-col overflow-hidden rounded-2xl border border-black/[0.09] bg-background p-2.5 transition-all hover:-translate-y-0.5 hover:border-foreground/35 hover:shadow-md"
              >
                <div className="aspect-page overflow-hidden rounded-xl border border-black/[0.06] bg-muted">
                  <Image
                    src={metadata.imageUrl}
                    alt={`Vista previa de la plantilla ${metadata.name} con un CV de ejemplo`}
                    width={510}
                    height={720}
                    sizes="(min-width: 1024px) 22vw, 45vw"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between px-1.5 pt-3 pb-1">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-foreground">{metadata.name}</h3>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                        {note?.style.startsWith("1") ? "1 col." : "2 col."}
                      </span>
                    </div>
                    {note && <p className="mt-1 text-xs leading-snug text-muted-foreground">{note.ideal}</p>}
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                    Elegir {metadata.name}
                    <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {/* Acceso rápido accesible a las 14 plantillas (oculto en celular para evitar ruido visual) */}
      <nav aria-label="Elegir plantilla directamente" className="mt-6 hidden flex-wrap items-center gap-1.5 text-xs md:flex">
        <span className="mr-1 font-medium text-muted-foreground">Abrir directo con:</span>
        {entries.map(([id, metadata]) => (
          <Link
            key={id}
            href={`/app/cv/editor?modo=manual&plantilla=${id}`}
            prefetch={false}
            className="inline-flex min-h-8 items-center rounded-lg border border-black/[0.07] bg-[#FAFAFA] px-2.5 text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-background hover:text-foreground"
          >
            {metadata.name}
          </Link>
        ))}
      </nav>
    </section>
  )
}

// ---------- Preguntas frecuentes ----------

export function CvFaq({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <section id="preguntas" aria-labelledby="faq-curriculum" className="flex flex-col gap-x-16 gap-y-6 p-4 py-12 md:p-8 md:py-16 lg:flex-row xl:py-20">
      <Reveal x={-20} className="flex-1">
        <h2 id="faq-curriculum" className={cn(sectionTitle, "lg:max-w-xs")}>
          Preguntas <em className="italic">frecuentes</em>
        </h2>
      </Reveal>
      <Reveal delay={0.08} className="max-w-2xl flex-[2] lg:ml-auto 2xl:max-w-3xl">
        <Accordion type="multiple">
          {items.map((item, index) => (
            <motion.div
              key={item.question}
              className="will-change-[transform,opacity] last:border-b"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.24, delay: Math.min(0.16, index * 0.03) }}
            >
              <AccordionItem value={item.question} className="border-t border-b-0">
                <AccordionTrigger className="py-5 text-left text-base">{item.question}</AccordionTrigger>
                <AccordionContent className="pb-5 leading-relaxed text-muted-foreground">{item.answer}</AccordionContent>
              </AccordionItem>
            </motion.div>
          ))}
        </Accordion>
      </Reveal>
    </section>
  )
}

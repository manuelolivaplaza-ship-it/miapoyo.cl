"use client"

import {
  ArrowRightIcon,
  ChatTextIcon,
  CheckIcon,
} from "@phosphor-icons/react"
import { m, type MotionValue, useMotionValue, useScroll, useTransform } from "motion/react"
import { MotionRoot } from "@/components/home/motion-root"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef } from "react"
import { CometCard } from "@rr-web/components/animation/comet-card"
import { CountUp } from "@rr-web/components/animation/count-up"
import { Spotlight } from "@rr-web/components/animation/spotlight"
import { templates } from "@rr-web/dialogs/resume/template/data"
import { showcaseEdit, showcaseResumeEdited } from "@/content/cv-creador"
import { useProfile } from "@/lib/alerts/use-profile"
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
    <m.div
      className={cn("absolute top-3 left-1/2", card.width)}
      style={{ zIndex: card.z, translateX: "-50%" }}
      initial={{ opacity: 0, y: 70 }}
      animate={{ opacity: 1, y: card.y }}
      transition={{ type: "spring", stiffness: 110, damping: 15, delay: card.delay }}
    >
      <m.div style={{ x, rotate }} className="will-change-transform">
        <Image
          src={meta.imageUrl}
          alt={`Vista previa de la plantilla ${meta.name} con un CV de ejemplo`}
          width={510}
          height={720}
          priority={card.id === "onyx"}
          sizes="12rem"
          className="h-auto w-full rounded-md bg-white shadow-[0_28px_50px_-22px_rgb(0_0_0/0.55)] ring-1 ring-black/10"
        />
      </m.div>
    </m.div>
  )
}

function HeroStack() {
  const ref = useRef<HTMLDivElement>(null)
  const open = useMotionValue(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const score = scoreResume(showcaseResumeEdited).value

  useEffect(() => {
    let cancelled = false
    let controls: { stop: () => void } | undefined
    void import("motion/react").then(({ animate }) => {
      if (!cancelled) controls = animate(open, 1, { type: "spring", stiffness: 70, damping: 14, delay: 0.35 })
    })
    return () => {
      cancelled = true
      controls?.stop()
    }
  }, [open])

  return (
    <div ref={ref} aria-hidden="true" className="relative mx-auto mt-8 h-[23rem] w-full max-w-[23rem] md:hidden">
      {stackCards.map((card) => (
        <StackCard key={card.id} card={card} open={open} scroll={scrollYProgress} />
      ))}

      <m.div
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
      </m.div>

      <m.div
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
      </m.div>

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
    <MotionRoot>
      <section
        aria-labelledby="curriculum-titulo"
        data-hero-wash
        className="relative flex w-full flex-col items-center overflow-hidden border-b bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,#F4F4F1_0%,#FFFFFF_75%)] pt-14 pb-14 sm:pt-20 sm:pb-20"
      >
        <Spotlight {...spotlight} />

        {/* Titular editorial arriba para impacto inmediato */}
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
          <m.div
            {...rise(0.04)}
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs"
          >
            <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
            <span>Creador, analizador y 14 plantillas · 100% gratis sin registro</span>
          </m.div>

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

          <m.div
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
          </m.div>

          <m.ul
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
          </m.ul>
        </div>

        {/* Celular: abanico animado de plantillas */}
        <HeroStack />

        {/* Tablet y escritorio: mesa de edición interactiva en vivo */}
        <m.div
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
        </m.div>
      </section>
    </MotionRoot>
  )
}

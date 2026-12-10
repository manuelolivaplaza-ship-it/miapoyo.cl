"use client"

// Panel derecho de /registro e /ingresar (solo escritorio). Muestra lo que la cuenta permite usar,
// con el mismo lenguaje visual de /curriculum: foco de luz, abanico de plantillas reales del editor
// que se inclina con el mouse y tarjetas flotantes del asistente, la revisión y las alertas.
// Todo se ajusta a la altura de la pantalla para que la página no tenga scroll.
import { BellRingingIcon, ChatCircleTextIcon, CheckIcon, FileTextIcon, ListChecksIcon } from "@phosphor-icons/react"
import { m, type MotionValue, useMotionValue, useTransform } from "motion/react"
import { MotionRoot } from "@/components/home/motion-root"
import Image from "next/image"
import { useEffect } from "react"
import { CometCard } from "@rr-web/components/animation/comet-card"
import { Spotlight } from "@rr-web/components/animation/spotlight"
import { templates } from "@rr-web/dialogs/resume/template/data"
import { cn } from "@/lib/utils"

// Foco de luz más intenso que en la portada: aquí va sobre fondo negro.
const spotlight = {
  gradientFirst: "radial-gradient(68.54% 68.72% at 55.02% 31.46%, hsla(0, 0%, 90%, .10) 0, hsla(0, 0%, 70%, .03) 50%, hsla(0, 0%, 50%, 0) 80%)",
  gradientSecond: "radial-gradient(50% 50% at 50% 50%, hsla(0, 0%, 90%, .07) 0, hsla(0, 0%, 70%, .02) 80%, transparent 100%)",
  gradientThird: "radial-gradient(50% 50% at 50% 50%, hsla(0, 0%, 90%, .05) 0, hsla(0, 0%, 50%, .02) 80%, transparent 100%)",
}

const fan = [
  { id: "chikorita", x: -58, rotate: -11, z: 10, delay: 0.25 },
  { id: "gengar", x: 58, rotate: 11, z: 10, delay: 0.35 },
  { id: "azurill", x: 0, rotate: 0, z: 20, delay: 0.1 },
] as const

function FanCard({ card, open }: { card: (typeof fan)[number]; open: MotionValue<number> }) {
  const x = useTransform(() => `${card.x * open.get()}%`)
  const rotate = useTransform(() => card.rotate * open.get())
  const meta = templates[card.id]
  return (
    <m.div
      className="absolute inset-y-0 left-1/2 aspect-[510/720] -translate-x-1/2"
      style={{ zIndex: card.z }}
      initial={{ opacity: 0, y: 70 }}
      animate={{ opacity: card.z === 20 ? 1 : 0.9, y: card.z === 20 ? 0 : 18 }}
      transition={{ type: "spring", stiffness: 110, damping: 16, delay: card.delay }}
    >
      <m.div style={{ x, rotate }} className="h-full will-change-transform">
        <Image
          src={meta.imageUrl}
          alt=""
          width={510}
          height={720}
          priority={card.z === 20}
          sizes="20rem"
          className="h-full w-auto rounded-md bg-white shadow-[0_40px_70px_-30px_rgb(0_0_0/0.9)] ring-1 ring-white/10"
        />
      </m.div>
    </m.div>
  )
}

function Chip({ className, delay, from, children }: { className: string; delay: number; from: "left" | "right"; children: React.ReactNode }) {
  return (
    <m.div
      className={cn("absolute z-30 rounded-xl border border-white/10 bg-neutral-900/85 p-3 text-left shadow-[0_24px_50px_-20px_rgb(0_0_0/0.9)] backdrop-blur", className)}
      initial={{ opacity: 0, x: from === "left" ? -24 : 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 140, damping: 16, delay }}
    >
      {children}
    </m.div>
  )
}

const copy = {
  register: {
    title: <>Todo para postular, <em className="text-neutral-400">en un solo lugar.</em></>,
    text: "Con tu cuenta guardas tu CV, tus conversaciones con el asistente y tus alertas de empleo.",
  },
  login: {
    title: <>Retoma donde <em className="text-neutral-400">quedaste.</em></>,
    text: "Tu CV, tus conversaciones y tus alertas te esperan tal como los dejaste.",
  },
}

const benefits = [
  { icon: BellRingingIcon, title: "Radar automático", detail: "Ofertas cruzadas con tu perfil e INE" },
  { icon: FileTextIcon, title: "Creador de CV", detail: "14 plantillas en PDF y Word" },
  { icon: ChatCircleTextIcon, title: "Entrevistas y datos", detail: "Práctica guiada por cargo" },
]

export function AuthShowcase({ mode }: { mode: "login" | "register" }) {
  const open = useMotionValue(0)
  const { title, text } = copy[mode]

  useEffect(() => {
    let cancelled = false
    let controls: { stop: () => void } | undefined
    void import("motion/react").then(({ animate }) => {
      if (!cancelled) controls = animate(open, 1, { type: "spring", stiffness: 70, damping: 14, delay: 0.5 })
    })
    return () => {
      cancelled = true
      controls?.stop()
    }
  }, [open])

  return (
    <MotionRoot>
      <aside
        aria-labelledby="auth-showcase-title"
        className="relative isolate hidden h-full min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100 lg:flex"
      >
        <Spotlight {...spotlight} />

        <m.div
          className="relative z-10 px-12 pt-[clamp(2rem,7vh,4.5rem)] xl:px-16"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <h2 id="auth-showcase-title" className="display max-w-xl text-[clamp(2.5rem,min(4.2vw,7vh),4.5rem)]">{title}</h2>
          <p className="mt-[clamp(0.75rem,1.8vh,1.25rem)] max-w-md text-[0.9375rem] leading-relaxed text-neutral-400">{text}</p>
        </m.div>

        {/* Abanico de plantillas: ocupa el alto que quede libre. */}
        <div aria-hidden="true" className="relative min-h-0 flex-1 px-12 py-[clamp(1.25rem,4vh,3rem)] xl:px-16">
          <CometCard glareOpacity={0} rotateDepth={7} translateDepth={8} scaleFactor={1.02} className="relative mx-auto h-full max-w-lg [&>div]:h-full">
            <div className="relative h-full">
              {fan.map((card) => <FanCard key={card.id} card={card} open={open} />)}

              <Chip from="left" delay={1.0} className="top-[12%] -left-2 w-52 xl:-left-6">
                <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold">
                  <ChatCircleTextIcon className="size-3.5" weight="fill" /> Asistente
                  <span className="ml-auto flex items-center gap-0.5 font-medium text-neutral-400"><CheckIcon className="size-3" weight="bold" /> Aplicado</span>
                </p>
                <p className="mt-1.5 text-[0.6875rem] leading-snug text-neutral-300">«Títulos en azul marino y una sola página»</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="size-3 rounded-full bg-[#1e3a8a] ring-1 ring-white/20" />
                  <span className="text-[0.625rem] text-neutral-400">Color principal · Tamaño 14 → 17 pt</span>
                </div>
              </Chip>

              <Chip from="right" delay={1.2} className="top-[40%] -right-2 w-48 xl:-right-6">
                <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold">
                  <BellRingingIcon className="size-3.5" weight="fill" /> Alerta de empleo
                </p>
                <p className="mt-1.5 text-xs font-medium">Analista de datos</p>
                <p className="text-[0.6875rem] text-neutral-400">Santiago · Calce alto con tu CV</p>
              </Chip>

              <Chip from="left" delay={1.4} className="bottom-[10%] left-[6%] w-44">
                <p className="flex items-center gap-1.5 text-[0.6875rem] text-neutral-400">
                  <ListChecksIcon className="size-3.5" /> Revisión MiApoyo
                </p>
                <p className="mt-0.5 text-sm tabular-nums"><strong className="text-xl font-bold">100</strong><span className="text-neutral-500"> / 100</span></p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                  <m.div className="h-full origin-left rounded-full bg-white" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, delay: 1.5, ease: "easeOut" }} />
                </div>
              </Chip>
            </div>
          </CometCard>
          <p className="absolute right-12 bottom-2 text-[0.625rem] text-neutral-600 xl:right-16">Ejemplo ilustrativo</p>
        </div>

        <ul className="relative z-10 grid grid-cols-3 border-t border-white/15 bg-neutral-950/90">
          {benefits.map(({ icon: Icon, title: name, detail }, index) => (
            <m.li
              key={name}
              className="flex items-start gap-3 px-5 py-[clamp(1rem,2.6vh,1.75rem)] not-last:border-r not-last:border-white/15 xl:px-8"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.2 + index * 0.06 }}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-white ring-1 ring-white/15">
                <Icon className="size-[1.125rem]" weight="regular" />
              </span>
              <span>
                <span className="block text-sm font-medium text-white">{name}</span>
                <span className="block text-xs leading-relaxed text-neutral-300">{detail}</span>
              </span>
            </m.li>
          ))}
        </ul>
      </aside>
    </MotionRoot>
  )
}

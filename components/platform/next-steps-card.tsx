"use client"

import { ArrowRightIcon, CheckIcon, MapPinIcon, PhoneIcon, UserRoundIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRef, useState, type ReactNode } from "react"
import type { RadarMatch } from "@/lib/jobs/radar"
import { cn } from "@/lib/utils"
import { CompanyMark, MatchRing } from "./offer-meta"

export type StepId = "perfil-niveles" | "cv" | "postulacion" | "entrevista"

export interface NextStep {
  id: StepId
  number: number
  title: string
  detail: string
  cta: string
  href: string
}

/**
 * Tarjeta alta y deslizable con los pasos que le faltan a la persona. Cada paso tiene de fondo una imagen
 * clara de lo que hay que hacer, el texto encima en un panel de vidrio y líneas grises abajo para cambiar de paso.
 * Sin pasos pendientes, muestra las mejores ofertas del día.
 */
export function NextStepsCard({
  steps,
  total,
  topPick,
  picks,
  roleLabel,
  regionLabel,
  onOpenMatch,
  className,
}: {
  steps: NextStep[]
  total: number
  topPick?: RadarMatch
  picks: RadarMatch[]
  roleLabel: string
  regionLabel: string
  onOpenMatch: (match: RadarMatch) => void
  className?: string
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const slideCount = steps.length > 0 ? steps.length : 1

  function goTo(i: number) {
    const track = trackRef.current
    if (!track) return
    track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" })
  }

  return (
    <section
      aria-roledescription="carrusel"
      aria-label={steps.length > 0 ? "Pasos que te faltan" : "Tus mejores opciones hoy"}
      className={cn(
        "relative aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] border border-black/[0.08] bg-white lg:rounded-[0.875rem] lg:border-black/[0.09]",
        className,
      )}
    >
      <div
        ref={trackRef}
        onScroll={(e) => {
          const el = e.currentTarget
          const next = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
          if (next !== index) setIndex(next)
        }}
        className="no-scrollbar absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {steps.length > 0 ? (
          steps.map((step, i) => (
            <div
              key={step.id}
              role="group"
              aria-roledescription="paso"
              aria-label={`${i + 1} de ${steps.length}`}
              className="relative h-full w-full shrink-0 snap-center snap-always"
            >
              <StepVisual id={step.id} topPick={topPick} roleLabel={roleLabel} regionLabel={regionLabel} />
              <Panel>
                <p className="text-[0.6875rem] font-semibold text-brand">
                  Paso {step.number} de {total}
                  <span className="font-medium text-muted-foreground">
                    {" "}
                    · {steps.length === 1 ? "te queda 1" : `te quedan ${steps.length}`}
                  </span>
                </p>
                <h2 className="display mt-1.5 text-[1.625rem] leading-[1.04] text-foreground sm:text-[1.875rem]">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-foreground/70">{step.detail}</p>
                <Link
                  href={step.href}
                  className="mt-3.5 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand/90"
                >
                  {step.cta}
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </Panel>
            </div>
          ))
        ) : (
          <div className="relative h-full w-full shrink-0">
            <Image src="/media/hero-home-mobile-end.webp" alt="" fill sizes="(min-width: 640px) 26rem, 100vw" className="object-cover object-[50%_80%]" />
            <Panel>
              <p className="text-[0.6875rem] font-semibold text-brand">Plan completo</p>
              <h2 className="display mt-1.5 text-[1.625rem] leading-[1.04] text-foreground">Tus mejores opciones hoy</h2>
              <ul className="mt-3 space-y-1.5">
                {picks.map((m) => (
                  <li key={m.offer.id}>
                    <button
                      type="button"
                      onClick={() => onOpenMatch(m)}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-black/[0.08] bg-white p-2 text-left transition-colors hover:bg-[#f4f4f3] lg:border-black/[0.09]"
                    >
                      <CompanyMark name={m.offer.company} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{m.offer.title}</span>
                        <span className="block truncate text-[0.6875rem] text-muted-foreground">{m.offer.company}</span>
                      </span>
                      <MatchRing score={m.score} size={36} />
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )}
      </div>

      {/* Líneas grises: muestran cuántos pasos quedan y permiten saltar entre ellos */}
      {slideCount > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center gap-1.5 px-6 pb-3">
          {Array.from({ length: slideCount }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Ver paso ${i + 1} de ${slideCount}`}
              aria-current={i === index ? "step" : undefined}
              className="pointer-events-auto flex h-6 max-w-12 flex-1 items-center"
            >
              <span
                className={cn(
                  "block h-1 w-full rounded-full transition-colors duration-300",
                  i === index ? "bg-foreground" : "bg-black/20",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/** Panel de vidrio claro con el texto del paso, sobre la mitad inferior de la imagen. */
function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-x-3 bottom-9 sm:inset-x-4">
      <div className="glass glass-dense rounded-[1.25rem] p-4 sm:p-5">{children}</div>
    </div>
  )
}

const STAGE = "absolute inset-0 overflow-hidden bg-[radial-gradient(130%_85%_at_50%_0%,#ffffff_0%,#f3f3f1_55%,#e8e8e5_100%)]"
const SHEET =
  "rounded-2xl border border-black/[0.07] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.05),0_28px_56px_-28px_rgb(0_0_0/0.35)]"

/** Imagen de fondo de cada paso: una toma limpia de la pantalla o el documento con el que se trabaja. */
function StepVisual({
  id,
  topPick,
  roleLabel,
  regionLabel,
}: {
  id: StepId
  topPick?: RadarMatch
  roleLabel: string
  regionLabel: string
}) {
  if (id === "cv") {
    return (
      <div aria-hidden="true" className={STAGE}>
        <div className="absolute top-[9%] left-[9%] w-[50%] -rotate-[7deg] overflow-hidden rounded-md border border-black/[0.08] opacity-90 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.3)]">
          <Image src="/templates/jpg/lapras.jpg" alt="" width={510} height={721} sizes="14rem" className="h-auto w-full" />
        </div>
        <div className="absolute top-[5%] right-[8%] w-[56%] rotate-[4deg] overflow-hidden rounded-md border border-black/[0.08] shadow-[0_1px_2px_rgb(0_0_0/0.06),0_36px_64px_-28px_rgb(0_0_0/0.45)]">
          <Image src="/templates/jpg/pikachu.jpg" alt="" width={510} height={721} sizes="15rem" className="h-auto w-full" />
        </div>
      </div>
    )
  }

  if (id === "postulacion") {
    return (
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[#efefec]">
        <Image
          src="/media/hero-home-mobile-end.webp"
          alt=""
          fill
          sizes="(min-width: 640px) 26rem, 100vw"
          className="object-cover object-[50%_72%]"
        />
        <div className={cn(SHEET, "absolute top-[11%] left-1/2 w-[74%] -translate-x-1/2 p-3.5")}>
          <div className="flex items-center gap-3">
            <CompanyMark name={topPick?.offer.company ?? "Empresa"} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.6875rem] text-muted-foreground">{topPick?.offer.company ?? "Empresa verificada"}</p>
              <p className="truncate text-[0.8125rem] font-semibold">{topPick?.offer.title ?? roleLabel}</p>
            </div>
            <MatchRing score={topPick?.score ?? 85} size={38} />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5">
            <span className="text-[0.6875rem] text-muted-foreground">Calza con tu búsqueda</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-[0.6875rem] font-semibold text-white">
              Postular
              <ArrowRightIcon className="size-3" />
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (id === "entrevista") {
    return (
      <div aria-hidden="true" className={STAGE}>
        <div className={cn(SHEET, "absolute top-[5%] left-1/2 w-[80%] -translate-x-1/2 overflow-hidden")}>
          <div className="flex items-center justify-between border-b border-black/[0.06] px-3.5 py-2.5">
            <p className="truncate text-[0.6875rem] font-semibold">Entrevista · {roleLabel}</p>
            <span className="text-[0.625rem] text-muted-foreground tabular-nums">Pregunta 2 de 6</span>
          </div>
          <div className="space-y-2 p-3 text-[0.75rem] leading-snug">
            <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-[#f1f1ef] px-3 py-2">
              ¿Qué problema resolviste en tu último trabajo?
            </p>
            <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3 py-2 text-white">
              Automaticé un reporte y ahorré 4 horas por semana.
            </p>
            <div className="flex items-center gap-1.5 pt-0.5 text-[0.6875rem]">
              <CheckIcon className="size-3.5 text-brand" />
              <span className="font-medium">Concreta y con cifras</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Perfil: la ficha que se está llenando, con el dato que falta marcado
  return (
    <div aria-hidden="true" className={STAGE}>
      <div className={cn(SHEET, "absolute top-[11%] left-1/2 w-[70%] -translate-x-[44%] rotate-[4deg] opacity-60")}>
        <div className="h-24" />
      </div>
      <div className={cn(SHEET, "absolute top-[7%] left-1/2 w-[74%] -translate-x-1/2 p-4")}>
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-[#f1f1ef]">
            <UserRoundIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="display truncate text-[1.125rem] leading-tight">Tu nombre</p>
            <p className="truncate text-[0.6875rem] text-muted-foreground">{roleLabel}</p>
          </div>
        </div>
        <div className="mt-3.5 divide-y divide-black/[0.06] text-[0.6875rem]">
          <div className="flex items-center justify-between py-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <PhoneIcon className="size-3" /> Celular
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-brand">
              <span className="inline-block h-3 w-px animate-pulse bg-brand motion-reduce:animate-none" />
              Agregar
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <MapPinIcon className="size-3" /> Región
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              {regionLabel}
              <CheckIcon className="size-3 text-brand" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

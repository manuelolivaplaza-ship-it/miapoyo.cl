"use client"

import { ArrowRightIcon, ArrowUpRightIcon, BookmarkCheckIcon, BookmarkIcon, CheckIcon, PencilIcon, PlusIcon } from "lucide-react"
import Link from "next/link"
import { formatCLP } from "@/lib/format"
import type { RadarMatch } from "@/lib/jobs/radar"
import { modalityLabels } from "@/lib/jobs/types"
import { cn } from "@/lib/utils"
import { CompanyMark, MatchRing, OfferFlags, matchReason, offerPay } from "./offer-meta"

// Resumen en el celular: una sola columna pensada para el pulgar, en este orden de lectura:
// 1. saludo y qué se busca, 2. el siguiente paso (la única tarjeta oscura), 3. cifras de la búsqueda,
// 4. ofertas del día, 5. sueldo de referencia y 6. lo que más piden los avisos.
// Todo son tarjetas blancas sin borde sobre fondo gris cálido, con un mismo estilo de encabezado.
// Desde sm en adelante se usa el diseño de command-center.tsx.

const CARD = "rounded-[1.5rem] bg-white shadow-[0_1px_2px_rgb(16_24_40/0.04)]"

/** Encabezado común de cada bloque: título a la izquierda y un enlace opcional a la derecha. */
export function MobileSectionTitle({ id, title, action }: { id: string; title: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
      <h2 id={id} className="text-[17px] font-medium tracking-[-0.01em] text-foreground">
        {title}
      </h2>
      {action && (
        <Link href={action.href} className="inline-flex min-h-10 shrink-0 items-center gap-1 text-[13px] text-muted-foreground">
          {action.label}
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}

export function MobileGreeting({ firstName, roleLabel, placeLabel }: { firstName?: string; roleLabel: string; placeLabel: string }) {
  return (
    // pr-14: deja libre el botón de perfil fijo arriba a la derecha.
    <header className="pr-14 sm:hidden">
      <h1 className="text-[1.75rem] leading-tight font-medium tracking-[-0.02em] text-foreground">
        {firstName ? `Hola, ${firstName}` : "Tu resumen"}
      </h1>
      <Link
        href="/app/empleos?vista=preferencias"
        className="mt-2 inline-flex min-h-10 max-w-full items-center gap-2 rounded-full bg-white px-3.5 text-[13px] text-muted-foreground shadow-[0_1px_2px_rgb(16_24_40/0.05)]"
      >
        <span className="truncate">
          Buscas <span className="font-medium text-foreground">{roleLabel}</span> · {placeLabel}
        </span>
        <PencilIcon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only">Editar búsqueda</span>
      </Link>
    </header>
  )
}

export interface MobilePlanStep {
  id: string
  title: string
  detail: string
  cta: string
  href: string
  done: boolean
}

/** El siguiente paso del plan: la tarjeta protagonista (oscura), con el avance de los cuatro pasos. */
export function MobileNextStep({ steps }: { steps: MobilePlanStep[] }) {
  const current = steps.find((s) => !s.done)
  if (!current) return null
  const done = steps.filter((s) => s.done).length
  const later = steps.filter((s) => !s.done && s.id !== current.id)
  return (
    <section aria-labelledby="siguiente-paso" className="rounded-[1.75rem] bg-[#181716] p-5 text-white sm:hidden">
      <div className="flex items-center justify-between gap-3 text-[12px] text-white/55">
        <p>Tu siguiente paso</p>
        <p className="tabular-nums">
          {done} de {steps.length} {done === 1 ? "listo" : "listos"}
        </p>
      </div>
      <div className="mt-2.5 flex gap-1" aria-hidden="true">
        {steps.map((s) => (
          <span
            key={s.id}
            className={cn("h-1 flex-1 rounded-full", s.done ? "bg-white" : s.id === current.id ? "bg-white/45" : "bg-white/12")}
          />
        ))}
      </div>
      <h2 id="siguiente-paso" className="mt-5 text-[1.5rem] leading-[1.15] font-medium tracking-[-0.02em]">
        {current.title}
      </h2>
      <p className="mt-2 text-[14px] leading-relaxed text-white/65">{current.detail}</p>
      <Link
        href={current.href}
        className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-5 text-sm font-medium text-[#181716] transition-transform active:scale-[0.97]"
      >
        {current.cta}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
      {later.length > 0 && (
        <p className="mt-5 border-t border-white/10 pt-3.5 text-[12px] leading-relaxed text-white/50">
          Después: {later.map((s) => s.title.charAt(0).toLowerCase() + s.title.slice(1)).join(" · ")}
        </p>
      )}
    </section>
  )
}

interface Stat {
  value: number | undefined
  label: string
  href: string
}

/** Tres cifras de la búsqueda en una sola tarjeta y, si hay postulaciones, su reparto por etapa. */
export function MobileSearchStats({
  stats,
  pipeline,
}: {
  stats: Stat[]
  pipeline: { label: string; value: number; color: string }[]
}) {
  const tracked = pipeline.reduce((sum, s) => sum + s.value, 0)
  return (
    <section aria-labelledby="cifras-busqueda" className="sm:hidden">
      <MobileSectionTitle id="cifras-busqueda" title="Tu búsqueda hoy" />
      <div className={CARD}>
        <ul className="grid grid-cols-3 divide-x divide-black/[0.06] py-1">
          {stats.map((s) => (
            <li key={s.label}>
              <Link href={s.href} className="flex min-h-[5.25rem] flex-col justify-center px-4 py-3 transition-opacity active:opacity-60">
                <span className="text-[1.75rem] leading-none font-medium tracking-[-0.02em] tabular-nums">{s.value ?? "–"}</span>
                <span className="mt-1.5 text-[12px] leading-tight text-muted-foreground">{s.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        {tracked > 0 && (
          <Link href="/app/empleos?vista=tablero" className="block border-t border-black/[0.06] px-4 py-3.5">
            <span className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
              <span>Tus postulaciones por etapa</span>
              <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
            </span>
            <span className="mt-2.5 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {pipeline
                .filter((s) => s.value > 0)
                .map((s) => (
                  <span key={s.label} className="h-full" style={{ flexGrow: s.value, backgroundColor: s.color }} />
                ))}
            </span>
            <span className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
              {pipeline.map((s) => (
                <span key={s.label} className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                  {s.label} <span className="font-medium tabular-nums">{s.value}</span>
                </span>
              ))}
            </span>
          </Link>
        )}
      </div>
    </section>
  )
}

/** Ofertas del día: una tarjeta por aviso. «Postular» va en gris suave para no competir con el siguiente paso. */
export function MobileOfferList({
  matches,
  savedIds,
  totalCount,
  onSave,
  onApply,
}: {
  matches: RadarMatch[]
  savedIds: Set<string>
  totalCount: number
  onSave: (match: RadarMatch) => void
  onApply: (match: RadarMatch) => void
}) {
  return (
    <div className="sm:hidden">
      <ul className="space-y-2.5">
        {matches.slice(0, 3).map((match) => {
          const { offer } = match
          const pay = offerPay(match)
          const saved = savedIds.has(offer.id)
          const paid = pay.foreign || Boolean(offer.salary)
          const hasFlags = Boolean(offer.isInternationalRemote || offer.seniority === "avanzada" || offer.noExperience || offer.firstJob)
          return (
            <li key={offer.id} className={cn(CARD, "p-4")}>
              <div className="flex items-start gap-3">
                <CompanyMark name={offer.company} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] text-muted-foreground">
                    <span className="font-medium text-foreground">{offer.company || "Empresa verificada"}</span>
                    {" · "}
                    <span className={match.isFresh ? "font-medium text-foreground" : undefined}>{match.freshnessLabel}</span>
                    {offer.modality ? ` · ${modalityLabels[offer.modality]}` : ""}
                  </p>
                  <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-snug font-medium text-foreground">{offer.title}</h3>
                  <p className="mt-1 line-clamp-1 text-[12px] text-muted-foreground">
                    <CheckIcon className="mr-1 inline size-3 -translate-y-px text-foreground" aria-hidden="true" />
                    {matchReason(match)}
                  </p>
                  {hasFlags && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <OfferFlags match={match} />
                    </div>
                  )}
                </div>
                <MatchRing score={match.score} size={42} />
              </div>
              <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-black/[0.05] pt-3">
                <p className={cn("min-w-0 truncate text-[13px]", paid ? "font-medium text-foreground" : "text-muted-foreground")}>
                  {paid ? pay.primary : "Sin sueldo publicado"}
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSave(match)}
                    aria-label={saved ? `${offer.title}: guardada en tu tablero` : `Guardar ${offer.title}`}
                    aria-pressed={saved}
                    className="grid size-11 place-items-center rounded-full bg-[#f4f4f3] transition-transform active:scale-[0.94]"
                  >
                    {saved ? (
                      <BookmarkCheckIcon className="size-4 text-foreground" aria-hidden="true" />
                    ) : (
                      <BookmarkIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onApply(match)}
                    className="inline-flex min-h-11 items-center rounded-full bg-[#f4f4f3] px-5 text-sm font-medium text-foreground transition-transform active:scale-[0.97]"
                  >
                    Postular
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <Link
        href="/app/empleos"
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.05)]"
      >
        {totalCount > 3 ? `Ver las ${totalCount} ofertas de tu radar` : "Ver todas las ofertas"}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </div>
  )
}

/** Sueldo de referencia del cargo, con la frase que explica el rango en vez de solo dos cifras. */
export function MobileSalaryCard({
  roleLabel,
  median,
  p25,
  p75,
  scope,
  href,
}: {
  roleLabel: string
  median: number
  p25: number
  p75: number
  scope: string
  href: string
}) {
  const pos = Math.min(88, Math.max(12, 12 + ((median - p25) / Math.max(1, p75 - p25)) * 76))
  return (
    <section aria-labelledby="sueldo-movil" className="sm:hidden">
      <MobileSectionTitle id="sueldo-movil" title="Cuánto se gana" />
      <Link href={href} className={cn(CARD, "block p-5")}>
        <span className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
          <span className="truncate">
            {roleLabel} · {scope}
          </span>
          <ArrowUpRightIcon className="size-4 shrink-0" aria-hidden="true" />
        </span>
        <span className="mt-1.5 block text-[1.625rem] leading-tight font-medium tracking-[-0.02em] tabular-nums">
          {formatCLP(median)}
          <span className="ml-1.5 text-[13px] font-normal tracking-normal text-muted-foreground">líquido al mes</span>
        </span>
        <span className="relative mt-4 block h-2 rounded-full bg-black/[0.06]" aria-hidden="true">
          <span className="absolute inset-y-0 right-[12%] left-[12%] rounded-full bg-black/[0.14]" />
          <span className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-full bg-[#181716]" style={{ left: `${pos}%` }} />
        </span>
        <span className="mt-3 block text-[13px] leading-relaxed text-muted-foreground">
          La mitad de las personas gana entre{" "}
          <span className="font-medium text-foreground tabular-nums">{formatCLP(p25)}</span> y{" "}
          <span className="font-medium text-foreground tabular-nums">{formatCLP(p75)}</span>. Dato INE.
        </span>
      </Link>
    </section>
  )
}

/** Herramientas que más piden los avisos cercanos y no están en el perfil: se suman con un toque. */
export function MobileSkillGap({
  skills,
  adding,
  onAdd,
}: {
  skills: { label: string; count: number }[]
  adding: string | null
  onAdd: (skill: string) => void
}) {
  if (skills.length === 0) return null
  return (
    <section aria-labelledby="brecha-movil" className="sm:hidden">
      <MobileSectionTitle id="brecha-movil" title="Lo que más piden" />
      <div className={cn(CARD, "p-5")}>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          <span className="text-foreground">Estas herramientas no están en tu perfil.</span> Toca las que ya manejas y sube tu calce.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {skills.slice(0, 8).map(({ label, count }) => (
            <li key={label}>
              <button
                type="button"
                disabled={adding === label}
                onClick={() => onAdd(label)}
                aria-label={`Agregar ${label} a mis habilidades (${count} ${count === 1 ? "aviso" : "avisos"})`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#f4f4f3] px-3.5 text-sm font-medium transition-transform active:scale-[0.96] disabled:opacity-60"
              >
                <PlusIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {label}
                <span className="text-[12px] font-normal text-muted-foreground tabular-nums">{count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

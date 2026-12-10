"use client"

import { ArrowRightIcon, ArrowUpRightIcon, BookmarkCheckIcon, BookmarkIcon, CheckIcon, PencilIcon, PlusIcon } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { formatCLP } from "@/lib/format"
import type { RadarMatch } from "@/lib/jobs/radar"
import { modalityLabels } from "@/lib/jobs/types"
import { cn } from "@/lib/utils"
import { CompanyMark, MatchRing, OfferFlags, matchReason, offerPay } from "./offer-meta"

// Resumen en el celular: una sola columna pensada para el pulgar. Saludo y búsqueda arriba, tres cifras
// que se tocan, el siguiente paso del plan, las ofertas del día en lista plana y lo que más piden los avisos.
// Desde sm en adelante se usa el diseño de command-center.tsx.

interface Stat {
  value: number | undefined
  label: string
  href: string
  tone: string
}

export function MobileSummaryHeader({
  firstName,
  roleLabel,
  placeLabel,
  stats,
  salary,
  pipeline,
}: {
  firstName?: string
  roleLabel: string
  placeLabel: string
  stats: Stat[]
  salary: { median: number; p25: number; p75: number; scope: string; href: string } | null
  pipeline: { label: string; value: number; color: string }[]
}) {
  const tracked = pipeline.reduce((sum, s) => sum + s.value, 0)
  return (
    <section aria-labelledby="resumen-movil" className="sm:hidden">
      {/* Sin título grande: la primera fila ya dice qué se busca y dónde (y se edita con un toque). */}
      <h1 id="resumen-movil" className="sr-only">
        {firstName ? `Hola, ${firstName}. Resumen de tu búsqueda` : "Resumen de tu búsqueda"}
      </h1>
      <Link
        href="/app/empleos?vista=preferencias"
        className="inline-flex min-h-11 max-w-[calc(100%-3.5rem)] items-center gap-2 text-sm text-muted-foreground"
      >
        <span className="truncate">
          <span className="font-medium text-foreground">{roleLabel}</span> · {placeLabel}
        </span>
        <PencilIcon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only">Editar búsqueda</span>
      </Link>

      <ul className="mt-3 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <li key={s.label}>
            <Link
              href={s.href}
              className="flex min-h-[5.75rem] flex-col justify-between rounded-2xl p-3 transition-transform active:scale-[0.97]"
              style={{ backgroundColor: s.tone }}
            >
              <span className="text-[1.875rem] leading-none font-semibold tracking-tight tabular-nums">{s.value ?? "–"}</span>
              <span className="text-xs leading-tight text-foreground/70">{s.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      {(salary || tracked > 0) && (
        <div className="mt-2 divide-y divide-black/[0.06] rounded-2xl bg-[#f5f5f3] px-4">
          {salary && (
            <Link href={salary.href} className="block py-3.5">
              <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Sueldo de referencia · {salary.scope}</span>
                <ArrowUpRightIcon className="size-4 shrink-0" aria-hidden="true" />
              </span>
              <span className="mt-1 block text-xl font-semibold tracking-tight tabular-nums">
                {formatCLP(salary.median)}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">líquido al mes</span>
              </span>
              <span className="relative mt-3 block h-1.5 rounded-full bg-black/[0.08]" aria-hidden="true">
                <span className="absolute inset-y-0 right-1/4 left-1/4 rounded-full bg-black/25" />
                <span className="absolute -top-1 left-1/2 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-brand" />
              </span>
              <span className="mt-1.5 flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                <span>{formatCLP(salary.p25)}</span>
                <span>{formatCLP(salary.p75)}</span>
              </span>
            </Link>
          )}
          {tracked > 0 && (
            <Link href="/app/empleos?vista=tablero" className="block py-3.5">
              <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Tus postulaciones</span>
                <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
              </span>
              <span className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                {pipeline
                  .filter((s) => s.value > 0)
                  .map((s) => (
                    <span key={s.label} className="h-full" style={{ flexGrow: s.value, backgroundColor: s.color }} />
                  ))}
              </span>
              <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                {pipeline.map((s) => (
                  <span key={s.label} className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                    {s.label} <span className="font-semibold tabular-nums">{s.value}</span>
                  </span>
                ))}
              </span>
            </Link>
          )}
        </div>
      )}
    </section>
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

/** El siguiente paso del plan en vidrio claro (como el resto de la plataforma), con el avance de los cuatro pasos arriba. */
export function MobileNextStep({ steps }: { steps: MobilePlanStep[] }) {
  const current = steps.find((s) => !s.done)
  if (!current) return null
  const done = steps.filter((s) => s.done).length
  const later = steps.filter((s) => !s.done && s.id !== current.id)
  return (
    <section aria-labelledby="siguiente-paso" className="glass glass-dense rounded-[1.5rem] bg-[radial-gradient(120%_90%_at_100%_0%,#fff0e3_0%,transparent_55%),radial-gradient(110%_90%_at_0%_100%,#e9edf2_0%,transparent_60%)] p-5 text-foreground sm:hidden"
    >
      <p className="text-xs font-medium text-muted-foreground">
        Tu plan · {done} de {steps.length} {done === 1 ? "listo" : "listos"}
      </p>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {steps.map((s) => (
          <span
            key={s.id}
            className={cn(
              "h-1 flex-1 rounded-full",
              s.done ? "bg-foreground" : s.id === current.id ? "bg-foreground/45" : "bg-black/10",
            )}
          />
        ))}
      </div>
      <h2 id="siguiente-paso" className="display mt-4 text-[1.875rem] leading-[1.02]">
        {current.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-foreground/70">{current.detail}</p>
      <Link
        href={current.href}
        className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-foreground px-5 text-sm font-semibold text-background transition-transform active:scale-[0.97]"
      >
        {current.cta}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
      {later.length > 0 && (
        <p className="mt-4 border-t border-black/[0.07] pt-3 text-xs leading-relaxed text-muted-foreground">
          Después: {later.map((s) => s.title.charAt(0).toLowerCase() + s.title.slice(1)).join(" · ")}
        </p>
      )}
    </section>
  )
}

/** Ofertas del día en lista plana: sin cajas, una fila por aviso, con guardar y postular al alcance del pulgar. */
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
      <ul className="divide-y divide-black/[0.07] border-y border-black/[0.07]">
        {matches.slice(0, 5).map((match) => {
          const { offer } = match
          const pay = offerPay(match)
          const saved = savedIds.has(offer.id)
          const paid = pay.foreign || Boolean(offer.salary)
          const hasFlags = Boolean(offer.isInternationalRemote || offer.seniority === "avanzada" || offer.noExperience || offer.firstJob)
          return (
            <li key={offer.id} className="py-4">
              <div className="flex items-start gap-3">
                <CompanyMark name={offer.company} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{offer.company || "Empresa verificada"}</span>
                    {" · "}
                    <span className={match.isFresh ? "font-medium text-foreground" : undefined}>{match.freshnessLabel}</span>
                    {offer.modality ? ` · ${modalityLabels[offer.modality]}` : ""}
                  </p>
                  <h3 className="mt-0.5 line-clamp-2 text-[0.9375rem] leading-snug font-semibold text-foreground">{offer.title}</h3>
                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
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
              <div className="mt-3 flex items-center justify-between gap-3 pl-12">
                <p className={cn("min-w-0 text-xs", paid ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {paid ? pay.primary : "Sin sueldo publicado"}
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSave(match)}
                    aria-label={saved ? `${offer.title}: guardada en tu tablero` : `Guardar ${offer.title}`}
                    aria-pressed={saved}
                    className="grid size-11 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-transform active:scale-[0.94]"
                  >
                    {saved ? (
                      <BookmarkCheckIcon className="size-4 text-foreground" aria-hidden="true" />
                    ) : (
                      <BookmarkIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                  <Button type="button" onClick={() => onApply(match)} className="min-h-11 rounded-full px-5 text-sm">
                    Postular
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <Link href="/app/empleos" className="app-pill mt-4 min-h-12 w-full justify-center text-sm">
        {totalCount > 5 ? `Ver las ${totalCount} ofertas de tu radar` : "Ver todas las ofertas"}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </div>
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
    <section aria-labelledby="brecha-movil" className="rounded-[1.5rem] bg-[#f5f5f3] p-5 sm:hidden">
      <h2 id="brecha-movil" className="text-base font-semibold text-foreground">
        Lo que más piden estos avisos
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        No están en tu perfil. Toca las que ya manejas y sube tu calce.
      </p>
      <ul className="mt-3.5 flex flex-wrap gap-2">
        {skills.slice(0, 8).map(({ label, count }) => (
          <li key={label}>
            <button
              type="button"
              disabled={adding === label}
              onClick={() => onAdd(label)}
              aria-label={`Agregar ${label} a mis habilidades (${count} ${count === 1 ? "aviso" : "avisos"})`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-medium shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] transition-transform active:scale-[0.96] disabled:opacity-60"
            >
              <PlusIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              {label}
              <span className="text-xs font-normal text-muted-foreground tabular-nums">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

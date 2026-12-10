"use client"

import {
  AlertTriangleIcon, ArrowRightIcon, ArrowUpRightIcon, CheckIcon, CircleDashedIcon, CopyIcon, FileTextIcon,
  ChevronDownIcon, MessagesSquareIcon, MinusIcon, PenLineIcon, SparklesIcon, XIcon,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { MatchRing } from "@/components/platform/offer-meta"
import {
  salaryVerdict, type BestOfferItem, type BestOffers, type OfferAnalysis, type SalaryCheck, type SalaryRange, type ToolId,
} from "@/lib/assistant/cards"
import { formatCLP } from "@/lib/format"
import { cn } from "@/lib/utils"
import { TOOL_META } from "./chat-tool-panel"

const shell = "overflow-hidden rounded-[1.5rem] border border-foreground bg-white text-[0.9375rem] leading-relaxed text-foreground"
const primaryButton =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
const secondaryButton =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-black/15 bg-white px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground disabled:opacity-50"

function SectionTitle({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h3 className="mb-2.5 flex items-center gap-2 text-[0.8125rem] font-semibold text-foreground">
      {children}
      {count !== undefined && <span className="font-normal text-muted-foreground tabular-nums">{count}</span>}
    </h3>
  )
}

/** Barra del rango del INE con la mediana marcada y, si hay, el monto ofrecido. */
export function SalaryBar({ range, offer }: { range: SalaryRange; offer?: number | null }) {
  const values = [range.p10, range.p25, range.p50, range.p75, range.p90, offer ?? null].filter(
    (v): v is number => typeof v === "number",
  )
  const lo = Math.min(...values) * 0.94
  const hi = Math.max(...values) * 1.04
  const pos = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`
  return (
    <div>
      <div className="relative h-10" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#ededeb]" />
        {range.p25 !== null && range.p75 !== null && (
          <div
            className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-black/25"
            style={{ left: pos(range.p25), width: `calc(${pos(range.p75)} - ${pos(range.p25)})` }}
          />
        )}
        {range.p50 !== null && (
          <div className="absolute top-1/2 h-5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground" style={{ left: pos(range.p50) }} />
        )}
        {offer ? (
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: pos(offer) }}>
            <span className="block size-4 rounded-full border-[3px] border-white bg-brand-bright shadow-[0_0_0_1px_rgb(24_144_255/0.6),0_4px_10px_-2px_rgb(0_0_0/0.35)]" />
          </div>
        ) : null}
      </div>
      <dl className="mt-1 grid grid-cols-3 gap-2 text-xs">
        {(
          [
            ["25% gana menos de", range.p25],
            ["Mediana", range.p50],
            ["25% gana más de", range.p75],
          ] as const
        ).map(([label, v], i) => (
          <div key={label} className={cn(i === 1 && "text-center", i === 2 && "text-right")}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("font-semibold tabular-nums", i === 1 && "text-foreground")}>{v === null ? "Sin dato" : formatCLP(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function SourceFoot({ range }: { range: SalaryRange }) {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      Grupo {range.grupo} · {range.alcance}. {range.fuente}, {range.periodo}.{" "}
      <Link href={range.pagina} className="font-medium text-foreground underline decoration-black/25 underline-offset-2 hover:decoration-foreground">
        Ver ficha
      </Link>
      {" · "}
      <a
        href={range.fuenteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-foreground underline decoration-black/25 underline-offset-2 hover:decoration-foreground"
      >
        Fuente oficial
        <span className="sr-only"> (abre en una pestaña nueva)</span>
      </a>
    </p>
  )
}

const STATE_UI = {
  cumple: { icon: CheckIcon, label: "Cumples", cls: "bg-foreground text-white" },
  parcial: { icon: MinusIcon, label: "Parcial", cls: "border border-foreground bg-white text-foreground" },
  falta: { icon: XIcon, label: "Te falta", cls: "border border-dashed border-black/40 bg-white text-foreground/70" },
  sin_dato: { icon: CircleDashedIcon, label: "Sin dato en tu perfil", cls: "bg-[#f1f1ef] text-muted-foreground" },
} as const

export function OfferAnalysisCard({
  data,
  busy,
  onPractice,
  onLetter,
}: {
  data: OfferAnalysis
  busy: boolean
  onPractice: () => void
  onLetter: () => void
}) {
  const [showAllQuestions, setShowAllQuestions] = useState(false)
  const counts = data.requisitos.reduce(
    (acc, r) => ({ ...acc, [r.estado]: (acc[r.estado] ?? 0) + 1 }),
    {} as Partial<Record<keyof typeof STATE_UI, number>>,
  )
  const meta = [data.modalidad, data.jornada].filter(Boolean)
  const questions = showAllQuestions ? data.preguntas : data.preguntas.slice(0, 3)

  return (
    <article className={shell} aria-label={`Análisis del aviso ${data.titulo}`}>
      {/* Encabezado: el aviso y el calce */}
      <div className="flex items-start gap-4 border-b border-black/[0.08] p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">Análisis del aviso</p>
          <h3 className="display mt-1 text-[1.5rem] leading-[1.08] sm:text-[1.75rem]">{data.titulo}</h3>
          {(data.empresa || meta.length > 0) && (
            <p className="mt-1 text-[0.8125rem] text-muted-foreground">{[data.empresa, ...meta].filter(Boolean).join(" · ")}</p>
          )}
          {data.resumen && <p className="mt-2.5 text-sm leading-relaxed text-foreground/80">{data.resumen}</p>}
        </div>
        {data.puntaje !== null && (
          <div className="flex shrink-0 flex-col items-center gap-1">
            <MatchRing score={data.puntaje} size={64} />
            <span className="text-[0.6875rem] font-medium text-muted-foreground">calce</span>
          </div>
        )}
      </div>

      <div className="space-y-6 p-4 sm:p-5">
        {/* Requisitos uno por uno */}
        {data.requisitos.length > 0 && (
          <section>
            <SectionTitle count={data.requisitos.length}>Requisitos</SectionTitle>
            <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
              {(Object.keys(STATE_UI) as (keyof typeof STATE_UI)[])
                .filter((k) => counts[k])
                .map((k) => (
                  <span key={k} className="inline-flex items-center gap-1 rounded-full border border-black/10 px-2.5 py-1 font-medium">
                    {STATE_UI[k].label} <span className="text-muted-foreground tabular-nums">{counts[k]}</span>
                  </span>
                ))}
            </div>
            <ul className="divide-y divide-black/[0.07] rounded-2xl border border-black/10">
              {data.requisitos.map((r, i) => {
                const ui = STATE_UI[r.estado]
                const Icon = ui.icon
                return (
                  <li key={i} className="flex gap-3 px-3.5 py-3">
                    <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", ui.cls)} title={ui.label}>
                      <Icon className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">{ui.label}:</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug">
                        {r.texto}
                        {r.tipo === "excluyente" && (
                          <span className="ml-1.5 inline-flex -translate-y-px rounded-full border border-foreground px-1.5 py-px align-middle text-[0.625rem] font-semibold uppercase">
                            Excluyente
                          </span>
                        )}
                      </p>
                      {r.nota && <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">{r.nota}</p>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {(data.fortalezas.length > 0 || data.brechas.length > 0) && (
          <div className="grid gap-5 sm:grid-cols-2">
            {data.fortalezas.length > 0 && (
              <section>
                <SectionTitle>Destaca esto</SectionTitle>
                <ul className="space-y-2 text-sm">
                  {data.fortalezas.map((f, i) => (
                    <li key={i} className="flex gap-2">
                      <CheckIcon className="mt-1 size-3.5 shrink-0" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.brechas.length > 0 && (
              <section>
                <SectionTitle>Cómo cerrar brechas</SectionTitle>
                <ul className="space-y-2.5 text-sm">
                  {data.brechas.map((b, i) => (
                    <li key={i}>
                      <p className="font-semibold">{b.tema}</p>
                      <p className="text-[0.8125rem] leading-snug text-muted-foreground">{b.accion}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {data.sueldo && (
          <section>
            <SectionTitle>
              Sueldo de referencia
              {data.sueldoOfrecido ? (
                <span className="font-normal text-muted-foreground">
                  · el aviso ofrece <span className="font-semibold text-foreground">{formatCLP(data.sueldoOfrecido)}</span>
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">· el aviso no informa sueldo</span>
              )}
            </SectionTitle>
            <SalaryBar range={data.sueldo} offer={data.sueldoOfrecido} />
            <div className="mt-2">
              <SourceFoot range={data.sueldo} />
            </div>
          </section>
        )}

        {data.alertas.length > 0 && (
          <section className="rounded-2xl border border-dashed border-black/30 p-3.5">
            <SectionTitle>
              <AlertTriangleIcon className="size-4" aria-hidden="true" />
              Revisa antes de postular
            </SectionTitle>
            <ul className="space-y-1.5 text-sm">
              {data.alertas.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>
        )}

        {data.preguntas.length > 0 && (
          <section>
            <SectionTitle count={data.preguntas.length}>Te pueden preguntar</SectionTitle>
            <ol className="space-y-2 text-sm">
              {questions.map((q, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f1f1ef] text-xs font-semibold tabular-nums">{i + 1}</span>
                  <span className="pt-0.5">{q}</span>
                </li>
              ))}
            </ol>
            {data.preguntas.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllQuestions((v) => !v)}
                className="mt-2 text-[0.8125rem] font-medium text-foreground underline decoration-black/25 underline-offset-4 hover:decoration-foreground"
              >
                {showAllQuestions ? "Ver menos" : `Ver las ${data.preguntas.length}`}
              </button>
            )}
          </section>
        )}
      </div>

      {/* Siguientes pasos */}
      <div className="flex flex-wrap gap-2 border-t border-black/[0.08] bg-[#fafaf9] p-4 sm:p-5">
        <button type="button" onClick={onPractice} disabled={busy} className={primaryButton}>
          <MessagesSquareIcon className="size-4" aria-hidden="true" />
          Practicar esta entrevista
        </button>
        <button type="button" onClick={onLetter} disabled={busy} className={secondaryButton}>
          <PenLineIcon className="size-4" aria-hidden="true" />
          Escribir carta
        </button>
        <Link href="/app/cv/editor" className={secondaryButton}>
          <FileTextIcon className="size-4" aria-hidden="true" />
          Adaptar mi CV
        </Link>
      </div>
    </article>
  )
}

/** Contraoferta razonable: llegar a la mediana si está bajo ella; si no, subir hasta un 10% sin pasar el percentil 75. */
export function counterOffer(monto: number, r: Pick<SalaryRange, "p50" | "p75">) {
  const round = (v: number) => Math.round(v / 10_000) * 10_000
  if (r.p50 !== null && monto < r.p50) return round(Math.min(r.p50, monto * 1.2))
  const tenPercent = monto * 1.1
  if (r.p75 !== null && monto < r.p75) return round(Math.min(r.p75, tenPercent))
  return round(monto * 1.05)
}

function negotiationScript({ monto, rango }: SalaryCheck) {
  const ask = counterOffer(monto, rango)
  return `Gracias por la oferta, me interesa mucho el puesto. Revisé la referencia del INE para ${rango.cargo.toLowerCase()} en ${rango.alcance === "Chile" ? "Chile" : `la región ${rango.alcance}`}: la mediana líquida es ${rango.p50 ? formatCLP(rango.p50) : "similar"}${rango.p75 ? ` y el 25% mejor pagado parte en ${formatCLP(rango.p75)}` : ""}. Por mi experiencia y lo que puedo aportar desde el primer mes, ¿podríamos acercarnos a ${formatCLP(ask)} líquidos?`
}

export function SalaryCheckCard({
  data,
  busy,
  onRehearse,
}: {
  data: SalaryCheck
  busy: boolean
  onRehearse: () => void
}) {
  const { monto, rango } = data
  const verdict = salaryVerdict(monto, rango)
  const diff = rango.p50 !== null ? Math.round(((monto - rango.p50) / rango.p50) * 100) : null
  const script = negotiationScript(data)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(t)
  }, [copied])

  return (
    <article className={shell} aria-label={`Oferta de ${formatCLP(monto)} frente al INE`}>
      <div className="p-4 sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">
          Tu oferta · {rango.cargo} · {rango.alcance}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="display text-[2.25rem] leading-none tabular-nums sm:text-[2.75rem]">{formatCLP(monto)}</p>
          <span className="text-sm text-muted-foreground">líquidos al mes</span>
        </div>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-foreground px-3 py-1 text-[0.8125rem] font-semibold">
          {verdict.label}
          {diff !== null && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {diff >= 0 ? "+" : ""}
              {diff}% vs. mediana
            </span>
          )}
        </p>
        <div className="mt-5">
          <SalaryBar range={rango} offer={monto} />
        </div>
        <div className="mt-2">
          <SourceFoot range={rango} />
        </div>
      </div>

      <div className="border-t border-black/[0.08] p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-[0.8125rem] font-semibold">Guion para negociar</h3>
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(script).then(() => setCopied(true))}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground"
          >
            {copied ? <CheckIcon className="size-3.5" aria-hidden="true" /> : <CopyIcon className="size-3.5" aria-hidden="true" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <blockquote className="rounded-2xl bg-[#f4f4f3] px-4 py-3 text-sm leading-relaxed">{script}</blockquote>
        <p className="mt-2 text-xs text-muted-foreground">
          Es una referencia del grupo ocupacional, no un monto recomendado. Ajusta la cifra a tu experiencia.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-black/[0.08] bg-[#fafaf9] p-4 sm:p-5">
        <button type="button" onClick={onRehearse} disabled={busy} className={primaryButton}>
          <MessagesSquareIcon className="size-4" aria-hidden="true" />
          Ensayar la negociación
        </button>
        <Link href={rango.pagina} className={secondaryButton}>
          Ver sueldos del cargo
          <ArrowUpRightIcon className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

/** Acceso que propone el asistente en medio de la conversación. */
export function ToolLauncherCard({ tool, onOpen, disabled }: { tool: ToolId; onOpen: () => void; disabled?: boolean }) {
  const meta = TOOL_META[tool]
  const Icon = meta.icon
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      className="card-pop group mt-3 flex w-full max-w-md items-center gap-3 p-3.5 text-left disabled:opacity-60"
    >
      <span className="tile size-11">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{meta.label}</span>
        <span className="block text-[0.8125rem] leading-snug text-muted-foreground">{meta.detail}</span>
      </span>
      <ArrowRightIcon className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
    </button>
  )
}

/**
 * «Mis mejores ofertas»: las ofertas del radar que mejor calzan con la persona, con acciones por oferta
 * para preparar la postulación con el asistente. La primera va abierta; las demás se abren al tocarlas.
 */
export function BestOffersCard({
  data,
  busy,
  onImprove,
  onInterview,
  onLetter,
}: {
  data: BestOffers
  busy: boolean
  onImprove: (item: BestOfferItem) => void
  onInterview: (item: BestOfferItem) => void
  onLetter: (item: BestOfferItem) => void
}) {
  const [openId, setOpenId] = useState<string | null>(data.items[0]?.id ?? null)
  const action =
    "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-black/12 bg-white px-3.5 text-[0.8125rem] font-medium text-foreground transition-colors hover:border-foreground disabled:opacity-50"

  return (
    <article
      aria-label="Tus mejores ofertas"
      className="overflow-hidden rounded-[1.5rem] border border-black/10 bg-white text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.04),0_18px_40px_-28px_rgb(16_24_40/0.35)]"
    >
      <header className="flex items-center gap-3 border-b border-black/[0.07] px-4 py-3.5 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#ffe9ec] text-[#d12a43]">
          <SparklesIcon className="size-[1.125rem]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] leading-tight font-semibold">Tus mejores ofertas</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {data.items.length > 0
              ? `Las ${data.items.length} que mejor calzan contigo de ${data.revisadas} ofertas abiertas`
              : `Revisé ${data.revisadas} ofertas abiertas`}
          </p>
        </div>
        <Link
          href="/app/empleos"
          className="hidden shrink-0 items-center gap-1 rounded-full px-3 py-2 text-xs font-medium text-foreground hover:bg-black/[0.04] sm:inline-flex"
        >
          Ver todas en Radar
          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </header>

      {data.items.length === 0 ? (
        <div className="px-4 py-6 text-center sm:px-5">
          <p className="text-sm text-foreground">No encontré ofertas abiertas que calcen con tu búsqueda ahora.</p>
          <Link href="/app/empleos" className={cn(action, "mt-3")}>
            Ajustar mi búsqueda
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <ol className="divide-y divide-black/[0.06]">
          {data.items.map((item, index) => {
            const open = openId === item.id
            const panelId = `oferta-${item.id}`
            return (
              <li key={item.id} className={cn("transition-colors", open && "bg-[#fafaf9]")}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenId(open ? null : item.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left focus-visible:-outline-offset-2 sm:px-5"
                >
                  <span className="w-4 shrink-0 text-xs font-medium text-muted-foreground tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[0.9375rem] font-semibold">{item.titulo}</span>
                      {item.fresca && (
                        <span className="shrink-0 rounded-full bg-[#e6f4fe] px-1.5 py-0.5 text-[0.625rem] font-semibold text-[#0b7fd1]">
                          Nueva
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {item.empresa} · {item.lugar}
                    </span>
                  </span>
                  <MatchRing score={item.calce} size={44} />
                  <ChevronDownIcon
                    className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
                    aria-hidden="true"
                  />
                </button>

                {open && (
                  <div id={panelId} className="space-y-3 px-4 pb-4 sm:pr-5 sm:pl-12">
                    <p className="text-[0.8125rem] font-medium text-foreground">{item.sueldo}</p>
                    <p className="flex items-start gap-1.5 text-[0.8125rem] text-foreground/80">
                      <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-[#0c8f68]" aria-hidden="true" />
                      {item.motivo}
                    </p>
                    {(item.tienes.length > 0 || item.faltan.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {item.tienes.slice(0, 5).map((skill) => (
                          <span key={`t-${skill}`} className="rounded-full bg-[#e3f8f1] px-2 py-0.5 text-[#0a6b4e]">
                            {skill}
                          </span>
                        ))}
                        {item.faltan.slice(0, 4).map((skill) => (
                          <span
                            key={`f-${skill}`}
                            className="rounded-full border border-dashed border-black/20 px-2 py-0.5 text-muted-foreground"
                          >
                            Te falta: {skill}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onImprove(item)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#0e1d1b] px-4 text-[0.8125rem] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <SparklesIcon className="size-3.5" aria-hidden="true" />
                        Cómo mejorar mi postulación
                      </button>
                      <button type="button" disabled={busy} onClick={() => onInterview(item)} className={action}>
                        <MessagesSquareIcon className="size-3.5" aria-hidden="true" />
                        Practicar entrevista
                      </button>
                      <button type="button" disabled={busy} onClick={() => onLetter(item)} className={action}>
                        <PenLineIcon className="size-3.5" aria-hidden="true" />
                        Escribir carta
                      </button>
                      <Link href={`/app/empleos?oferta=${encodeURIComponent(item.id)}`} className={action}>
                        Ver aviso
                        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </article>
  )
}

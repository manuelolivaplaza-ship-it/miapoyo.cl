"use client"

import { XIcon } from "lucide-react"
import { useEffect, useId, useRef, type ReactNode } from "react"
import { CompanyLogo } from "@/components/jobs/company-logo"
import { companyAvatarPalette } from "@/lib/jobs/company-logo"
import { cn } from "@/lib/utils"
import { initials, STAGE_META, type OfferStage } from "./model"

/* Clases compartidas del panel de empresas (mismo lenguaje que la plataforma: tarjetas blancas, tinta y píldoras). */
export const INPUT =
  "min-h-11 w-full rounded-xl bg-[#f4f5f7] px-3.5 text-sm text-foreground outline-none ring-1 ring-inset ring-black/[0.06] transition-[box-shadow,background-color] placeholder:text-muted-foreground/70 hover:bg-[#eff1f4] focus:bg-white focus:ring-2 focus:ring-[var(--app-ink)] disabled:opacity-60"
export const TEXTAREA = cn(INPUT, "min-h-32 py-3 leading-relaxed")
export const BTN_PRIMARY =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--app-ink)] px-4 text-sm font-medium text-white shadow-[0_8px_18px_-10px_rgb(14_29_27/0.8)] transition-[background-color,transform] hover:bg-[#21332f] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
export const BTN_SOFT =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-[background-color,box-shadow] hover:bg-[#f6f7f9] hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.22)] disabled:pointer-events-none disabled:opacity-50"
export const BTN_GHOST =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
export const ICON_BTN =
  "grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground"

export function Card({ className, children, as: Tag = "section", ...rest }: { className?: string; children: ReactNode; as?: "section" | "div" | "article" } & Record<string, unknown>) {
  return (
    <Tag className={cn("app-card", className)} {...rest}>
      {children}
    </Tag>
  )
}

export function CardTitle({ id, title, hint, action }: { id?: string; title: string; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-[1.0625rem] font-medium tracking-[-0.01em] text-foreground">
          {title}
        </h2>
        {hint && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

const TONE_CLASS = {
  live: "bg-[var(--app-mint-soft)] text-[#0b7a57] [--dot:var(--app-mint)]",
  wait: "bg-[var(--app-orange-soft)] text-[#a4560a] [--dot:var(--app-orange)]",
  alert: "bg-[var(--app-rose-soft)] text-[#b4233a] [--dot:var(--app-rose)]",
  muted: "bg-black/[0.05] text-muted-foreground [--dot:#a3a3a3]",
  info: "bg-[var(--app-sky-soft)] text-[#0c6aa8] [--dot:var(--app-sky)]",
} as const

export type Tone = keyof typeof TONE_CLASS

export function TonePill({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", TONE_CLASS[tone], className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--dot)]" />
      {children}
    </span>
  )
}

export function StagePill({ stage, className }: { stage: OfferStage; className?: string }) {
  const meta = STAGE_META[stage]
  return (
    <TonePill tone={meta.tone} className={className}>
      {meta.label}
    </TonePill>
  )
}

export function CompanyMark({
  name,
  logoUrl,
  logoUrl192,
  className,
}: {
  name: string
  logoUrl?: string | null
  logoUrl192?: string | null
  className?: string
}) {
  if (logoUrl || logoUrl192) {
    return <CompanyLogo name={name} logoUrl={logoUrl} logoUrl192={logoUrl192} size="md" className={cn("rounded-[0.85rem]", className)} />
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-[0.85rem] bg-[var(--app-ink)] text-[13px] font-semibold tracking-tight text-white",
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}

export function PersonAvatar({ name, className }: { name: string; className?: string }) {
  const palette = companyAvatarPalette(name)
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", className)}
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      {initials(name)}
    </span>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  options: Array<{ value: T; label: ReactNode; count?: number }>
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,box-shadow]",
              active
                ? "bg-[var(--app-ink)] text-white"
                : "bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] hover:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.22)]",
            )}
          >
            {o.label}
            {typeof o.count === "number" && (
              <span className={cn("tabular-nums", active ? "text-white/65" : "text-muted-foreground")}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function Field({
  label,
  hint,
  htmlFor,
  optional,
  children,
  className,
}: {
  label: string
  hint?: ReactNode
  htmlFor?: string
  optional?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-2 text-[13px] font-medium text-foreground">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-muted-foreground">Opcional</span>}
      </label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>
  title: string
  body: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-[#f4f5f7] text-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 text-[15px] font-medium text-foreground">{title}</p>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Panel lateral (diálogo nativo): atrapa el foco, se cierra con Escape y devuelve el foco al cerrar. */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={cn(
        "m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-[rgb(14_29_27/0.28)] backdrop:backdrop-blur-[2px] sm:p-3",
        wide ? "sm:w-[44rem]" : "sm:w-[34rem]",
        "open:animate-[sheet-in_260ms_cubic-bezier(0.2,0.8,0.2,1)]",
      )}
    >
      <div className="flex h-full flex-col overflow-hidden bg-white sm:rounded-[1.75rem] sm:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]">
        <header className="flex items-start justify-between gap-3 border-b border-black/[0.06] px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-7 sm:pt-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-medium tracking-[-0.01em] text-foreground">
              {title}
            </h2>
            {subtitle && <div className="mt-1 text-[13px] text-muted-foreground">{subtitle}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className={ICON_BTN}>
            <XIcon className="size-5" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-black/[0.06] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  )
}

/** Barra horizontal simple para comparar cifras (sin ejes: el número va al lado). */
export function MeterBar({ value, max, color = "var(--app-ink)", className }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 ? Math.max(value > 0 ? 4 : 0, Math.min(100, (value / max) * 100)) : 0
  return (
    <span aria-hidden="true" className={cn("block h-1.5 overflow-hidden rounded-full bg-black/[0.06]", className)}>
      <span className="bar-grow block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
    </span>
  )
}

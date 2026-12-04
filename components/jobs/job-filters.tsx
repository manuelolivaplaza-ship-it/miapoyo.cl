"use client"

import { RotateCcwIcon, SlidersHorizontalIcon, XIcon } from "lucide-react"
import { useEffect, useId, useRef } from "react"
import type { CatalogContract, CatalogSchedule } from "@/lib/jobs/catalog-model"
import type { SourceKind } from "@/lib/jobs/search-engine"
import type { Modality } from "@/lib/jobs/types"
import { cn } from "@/lib/utils"

export type WeeklyHoursFilter = "" | "<=40" | "41-42" | "43-44" | "no-declara"
export type DateRangeFilterValue = "" | "hoy" | "3d" | "7d" | "30d"

export interface FilterCounts {
  modality: Record<Modality, number>
  schedule: Record<CatalogSchedule, number>
  contract: Record<string, number>
  weeklyHours: Record<Exclude<WeeklyHoursFilter, "">, number>
  sourceKind: Record<SourceKind, number>
  dateRange: Record<Exclude<DateRangeFilterValue, "">, number>
  withSalary: number
  last24h: number
  inclusion: number
  noExperience: number
  firstJob: number
  verified: number
  consultoras: number
}

export interface JobFilterState {
  modalidad: Modality | ""
  jornada: CatalogSchedule | ""
  contrato: CatalogContract | ""
  horas: WeeklyHoursFilter
  fecha: DateRangeFilterValue
  sourceKind: SourceKind | ""
  hideConsultoras: boolean
  conSueldo: boolean
  sueldoMin: string
  incluirEstimados: boolean
  last24h: boolean
  inclusion: boolean
  sinExperiencia: boolean
  primerEmpleo: boolean
  verificado: boolean
}

interface JobFiltersProps {
  tab: "chile" | "internacional"
  state: JobFilterState
  counts: FilterCounts
  activeFilterCount: number
  resultCount: number
  mobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  onChange: <K extends keyof JobFilterState>(key: K, value: JobFilterState[K]) => void
  onResetAll: () => void
}

const MODALITY_OPTIONS: { value: Modality; label: string }[] = [
  { value: "remoto", label: "Remoto" },
  { value: "hibrido", label: "Híbrido" },
  { value: "presencial", label: "Presencial" },
]

const SCHEDULE_OPTIONS: { value: CatalogSchedule; label: string }[] = [
  { value: "completa", label: "Completa" },
  { value: "parcial", label: "Parcial" },
  { value: "turnos", label: "Por turnos" },
  { value: "4x3", label: "Turnos 4x3" },
  { value: "7x7", label: "Turnos 7x7" },
  { value: "practica", label: "Práctica" },
]

const CONTRACT_OPTIONS: { value: CatalogContract; label: string }[] = [
  { value: "indefinido", label: "Indefinido" },
  { value: "plazo-fijo", label: "Plazo fijo" },
  { value: "obra", label: "Por obra o faena" },
  { value: "honorarios", label: "Honorarios" },
  { value: "practica", label: "Práctica" },
]

const HOURS_OPTIONS: { value: Exclude<WeeklyHoursFilter, "">; label: string }[] = [
  { value: "<=40", label: "Hasta 40 horas" },
  { value: "41-42", label: "41 a 42 horas" },
  { value: "43-44", label: "43 a 44 horas" },
  { value: "no-declara", label: "No declara horas" },
]

const SOURCE_OPTIONS: { value: SourceKind; label: string }[] = [
  { value: "directa", label: "Directa" },
  { value: "ats", label: "ATS de empresa" },
  { value: "getonboard", label: "Get on Board" },
  { value: "consultora", label: "Consultora" },
]

const DATE_OPTIONS: { value: Exclude<DateRangeFilterValue, "">; label: string }[] = [
  { value: "hoy", label: "Últimas 24 h" },
  { value: "3d", label: "Últimos 3 días" },
  { value: "7d", label: "Última semana" },
  { value: "30d", label: "Último mes" },
]

function FilterOptionRow({
  label,
  count,
  selected,
  onSelect,
}: {
  label: string
  count: number
  selected: boolean
  onSelect: () => void
}) {
  const disabled = count === 0 && !selected
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
        selected
          ? "bg-foreground font-medium text-background"
          : disabled
            ? "cursor-not-allowed text-muted-foreground/45"
            : "text-foreground hover:bg-muted/70",
      )}
    >
      <span className="truncate">{label}</span>
      <span
        className={cn(
          "shrink-0 tabular-nums text-[11px]",
          selected ? "text-background/80" : "text-muted-foreground",
        )}
      >
        {count.toLocaleString("es-CL")}
      </span>
    </button>
  )
}

function FilterToggleRow({
  id,
  label,
  count,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  count?: number
  checked: boolean
  onCheckedChange: (next: boolean) => void
}) {
  const disabled = count === 0 && !checked
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-9 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs",
        disabled ? "cursor-not-allowed text-muted-foreground/45" : "cursor-pointer text-foreground hover:bg-muted/50",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <input
          id={id}
          type="checkbox"
          disabled={disabled}
          checked={checked}
          onChange={(e) => onCheckedChange(e.target.checked)}
          className="size-4 shrink-0 rounded border-black/30 accent-foreground"
        />
        <span className="truncate">{label}</span>
      </span>
      {count !== undefined && (
        <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
          {count.toLocaleString("es-CL")}
        </span>
      )}
    </label>
  )
}

function FilterSections({
  tab,
  state,
  counts,
  onChange,
}: {
  tab: "chile" | "internacional"
  state: JobFilterState
  counts: FilterCounts
  onChange: <K extends keyof JobFilterState>(key: K, value: JobFilterState[K]) => void
}) {
  const baseId = useId()

  if (tab === "internacional") {
    return (
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Publicación
          </p>
          <FilterToggleRow
            id={`${baseId}-24h-intl`}
            label="Publicado en las últimas 24 h"
            count={counts.last24h}
            checked={state.last24h}
            onCheckedChange={(v) => onChange("last24h", v)}
          />
          <FilterToggleRow
            id={`${baseId}-sueldo-intl`}
            label="Solo con sueldo publicado"
            count={counts.withSalary}
            checked={state.conSueldo}
            onCheckedChange={(v) => onChange("conSueldo", v)}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      {/* Filtros rápidos v5 */}
      <div className="grid gap-1">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Destacados
        </p>
        <FilterToggleRow
          id={`${baseId}-sueldo`}
          label="Solo con sueldo publicado"
          count={counts.withSalary}
          checked={state.conSueldo}
          onCheckedChange={(v) => onChange("conSueldo", v)}
        />
        <FilterToggleRow
          id={`${baseId}-24h`}
          label="Publicado en las últimas 24 h"
          count={counts.last24h}
          checked={state.last24h}
          onCheckedChange={(v) => onChange("last24h", v)}
        />
        <FilterToggleRow
          id={`${baseId}-no-consultoras`}
          label="Ocultar consultoras"
          count={counts.consultoras}
          checked={state.hideConsultoras}
          onCheckedChange={(v) => onChange("hideConsultoras", v)}
        />
        <FilterToggleRow
          id={`${baseId}-verificado`}
          label="Empresa verificada"
          count={counts.verified}
          checked={state.verificado}
          onCheckedChange={(v) => onChange("verificado", v)}
        />
      </div>

      {/* Fuente */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Fuente
        </p>
        {SOURCE_OPTIONS.map((opt) => (
          <FilterOptionRow
            key={opt.value}
            label={opt.label}
            count={counts.sourceKind[opt.value] ?? 0}
            selected={state.sourceKind === opt.value}
            onSelect={() => onChange("sourceKind", state.sourceKind === opt.value ? "" : opt.value)}
          />
        ))}
      </div>

      {/* Modalidad */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Modalidad
        </p>
        {MODALITY_OPTIONS.map((opt) => (
          <FilterOptionRow
            key={opt.value}
            label={opt.label}
            count={counts.modality[opt.value] ?? 0}
            selected={state.modalidad === opt.value}
            onSelect={() => onChange("modalidad", state.modalidad === opt.value ? "" : opt.value)}
          />
        ))}
      </div>

      {/* Sueldo mínimo */}
      <div className="grid gap-2 border-t border-black/[0.07] pt-3">
        <label htmlFor={`${baseId}-sueldo-min`} className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Sueldo mínimo (CLP)
        </label>
        <input
          id={`${baseId}-sueldo-min`}
          type="text"
          inputMode="numeric"
          value={state.sueldoMin}
          onChange={(e) => onChange("sueldoMin", e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="Ej. 800000"
          className="h-9 w-full rounded-lg border border-black/[0.12] bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none"
        />
        <FilterToggleRow
          id={`${baseId}-estimados`}
          label="Incluir estimados INE"
          checked={state.incluirEstimados}
          onCheckedChange={(v) => onChange("incluirEstimados", v)}
        />
      </div>

      {/* Jornada */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Jornada
        </p>
        {SCHEDULE_OPTIONS.map((opt) => (
          <FilterOptionRow
            key={opt.value}
            label={opt.label}
            count={counts.schedule[opt.value] ?? 0}
            selected={state.jornada === opt.value}
            onSelect={() => onChange("jornada", state.jornada === opt.value ? "" : opt.value)}
          />
        ))}
      </div>

      {/* Contrato */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Tipo de contrato
        </p>
        {CONTRACT_OPTIONS.map((opt) => (
          <FilterOptionRow
            key={opt.value}
            label={opt.label}
            count={counts.contract[opt.value] ?? 0}
            selected={state.contrato === opt.value}
            onSelect={() => onChange("contrato", state.contrato === opt.value ? "" : opt.value)}
          />
        ))}
      </div>

      {/* Horas semanales (Ley 21.561) */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Horas semanales (Ley 21.561)
        </p>
        {HOURS_OPTIONS.map((opt) => (
          <FilterOptionRow
            key={opt.value}
            label={opt.label}
            count={counts.weeklyHours[opt.value] ?? 0}
            selected={state.horas === opt.value}
            onSelect={() => onChange("horas", state.horas === opt.value ? "" : opt.value)}
          />
        ))}
      </div>

      {/* Fecha de publicación */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Fecha de publicación
        </p>
        {DATE_OPTIONS.map((opt) => (
          <FilterOptionRow
            key={opt.value}
            label={opt.label}
            count={counts.dateRange[opt.value] ?? 0}
            selected={state.fecha === opt.value}
            onSelect={() => onChange("fecha", state.fecha === opt.value ? "" : opt.value)}
          />
        ))}
      </div>

      {/* Accesibilidad y perfil */}
      <div className="grid gap-1 border-t border-black/[0.07] pt-3">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Perfil e inclusión
        </p>
        <FilterToggleRow
          id={`${baseId}-sin-exp`}
          label="Sin experiencia"
          count={counts.noExperience}
          checked={state.sinExperiencia}
          onCheckedChange={(v) => onChange("sinExperiencia", v)}
        />
        <FilterToggleRow
          id={`${baseId}-primer-empleo`}
          label="Primer empleo"
          count={counts.firstJob}
          checked={state.primerEmpleo}
          onCheckedChange={(v) => onChange("primerEmpleo", v)}
        />
        <FilterToggleRow
          id={`${baseId}-inclusion`}
          label="Ley 21.015 (Inclusión)"
          count={counts.inclusion}
          checked={state.inclusion}
          onCheckedChange={(v) => onChange("inclusion", v)}
        />
      </div>
    </div>
  )
}

export function JobFilters({
  tab,
  state,
  counts,
  activeFilterCount,
  resultCount,
  mobileOpen,
  onMobileOpenChange,
  onChange,
  onResetAll,
}: JobFiltersProps) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dragStartY = useRef<number | null>(null)

  // Focus trap, Esc y bloqueo de scroll en mobile sheet.
  useEffect(() => {
    if (!mobileOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const sheet = sheetRef.current
    const focusables = sheet?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    focusables?.[0]?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onMobileOpenChange(false)
        triggerRef.current?.focus()
        return
      }
      if (e.key === "Tab" && sheet && focusables && focusables.length > 0) {
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [mobileOpen, onMobileOpenChange])

  return (
    <>
      {/* Botón móvil "Filtros (n)" */}
      <div className="flex items-center gap-2 lg:hidden">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => onMobileOpenChange(true)}
          aria-expanded={mobileOpen}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
        >
          <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
          <span>Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
        </button>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcwIcon className="size-3" aria-hidden="true" />
            <span>Limpiar todo</span>
          </button>
        )}
      </div>

      {/* Sidebar sticky en escritorio */}
      <aside
        aria-label="Filtros de búsqueda"
        className="hidden lg:block lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-black/[0.09] lg:bg-background lg:p-4"
      >
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-black/[0.07] pb-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </h2>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex min-h-7 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <RotateCcwIcon className="size-3" aria-hidden="true" />
              <span>Limpiar todo</span>
            </button>
          )}
        </div>
        <FilterSections tab={tab} state={state} counts={counts} onChange={onChange} />
      </aside>

      {/* Bottom sheet móvil */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-[2px] lg:hidden">
          <div
            className="absolute inset-0"
            aria-hidden="true"
            onClick={() => {
              onMobileOpenChange(false)
              triggerRef.current?.focus()
            }}
          />
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Filtros de empleos"
            className="relative z-10 flex max-h-[88vh] flex-col rounded-t-3xl border-t border-black/[0.12] bg-background shadow-2xl"
          >
            {/* Barra de arrastre */}
            <div
              onTouchStart={(e) => {
                dragStartY.current = e.touches[0]?.clientY ?? null
              }}
              onTouchEnd={(e) => {
                if (dragStartY.current === null) return
                const endY = e.changedTouches[0]?.clientY ?? dragStartY.current
                if (endY - dragStartY.current > 64) {
                  onMobileOpenChange(false)
                  triggerRef.current?.focus()
                }
                dragStartY.current = null
              }}
              className="flex flex-col items-center gap-2 border-b border-black/[0.08] px-4 pb-3 pt-2.5"
            >
              <div className="h-1 w-10 rounded-full bg-black/20" aria-hidden="true" />
              <div className="flex w-full items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </h2>
                <div className="flex items-center gap-2">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={onResetAll}
                      className="min-h-9 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Limpiar todo
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Cerrar filtros"
                    onClick={() => {
                      onMobileOpenChange(false)
                      triggerRef.current?.focus()
                    }}
                    className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              <FilterSections tab={tab} state={state} counts={counts} onChange={onChange} />
            </div>

            <div className="border-t border-black/[0.08] bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  onMobileOpenChange(false)
                  triggerRef.current?.focus()
                }}
                className="flex min-h-11 w-full items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background"
              >
                Ver {resultCount.toLocaleString("es-CL")} avisos
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

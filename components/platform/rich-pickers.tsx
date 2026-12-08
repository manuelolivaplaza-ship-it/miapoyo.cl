"use client"

import {
  CheckIcon,
  ChevronDownIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { useId, useMemo, useRef, useState, type ReactNode } from "react"
import { formatCLP } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import type { CargoRefOption, RegionRefOption } from "@/lib/jobs/radar"
import { cn } from "@/lib/utils"

export interface RichSelectOption<T extends string = string> {
  value: T
  label: string
  description?: string
  badge?: string
  icon?: ReactNode
}

/**
 * Menú desplegable flotante a medida (sin <select> del sistema operativo).
 * Soporta descripciones por opción, insignias, navegación por teclado y cierre automático.
 */
export function RichSelectMenu<T extends string = string>({
  id,
  value,
  onChange,
  options,
  placeholder = "Seleccionar…",
  leadingIcon,
  size = "default",
  align = "start",
  className,
  ariaLabel,
}: {
  id?: string
  value: T
  onChange: (next: T) => void
  options: RichSelectOption<T>[]
  placeholder?: string
  leadingIcon?: ReactNode
  size?: "sm" | "default"
  align?: "start" | "end"
  className?: string
  ariaLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((opt) => opt.value === value) ?? null

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "group flex w-full items-center justify-between gap-2 border border-black/[0.1] bg-background text-left transition-all outline-none hover:border-foreground/30 hover:bg-[#FAFAFA] focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10",
            size === "sm"
              ? "min-h-8 rounded-lg px-2.5 py-1 text-xs"
              : "min-h-10.5 rounded-xl px-3.5 py-2 text-xs sm:text-[0.8125rem]",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selected?.icon ?? leadingIcon ? (
              <span className="shrink-0 text-muted-foreground" aria-hidden="true">
                {selected?.icon ?? leadingIcon}
              </span>
            ) : null}
            <span className={cn("truncate font-medium", selected ? "text-foreground" : "text-muted-foreground")}>
              {selected ? selected.label : placeholder}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {selected?.badge && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                {selected.badge}
              </span>
            )}
            <ChevronDownIcon
              className="size-4 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </span>
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-(--radix-popover-trigger-width) min-w-56 overflow-hidden rounded-xl border border-black/[0.1] bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_-8px_rgb(0_0_0/0.16)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          <div role="listbox" aria-label={ariaLabel} className="max-h-72 space-y-0.5 overflow-y-auto">
            {options.map((opt) => {
              const isSelected = opt.value === value
              return (
                <button
                  key={opt.value || "__empty"}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value)
                    setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-start justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors outline-none focus-visible:bg-muted",
                    isSelected ? "bg-[#F4F4F2] text-foreground" : "hover:bg-[#FAFAFA]",
                  )}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {opt.icon && (
                      <span
                        className={cn("mt-0.5 shrink-0", isSelected ? "text-foreground" : "text-muted-foreground")}
                        aria-hidden="true"
                      >
                        {opt.icon}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className={cn("text-xs", isSelected ? "font-semibold text-foreground" : "font-medium text-foreground")}>
                        {opt.label}
                      </p>
                      {opt.description && (
                        <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted-foreground">
                          {opt.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                    {opt.badge && (
                      <span className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground tabular-nums">
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
                  </div>
                </button>
              )
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/**
 * Selector desplegable de regiones de Chile con buscador instantáneo y referencia opcional de mediana INE regional.
 */
export function RegionSearchSelect({
  id,
  value,
  onChange,
  regions,
  primaryCargo,
  disabled = false,
}: {
  id?: string
  value: string
  onChange: (slug: string) => void
  regions: RegionRefOption[]
  primaryCargo?: CargoRefOption | null
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const searchId = useId()

  const selectedRegion = regions.find((r) => r.slug === value) ?? null
  const filtered = useMemo(() => {
    const q = normalizeText(search)
    if (!q) return regions
    return regions.filter((r) => normalizeText(r.name).includes(q) || normalizeText(r.slug).includes(q))
  }, [regions, search])

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className="group flex min-h-10.5 w-full items-center justify-between gap-2 rounded-xl border border-black/[0.1] bg-background px-3.5 py-2 text-left text-xs transition-all outline-none hover:border-foreground/30 hover:bg-[#FAFAFA] focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 disabled:opacity-50 data-[state=open]:border-foreground data-[state=open]:ring-2 data-[state=open]:ring-foreground/10 sm:text-[0.8125rem]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate font-medium text-foreground">
              {selectedRegion ? selectedRegion.name : "Todo Chile"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {!selectedRegion && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground">
                Nacional
              </span>
            )}
            <ChevronDownIcon
              className="size-4 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </span>
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            inputRef.current?.focus()
          }}
          className="z-50 w-(--radix-popover-trigger-width) min-w-64 overflow-hidden rounded-xl border border-black/[0.1] bg-popover text-popover-foreground shadow-[0_12px_32px_-8px_rgb(0_0_0/0.16)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          <div className="flex items-center gap-2 border-b border-black/[0.07] px-3 py-2">
            <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <label htmlFor={searchId} className="sr-only">
              Buscar región
            </label>
            <input
              ref={inputRef}
              id={searchId}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar región…"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpiar búsqueda"
                className="rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div role="listbox" aria-label="Regiones de Chile" className="max-h-68 space-y-0.5 overflow-y-auto p-1.5">
            {!search.trim() && (
              <>
                <button
                  type="button"
                  role="option"
                  aria-selected={value === ""}
                  onClick={() => {
                    onChange("")
                    setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                    value === "" ? "bg-[#F4F4F2]" : "hover:bg-[#FAFAFA]",
                  )}
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground">Todo Chile</p>
                    <p className="text-[0.6875rem] text-muted-foreground">Incluye avisos de cualquier región</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {primaryCargo?.nationalP50 && (
                      <span className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground tabular-nums">
                        {formatCLP(primaryCargo.nationalP50)}
                      </span>
                    )}
                    {value === "" && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
                  </div>
                </button>
                <div className="my-1 h-px bg-black/[0.06]" aria-hidden="true" />
              </>
            )}

            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">Sin regiones para «{search}»</p>
            ) : (
              filtered.map((reg) => {
                const isSelected = reg.slug === value
                const regSalary = primaryCargo?.byRegion[reg.slug]?.p50 ?? null
                return (
                  <button
                    key={reg.slug}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(reg.slug)
                      setOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                      isSelected ? "bg-[#F4F4F2] font-semibold" : "hover:bg-[#FAFAFA]",
                    )}
                  >
                    <span className="truncate text-xs text-foreground">{reg.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {regSalary && (
                        <span
                          title="Mediana líquida INE en esta región"
                          className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[0.6875rem] font-normal text-muted-foreground tabular-nums"
                        >
                          {formatCLP(regSalary)}
                        </span>
                      )}
                      {isSelected && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/**
 * Selector de un cargo con buscador, para listas largas (40+ cargos) donde un <select> obliga a recorrer todo.
 * Muestra la mediana líquida INE nacional al costado de cada cargo.
 */
export function CargoSearchSelect({
  id,
  value,
  onChange,
  cargos,
  placeholder = "Elige un cargo",
}: {
  id?: string
  value: string
  onChange: (slug: string) => void
  cargos: Array<Pick<CargoRefOption, "slug" | "name" | "groupName"> & { nationalP50?: number | null }>
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const searchId = useId()

  const selected = cargos.find((c) => c.slug === value) ?? null
  const filtered = useMemo(() => {
    const q = normalizeText(search)
    if (!q) return cargos
    return cargos.filter((c) => normalizeText(c.name).includes(q) || normalizeText(c.groupName).includes(q))
  }, [cargos, search])

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          className="group flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-2 text-left text-sm transition-colors outline-none hover:bg-[#FAFAFA] focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground"
        >
          <span className={cn("truncate", selected ? "text-foreground" : "text-muted-foreground")}>
            {selected ? selected.name : placeholder}
          </span>
          <ChevronDownIcon
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            inputRef.current?.focus()
          }}
          className="z-50 w-(--radix-popover-trigger-width) min-w-64 overflow-hidden rounded-xl border border-black/[0.1] bg-popover text-popover-foreground shadow-[0_12px_32px_-8px_rgb(0_0_0/0.16)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          <div className="flex items-center gap-2 border-b border-black/[0.07] px-3 py-2">
            <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <label htmlFor={searchId} className="sr-only">
              Buscar cargo
            </label>
            <input
              ref={inputRef}
              id={searchId}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filtered.length > 0) {
                  e.preventDefault()
                  onChange(filtered[0].slug)
                  setOpen(false)
                }
              }}
              placeholder="Escribe un cargo, ej. analista…"
              className="min-h-8 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div role="listbox" aria-label="Cargos" className="max-h-72 space-y-0.5 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">Sin cargos para «{search}»</p>
            ) : (
              filtered.map((c) => {
                const isSelected = c.slug === value
                return (
                  <button
                    key={c.slug}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(c.slug)
                      setOpen(false)
                    }}
                    className={cn(
                      "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors",
                      isSelected ? "bg-[#F4F4F2]" : "hover:bg-[#FAFAFA]",
                    )}
                  >
                    <span className="min-w-0">
                      <span className={cn("block truncate text-[0.8125rem] text-foreground", isSelected && "font-semibold")}>
                        {c.name}
                      </span>
                      <span className="block truncate text-[0.6875rem] text-muted-foreground">{c.groupName}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {c.nationalP50 && (
                        <span
                          title="Mediana líquida INE nacional"
                          className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground tabular-nums"
                        >
                          {formatCLP(c.nationalP50)}
                        </span>
                      )}
                      {isSelected && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

/**
 * Paleta desplegable buscable para sumar hasta 6 cargos objetivo.
 * Muestra el gran grupo ocupacional y la mediana salarial INE al costado de cada cargo,
 * y permite también escribir un cargo personalizado si no aparece en la lista.
 */
export function CargoMultiCombobox({
  id,
  selectedRoles,
  onAddRole,
  cargos,
  maxRoles = 6,
}: {
  id?: string
  selectedRoles: string[]
  onAddRole: (roleName: string) => void
  cargos: CargoRefOption[]
  maxRoles?: number
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const searchId = useId()

  const atLimit = selectedRoles.length >= maxRoles
  const selectedSet = useMemo(
    () => new Set(selectedRoles.map((r) => normalizeText(r))),
    [selectedRoles],
  )

  const filteredCargos = useMemo(() => {
    const q = normalizeText(query)
    if (!q) return cargos.slice(0, 36)
    return cargos
      .filter(
        (c) =>
          normalizeText(c.name).includes(q) ||
          normalizeText(c.groupName).includes(q) ||
          (c.synonyms ?? []).some((s) => normalizeText(s).includes(q)),
      )
      .slice(0, 30)
  }, [cargos, query])

  const trimmedQuery = query.trim()
  const canAddCustom =
    trimmedQuery.length >= 2 &&
    !selectedSet.has(normalizeText(trimmedQuery)) &&
    !cargos.some((c) => normalizeText(c.name) === normalizeText(trimmedQuery))

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (atLimit && next) return
        setOpen(next)
        if (!next) setQuery("")
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          disabled={atLimit}
          className={cn(
            "group flex min-h-11 w-full items-center justify-between gap-2.5 rounded-xl border border-black/[0.1] bg-[#FAFAFA] px-3.5 py-2 text-left transition-all outline-none hover:border-foreground/35 hover:bg-background focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15 data-[state=open]:border-foreground data-[state=open]:bg-background data-[state=open]:ring-2 data-[state=open]:ring-foreground/10",
            atLimit && "cursor-not-allowed opacity-60",
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
            <span className="truncate text-xs text-muted-foreground sm:text-[0.8125rem]">
              {atLimit
                ? `Completaste el máximo de ${maxRoles} cargos objetivo`
                : "Buscar y sumar un cargo (ej. Analista de datos, Desarrollador, Ventas)…"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-md border border-black/[0.08] bg-background px-2 py-0.5 text-[0.6875rem] font-semibold text-foreground tabular-nums">
              {selectedRoles.length}/{maxRoles}
            </span>
            <ChevronDownIcon
              className="size-4 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </span>
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            inputRef.current?.focus()
          }}
          className="z-50 w-(--radix-popover-trigger-width) min-w-72 overflow-hidden rounded-xl border border-black/[0.1] bg-popover text-popover-foreground shadow-[0_14px_36px_-8px_rgb(0_0_0/0.18)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          <div className="flex items-center gap-2 border-b border-black/[0.07] bg-[#FAFAFA] px-3.5 py-2.5">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <label htmlFor={searchId} className="sr-only">
              Filtrar cargos o escribir uno propio
            </label>
            <input
              ref={inputRef}
              id={searchId}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  const firstUnused = filteredCargos.find((c) => !selectedSet.has(normalizeText(c.name)))
                  if (firstUnused) {
                    onAddRole(firstUnused.name)
                    setQuery("")
                    if (selectedRoles.length + 1 >= maxRoles) setOpen(false)
                  } else if (canAddCustom) {
                    onAddRole(trimmedQuery)
                    setQuery("")
                    if (selectedRoles.length + 1 >= maxRoles) setOpen(false)
                  }
                }
              }}
              placeholder="Escribe el cargo que buscas o un sinónimo…"
              className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground sm:text-[0.8125rem]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpiar texto"
                className="rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div role="listbox" aria-label="Catálogo de cargos" className="max-h-76 space-y-0.5 overflow-y-auto p-1.5">
            {filteredCargos.map((cargo) => {
              const alreadyAdded = selectedSet.has(normalizeText(cargo.name))
              return (
                <button
                  key={cargo.slug}
                  type="button"
                  role="option"
                  aria-selected={alreadyAdded}
                  disabled={alreadyAdded}
                  onClick={() => {
                    onAddRole(cargo.name)
                    setQuery("")
                    if (selectedRoles.length + 1 >= maxRoles) setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                    alreadyAdded
                      ? "cursor-default bg-muted/50 opacity-65"
                      : "hover:bg-[#F5F5F3]",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{cargo.name}</p>
                    <p className="truncate text-[0.6875rem] text-muted-foreground">{cargo.groupName}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {cargo.nationalP50 ? (
                      <span
                        title="Mediana mensual líquida INE"
                        className="rounded-md border border-black/[0.06] bg-background px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums"
                      >
                        {formatCLP(cargo.nationalP50)}
                      </span>
                    ) : null}
                    {alreadyAdded ? (
                      <span className="inline-flex items-center gap-0.5 text-[0.6875rem] font-medium text-foreground">
                        <CheckIcon className="size-3.5" aria-hidden="true" />
                        Agregado
                      </span>
                    ) : (
                      <PlusIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    )}
                  </div>
                </button>
              )
            })}

            {canAddCustom && (
              <button
                type="button"
                onClick={() => {
                  onAddRole(trimmedQuery)
                  setQuery("")
                  if (selectedRoles.length + 1 >= maxRoles) setOpen(false)
                }}
                className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-black/15 bg-[#FAFAFA] px-3 py-2.5 text-left text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-muted"
              >
                <span className="flex items-center gap-2 truncate">
                  <PlusIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>Sumar cargo personalizado «{trimmedQuery}»</span>
                </span>
                <span className="shrink-0 text-[0.6875rem] text-muted-foreground">Enter</span>
              </button>
            )}

            {filteredCargos.length === 0 && !canAddCustom && (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">
                Escribe al menos 2 letras para sumar un cargo personalizado.
              </p>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

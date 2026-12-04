"use client"

import { Command } from "cmdk"
import { BriefcaseBusinessIcon, Building2Icon, MapPinIcon, SearchIcon, SparklesIcon, XIcon } from "lucide-react"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { normalizeSearchText } from "@/lib/jobs/search-engine"
import { cn } from "@/lib/utils"

export interface AutocompleteCargoOption {
  slug: string
  name: string
  count: number
}

export interface AutocompleteCompanyOption {
  name: string
  count: number
}

export interface AutocompleteSkillOption {
  name: string
  count: number
}

interface JobSearchBarProps {
  query: string
  onQueryChange: (value: string) => void
  onSubmit?: () => void
  locationLabel: string
  regions: { slug: string; name: string }[]
  comunas: string[]
  selectedRegion: string
  selectedComuna: string
  onSelectRegion: (regionSlug: string) => void
  onSelectComuna: (comuna: string) => void
  suggestions: {
    cargos: AutocompleteCargoOption[]
    companies: AutocompleteCompanyOption[]
    skills: AutocompleteSkillOption[]
  }
  didYouMean: string | null
  onApplyDidYouMean: (corrected: string) => void
  synonymBanner: string | null
  inputRef?: React.RefObject<HTMLInputElement | null>
}

export function JobSearchBar({
  query,
  onQueryChange,
  onSubmit,
  locationLabel,
  regions,
  comunas,
  selectedRegion,
  selectedComuna,
  onSelectRegion,
  onSelectComuna,
  suggestions,
  didYouMean,
  onApplyDidYouMean,
  synonymBanner,
  inputRef,
}: JobSearchBarProps) {
  const queryId = useId()
  const locationId = useId()
  const [queryOpen, setQueryOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationQuery, setLocationQuery] = useState("")
  const queryContainerRef = useRef<HTMLDivElement>(null)
  const locationContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (queryContainerRef.current && !queryContainerRef.current.contains(e.target as Node)) {
        setQueryOpen(false)
      }
      if (locationContainerRef.current && !locationContainerRef.current.contains(e.target as Node)) {
        setLocationOpen(false)
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [])

  const filteredRegions = useMemo(() => {
    const nq = normalizeSearchText(locationQuery)
    if (!nq) return regions
    return regions.filter((r) => normalizeSearchText(r.name).includes(nq))
  }, [regions, locationQuery])

  const filteredComunas = useMemo(() => {
    const nq = normalizeSearchText(locationQuery)
    if (!nq) return comunas.slice(0, 12)
    return comunas.filter((c) => normalizeSearchText(c).includes(nq)).slice(0, 16)
  }, [comunas, locationQuery])

  const hasAnySuggestion =
    suggestions.cargos.length > 0 || suggestions.companies.length > 0 || suggestions.skills.length > 0

  return (
    <div data-cta-anchor="empleos-search" className="grid gap-2.5">
      <form
        role="search"
        aria-label="Buscar empleos en Chile"
        onSubmit={(e) => {
          e.preventDefault()
          setQueryOpen(false)
          setLocationOpen(false)
          onSubmit?.()
        }}
        className="grid gap-2 rounded-2xl border border-black/[0.12] bg-background p-2 shadow-[0_8px_28px_-14px_rgb(0_0_0/0.14)] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]"
      >
        {/* Campo Cargo, empresa o habilidad */}
        <div ref={queryContainerRef} className="relative">
          <label htmlFor={queryId} className="sr-only">
            Cargo, empresa o habilidad
          </label>
          <div className="flex min-h-11 items-center gap-2 rounded-xl border border-transparent bg-muted/40 px-3 focus-within:border-foreground/40 focus-within:bg-background">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              id={queryId}
              type="search"
              value={query}
              onFocus={() => setQueryOpen(true)}
              onChange={(e) => {
                onQueryChange(e.target.value)
                setQueryOpen(true)
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setQueryOpen(false)
                }
              }}
              placeholder="Cargo, empresa o habilidad"
              autoComplete="off"
              className="h-10 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange("")
                  inputRef?.current?.focus()
                }}
                aria-label="Limpiar búsqueda"
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {queryOpen && hasAnySuggestion && (
            <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-black/[0.12] bg-popover text-popover-foreground shadow-[0_20px_48px_-14px_rgb(0_0_0/0.22)]">
              <Command shouldFilter={false} className="w-full">
                <Command.List className="max-h-72 overflow-y-auto p-1.5">
                  {suggestions.cargos.length > 0 && (
                    <Command.Group heading="Cargos" className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                      {suggestions.cargos.map((cargo) => (
                        <Command.Item
                          key={cargo.slug}
                          value={`cargo-${cargo.slug}`}
                          onSelect={() => {
                            onQueryChange(cargo.name)
                            setQueryOpen(false)
                          }}
                          className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground aria-selected:bg-muted"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <BriefcaseBusinessIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="truncate font-medium">{cargo.name}</span>
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {cargo.count.toLocaleString("es-CL")}
                          </span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  )}

                  {suggestions.companies.length > 0 && (
                    <Command.Group heading="Empresas" className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                      {suggestions.companies.map((company) => (
                        <Command.Item
                          key={company.name}
                          value={`company-${company.name}`}
                          onSelect={() => {
                            onQueryChange(company.name)
                            setQueryOpen(false)
                          }}
                          className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground aria-selected:bg-muted"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Building2Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="truncate font-medium">{company.name}</span>
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {company.count.toLocaleString("es-CL")}
                          </span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  )}

                  {suggestions.skills.length > 0 && (
                    <Command.Group heading="Habilidades" className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                      {suggestions.skills.map((skill) => (
                        <Command.Item
                          key={skill.name}
                          value={`skill-${skill.name}`}
                          onSelect={() => {
                            onQueryChange(skill.name)
                            setQueryOpen(false)
                          }}
                          className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground aria-selected:bg-muted"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <SparklesIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="truncate">{skill.name}</span>
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {skill.count.toLocaleString("es-CL")}
                          </span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  )}
                </Command.List>
              </Command>
            </div>
          )}
        </div>

        {/* Campo Comuna o región */}
        <div ref={locationContainerRef} className="relative">
          <button
            id={locationId}
            type="button"
            aria-expanded={locationOpen}
            onClick={() => setLocationOpen((prev) => !prev)}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-transparent bg-muted/40 px-3 text-left text-sm transition-colors hover:bg-muted/70 focus-visible:border-foreground/40 focus-visible:outline-none"
          >
            <span className="flex min-w-0 items-center gap-2">
              <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className={cn("truncate", selectedRegion || selectedComuna ? "font-medium text-foreground" : "text-muted-foreground")}>
                {locationLabel || "Comuna o región"}
              </span>
            </span>
            {(selectedRegion || selectedComuna) && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Limpiar ubicación"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectRegion("")
                  onSelectComuna("")
                  setLocationQuery("")
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    e.stopPropagation()
                    onSelectRegion("")
                    onSelectComuna("")
                    setLocationQuery("")
                  }
                }}
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </button>

          {locationOpen && (
            <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-black/[0.12] bg-popover text-popover-foreground shadow-[0_20px_48px_-14px_rgb(0_0_0/0.22)]">
              <Command shouldFilter={false} className="w-full">
                <div className="border-b border-black/[0.08] p-2">
                  <Command.Input
                    value={locationQuery}
                    onValueChange={setLocationQuery}
                    placeholder="Buscar comuna o región..."
                    className="h-9 w-full rounded-lg bg-muted/40 px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </div>
                <Command.List className="max-h-72 overflow-y-auto p-1.5">
                  <Command.Item
                    value="todo-chile"
                    onSelect={() => {
                      onSelectRegion("")
                      onSelectComuna("")
                      setLocationQuery("")
                      setLocationOpen(false)
                    }}
                    className="flex min-h-10 cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-foreground aria-selected:bg-muted"
                  >
                    <span>Todo Chile</span>
                    {!selectedRegion && !selectedComuna && <span className="text-xs text-muted-foreground">Activo</span>}
                  </Command.Item>

                  {filteredRegions.length > 0 && (
                    <Command.Group heading="Regiones" className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                      {filteredRegions.map((r) => (
                        <Command.Item
                          key={r.slug}
                          value={`region-${r.slug}`}
                          onSelect={() => {
                            onSelectRegion(r.slug)
                            onSelectComuna("")
                            setLocationQuery("")
                            setLocationOpen(false)
                          }}
                          className="flex min-h-10 cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-foreground aria-selected:bg-muted"
                        >
                          <span>{r.name}</span>
                          {selectedRegion === r.slug && !selectedComuna && (
                            <span className="text-xs text-muted-foreground">Activa</span>
                          )}
                        </Command.Item>
                      ))}
                    </Command.Group>
                  )}

                  {filteredComunas.length > 0 && (
                    <Command.Group heading="Comunas" className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                      {filteredComunas.map((c) => (
                        <Command.Item
                          key={c}
                          value={`comuna-${c}`}
                          onSelect={() => {
                            onSelectComuna(c)
                            setLocationQuery("")
                            setLocationOpen(false)
                          }}
                          className="flex min-h-10 cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm text-foreground aria-selected:bg-muted"
                        >
                          <span>{c}</span>
                          {selectedComuna === c && <span className="text-xs text-muted-foreground">Activa</span>}
                        </Command.Item>
                      ))}
                    </Command.Group>
                  )}

                  {filteredRegions.length === 0 && filteredComunas.length === 0 && (
                    <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                      No encontramos esa comuna o región.
                    </div>
                  )}
                </Command.List>
              </Command>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30"
        >
          Buscar
        </button>
      </form>

      {/* Retroalimentación de corrección tipográfica y sinónimos */}
      {(didYouMean || synonymBanner) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {didYouMean && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.12] bg-muted/40 px-3 py-1 text-foreground">
              <span className="text-muted-foreground">¿Quisiste decir</span>
              <button
                type="button"
                onClick={() => onApplyDidYouMean(didYouMean)}
                className="font-semibold underline underline-offset-2 hover:opacity-75"
              >
                {didYouMean}
              </button>
              <span className="text-muted-foreground">?</span>
            </div>
          )}
          {synonymBanner && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-muted/30 px-3 py-1 text-muted-foreground">
              <SparklesIcon className="size-3 shrink-0" aria-hidden="true" />
              <span>{synonymBanner}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

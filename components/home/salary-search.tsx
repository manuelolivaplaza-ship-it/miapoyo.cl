"use client"

import { ArrowUpRightIcon, ChevronDownIcon, SearchIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { SearchRegionMenu } from "@/components/site/search-region-menu"
import { track } from "@/lib/analytics"
import { normalizeText } from "@/lib/jobs/match"
import { salarySearchResults, type SearchCareer, type SearchCargo, type SearchRegion, type SearchResult } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

interface SalarySearchProps {
  cargos: SearchCargo[]
  careers?: SearchCareer[]
  regions: SearchRegion[]
  /** Cargos que se muestran al enfocar el campo vacío. */
  featured?: string[]
  variant?: "default" | "glass" | "dock"
  /** Atajo «/». Solo un buscador por página debería tenerlo. */
  shortcut?: boolean
}

const noCareers: SearchCareer[] = []

export function SalarySearch({ cargos, careers = noCareers, regions, featured, variant = "default", shortcut = true }: SalarySearchProps) {
  const dock = variant === "dock"
  const minLength = dock ? 2 : 1
  const router = useRouter()
  const id = useId()
  const listId = `${id}-lista`
  const inputRef = useRef<HTMLInputElement>(null)
  const activeRef = useRef<HTMLLIElement>(null)
  const [query, setQuery] = useState("")
  const [region, setRegion] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const typedQuery = query.trim()
  const normalizedQuery = normalizeText(typedQuery)
  const { options, relatedCareer } = useMemo(
    () => salarySearchResults({ query: typedQuery, region, cargos, careers, featured, minLength }),
    [typedQuery, region, cargos, careers, featured, minLength],
  )
  const showList = open && options.length > 0
  const showPanel = open && (showList || (dock && normalizedQuery.length >= minLength))
  const emptyMessage = "No encontramos coincidencias. Prueba con otro cargo o carrera."

  useEffect(() => {
    if (!shortcut) return
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return
      e.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [shortcut])

  useEffect(() => {
    if (showList && active >= 0) activeRef.current?.scrollIntoView({ block: "nearest" })
  }, [active, showList])

  function go(result?: SearchResult) {
    let href: string
    if (result?.kind === "cargo") {
      const cargo = result.item
      const regional = region && cargo.regions.includes(region)
      href = regional ? `/sueldos/${cargo.slug}/${region}` : `/sueldos/${cargo.slug}`
      track("search_submit", { query_type: "cargo", cargo: cargo.slug, region: regional ? region : "nacional" })
    } else if (result?.kind === "career") {
      href = `/carreras/${result.item.slug}`
      track("search_submit", { query_type: "carrera", carrera: result.item.slug })
    } else if (!typedQuery && region) {
      href = `/sueldos/region/${region}`
      track("search_submit", { query_type: "region", region })
    } else if (!dock && typedQuery) {
      href = `/empleos?q=${encodeURIComponent(typedQuery)}`
      track("search_submit", { query_type: "texto" })
    } else {
      inputRef.current?.focus()
      setOpen(true)
      return
    }

    if (result) setQuery(result.item.name)
    setOpen(false)
    setActive(-1)
    inputRef.current?.blur()
    router.push(href)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (options.length === 0) return
      e.preventDefault()
      setOpen(true)
      setActive((index) => e.key === "ArrowDown"
        ? Math.min(index + 1, options.length - 1)
        : index <= 0 ? options.length - 1 : index - 1)
    } else if (e.key === "Enter") {
      e.preventDefault()
      const highlighted = showList ? options[active] : undefined
      const useFirstMatch = dock ? Boolean(typedQuery) : showList
      go(highlighted ?? (useFirstMatch ? options[0] : undefined))
    } else if (e.key === "Escape") {
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <form
      role="search"
      aria-label={dock ? "Buscar cargos y carreras" : "Buscar sueldo por cargo"}
      action="/empleos"
      method="get"
      onSubmit={(e) => {
        e.preventDefault()
        go(dock && typedQuery ? options[0] : undefined)
      }}
      className="relative"
    >
      <div
        className={cn(
          "flex p-1.5 transition-colors",
          dock ? "flex-row items-stretch gap-1.5" : "flex-col sm:flex-row sm:items-stretch",
          variant === "default" &&
            "rounded-2xl border border-input bg-background shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.18)] focus-within:border-foreground dark:shadow-none",
          variant === "glass" && "glass rounded-[1.375rem] focus-within:border-foreground/60",
          dock && "glass glass-dense rounded-full focus-within:border-foreground/30",
        )}
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <SearchIcon
            className={cn("pointer-events-none absolute size-5 text-muted-foreground", dock ? "left-2.5 sm:left-3.5" : "left-4")}
            aria-hidden="true"
          />
          <label htmlFor={`${id}-q`} className="sr-only">
            {dock ? "Cargo o carrera" : "Cargo"}
          </label>
          <input
            ref={inputRef}
            id={`${id}-q`}
            name="q"
            type="text"
            role="combobox"
            aria-expanded={showList}
            aria-controls={showList ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={showList && active >= 0 ? `${id}-op-${active}` : undefined}
            autoComplete="off"
            value={query}
            placeholder={dock ? "Busca un cargo o carrera" : "¿Qué cargo buscas?"}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(-1)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false)
              setActive(-1)
            }}
            onKeyDown={onKeyDown}
            className={cn(
              "w-full bg-transparent placeholder:text-muted-foreground focus-visible:-outline-offset-2",
              dock ? "h-11 rounded-full pr-1 pl-9 text-sm sm:pr-3 sm:pl-11 sm:text-base" : "h-14 rounded-xl pr-4 pl-12 text-lg xl:pr-12",
            )}
          />
          {shortcut && (
            <kbd aria-hidden="true" className="pointer-events-none absolute right-3 hidden h-6 min-w-6 items-center justify-center rounded border px-1.5 font-sans text-xs text-muted-foreground xl:inline-flex">
              /
            </kbd>
          )}
        </div>

        <div
          className={cn("bg-border", dock ? "my-2 w-px" : "mx-3 h-px sm:mx-0 sm:my-2.5 sm:h-auto sm:w-px")}
          aria-hidden="true"
        />

        {dock ? (
          <SearchRegionMenu regions={regions} value={region} onChange={setRegion} />
        ) : (
          <div className="relative sm:w-40">
            <label htmlFor={`${id}-region`} className="sr-only">Región</label>
            <select
              id={`${id}-region`}
              name="region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="h-14 w-full appearance-none rounded-xl bg-transparent pr-9 pl-4 text-base focus-visible:-outline-offset-2"
            >
              <option value="">Todo Chile</option>
              {regions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
            </select>
            <ChevronDownIcon
              className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
        )}

        <button
          type="submit"
          className={cn(
            "inline-flex shrink-0 cursor-pointer items-center justify-center bg-primary font-medium text-primary-foreground transition-colors hover:bg-primary/85 active:translate-y-px",
            dock ? "h-11 gap-2 rounded-full px-3.5 text-sm sm:px-5" : "mt-1.5 h-14 rounded-xl px-7 text-base sm:mt-0",
          )}
        >
          {dock ? "Buscar" : "Ver sueldo"}
          {dock && <ArrowUpRightIcon className="hidden size-4 sm:block" aria-hidden="true" />}
        </button>
      </div>

      {dock && (
        <span className="sr-only" role="status">
          {showPanel ? (showList ? `${options.length} sugerencias. Usa las flechas para moverte.` : emptyMessage) : ""}
        </span>
      )}

      {showPanel && (
        <div
          className={cn(
            "absolute inset-x-0 z-30 overflow-hidden border bg-popover text-popover-foreground",
            dock
              ? "bottom-full mb-2.5 rounded-[1.25rem] shadow-[0_18px_50px_-16px_rgb(0_0_0/0.26)]"
              : "top-full mt-2 rounded-xl shadow-[0_16px_40px_-16px_rgb(0_0_0/0.25)]",
          )}
        >
          {showList ? (
            <>
              <div className={cn("flex items-center justify-between gap-3 border-b text-xs text-muted-foreground", dock ? "px-4 py-3.5" : "px-4 py-2")}>
                <p className={cn(dock && "font-medium text-foreground")}>
                  {relatedCareer ? "Carrera y cargos relacionados" : normalizedQuery ? (dock ? "Coincidencias" : "Cargos con sueldo oficial") : "Cargos más consultados"}
                </p>
                <p>{dock && region ? regions.find(({ slug }) => slug === region)?.name : "Mediana líquida del grupo"}</p>
              </div>
              <ul id={listId} role="listbox" aria-label={dock ? "Cargos y carreras" : "Cargos"} className={cn("overflow-y-auto overscroll-contain", dock ? "max-h-[min(25rem,55dvh)] p-1.5" : "max-h-80 py-1")}>
                {options.map((result, i) => {
                  const cargo = result.kind === "cargo" ? result.item : null
                  const regional = cargo?.regions.includes(region)
                  return (
                    <li
                      key={`${result.kind}-${result.item.slug}`}
                      ref={i === active ? activeRef : undefined}
                      id={`${id}-op-${i}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(result)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 hover:bg-muted sm:gap-3",
                        dock ? "min-h-13 rounded-xl px-3 py-1.5" : "px-4 py-2.5",
                        i === active && "bg-muted",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate font-medium", dock && "text-sm")}>{result.item.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {cargo?.group ?? "Carrera"}
                        </span>
                      </span>
                      <span className={cn("shrink-0 tabular-nums", dock ? "text-xs sm:text-sm" : "text-sm")}>
                        {result.kind === "career"
                          ? (result.item.cargoSlugs.length === 1 ? "1 cargo" : `${result.item.cargoSlugs.length} cargos`)
                          : dock && region
                            ? (regional ? "Ficha regional" : "Ficha nacional")
                            : (result.item.median ?? "Sin dato")}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <p className="px-4 py-4 text-sm text-muted-foreground">{emptyMessage}</p>
          )}
        </div>
      )}
    </form>
  )
}

"use client"

import { ArrowUpRightIcon, SearchIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { useSearchIndex } from "@/components/site/search-index-context"
import { SearchRegionMenu } from "@/components/site/search-region-menu"
import { track } from "@/lib/analytics"
import { normalizeText } from "@/lib/jobs/match"
import { salarySearchResults, type SearchCareer, type SearchCargo, type SearchRegion, type SearchResult } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

interface SalarySearchProps {
  cargos?: SearchCargo[]
  careers?: SearchCareer[]
  regions?: SearchRegion[]
  /** Cargos que se muestran al enfocar el campo vacío. */
  featured?: string[]
  variant?: "default" | "glass" | "dock"
  /** Atajo «/». Solo un buscador por página debería tenerlo. */
  shortcut?: boolean
}

const noCareers: SearchCareer[] = []

function closestCargosFor(normalizedQuery: string, cargos: SearchCargo[], limit = 3): SearchCargo[] {
  if (!normalizedQuery) return cargos.slice(0, limit)
  const tokens = normalizedQuery.split(/\s+/).filter((t) => t.length >= 2)
  const scored = cargos
    .map((cargo) => {
      const hay = normalizeText(`${cargo.name} ${cargo.group}`)
      let score = 0
      for (const token of tokens) {
        if (hay.includes(token)) score += 3
        else if (token.length >= 3 && hay.includes(token.slice(0, 3))) score += 1
      }
      if (hay.startsWith(normalizedQuery.slice(0, 3))) score += 1
      return { cargo, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
  if (scored.length > 0) return scored.slice(0, limit).map((s) => s.cargo)
  return cargos.slice(0, limit)
}

export function SalarySearch({
  cargos: cargosProp,
  careers: careersProp,
  regions: regionsProp,
  featured,
  variant = "default",
  shortcut = true,
}: SalarySearchProps) {
  const index = useSearchIndex()
  const cargos = cargosProp ?? index.cargos
  const careers = careersProp ?? (variant === "dock" ? index.careers : noCareers)
  const regions = regionsProp ?? index.regions
  const dock = variant === "dock"
  const hero = variant === "glass"
  const minLength = dock ? 2 : 1
  const router = useRouter()
  const id = useId()
  const listId = `${id}-lista`
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeRef = useRef<HTMLLIElement>(null)
  const [query, setQuery] = useState("")
  const [region, setRegion] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [heroPanel, setHeroPanel] = useState({ opensUp: true, maxHeight: 320 })

  const typedQuery = query.trim()
  const normalizedQuery = normalizeText(typedQuery)
  const { options, relatedCareer } = useMemo(
    () => salarySearchResults({ query: typedQuery, region, cargos, careers, featured, minLength }),
    [typedQuery, region, cargos, careers, featured, minLength],
  )
  const showList = open && options.length > 0
  const showPanel = open && (showList || normalizedQuery.length >= minLength)
  const closestCargos = useMemo(
    () => (showPanel && !showList ? closestCargosFor(normalizedQuery, cargos, 3) : []),
    [showPanel, showList, normalizedQuery, cargos],
  )
  const emptyMessage = typedQuery
    ? `No tenemos ficha de sueldo para «${typedQuery}»`
    : "No encontramos coincidencias. Prueba con otro cargo o carrera."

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

  useEffect(() => {
    if (!hero || !showPanel) return
    const form = formRef.current
    if (!form) return
    const viewport = window.visualViewport
    const header = document.querySelector("header[data-site-chrome]")

    const fitPanel = () => {
      const { top, bottom } = form.getBoundingClientRect()
      const viewportTop = viewport?.offsetTop ?? 0
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight)
      const visibleTop = Math.max(viewportTop, header?.getBoundingClientRect().bottom ?? 0)
      const spaceAbove = top - visibleTop - 8
      const spaceBelow = viewportBottom - bottom - 8
      const opensUp = spaceAbove >= spaceBelow || (window.matchMedia("(min-width: 48rem)").matches && spaceAbove >= 160)
      const maxHeight = Math.max(0, Math.min(352, Math.floor(opensUp ? spaceAbove : spaceBelow)))
      setHeroPanel((current) => current.opensUp === opensUp && current.maxHeight === maxHeight
        ? current
        : { opensUp, maxHeight })
    }

    const frame = requestAnimationFrame(fitPanel)
    window.addEventListener("scroll", fitPanel, { passive: true })
    window.addEventListener("resize", fitPanel)
    viewport?.addEventListener("resize", fitPanel)
    viewport?.addEventListener("scroll", fitPanel)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", fitPanel)
      window.removeEventListener("resize", fitPanel)
      viewport?.removeEventListener("resize", fitPanel)
      viewport?.removeEventListener("scroll", fitPanel)
    }
  }, [hero, showPanel])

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
    } else if (typedQuery) {
      setOpen(true)
      inputRef.current?.focus()
      return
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
      ref={formRef}
      role="search"
      aria-label={dock ? "Buscar cargos y carreras" : "Buscar sueldo por cargo"}
      action="/empleos"
      method="get"
      onSubmit={(e) => {
        e.preventDefault()
        go(typedQuery ? options[0] : undefined)
      }}
      className="relative"
    >
      <div
        className={cn(
          "flex p-1.5 transition-colors",
          dock ? "flex-row items-stretch gap-1.5" : "flex-col sm:flex-row sm:items-stretch",
          variant === "default" &&
            "rounded-2xl border border-input bg-background shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.18)] focus-within:border-foreground dark:shadow-none",
          variant === "glass" &&
            "max-md:grid max-md:grid-cols-[minmax(0,1fr)_minmax(7.5rem,0.91fr)] max-md:gap-[9px] max-md:p-0 md:rounded-2xl md:border md:border-black/12 md:bg-white/90 md:backdrop-blur-xl md:shadow-[0_24px_60px_-24px_rgb(0_0_0/0.22)] md:focus-within:border-foreground md:focus-within:bg-white",
          dock && "glass glass-dense rounded-full focus-within:border-foreground/30",
        )}
      >
        <div className={cn("relative flex min-w-0 flex-1 items-center", hero && "max-md:col-span-2 max-md:rounded-xl max-md:border max-md:border-[#cccac5]")}>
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
              "w-full bg-transparent focus-visible:-outline-offset-2",
              variant === "glass" ? "placeholder:text-[#525252]" : "placeholder:text-muted-foreground",
              dock ? "h-11 rounded-full pr-1 pl-9 text-sm sm:pr-3 sm:pl-11 sm:text-base" : "h-12 rounded-xl pr-4 pl-12 text-base sm:h-14 sm:text-lg xl:pr-12",
              hero && "max-md:h-12! max-md:text-base!",
            )}
          />
          {shortcut && (
            <kbd aria-hidden="true" className="pointer-events-none absolute right-3 hidden h-6 min-w-6 items-center justify-center rounded border px-1.5 font-sans text-xs text-muted-foreground xl:inline-flex">
              /
            </kbd>
          )}
        </div>

        <div
          className={cn("bg-border", hero && "max-md:hidden", dock ? "my-2 w-px" : "mx-3 h-px sm:mx-0 sm:my-2.5 sm:h-auto sm:w-px")}
          aria-hidden="true"
        />

        <SearchRegionMenu
          variant={dock ? "dock" : "hero"}
          compact={hero}
          regions={regions}
          value={region}
          onChange={setRegion}
        />

        <button
          type="submit"
          className={cn(
            "inline-flex shrink-0 cursor-pointer items-center justify-center bg-primary font-medium text-primary-foreground transition-colors hover:bg-primary/85 active:translate-y-px",
            hero && "max-md:mt-0 max-md:h-12! max-md:px-2",
            dock ? "h-11 gap-2 rounded-full px-3.5 text-sm sm:px-5" : "mt-1.5 h-12 rounded-xl px-7 text-base sm:mt-0 sm:h-14",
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
          style={hero ? { maxHeight: heroPanel.maxHeight } : undefined}
          className={cn(
            "absolute inset-x-0 z-30 border bg-popover text-popover-foreground",
            hero ? "overflow-y-auto overscroll-contain" : "overflow-hidden",
            dock
              ? "bottom-full mb-2.5 rounded-[1.25rem] shadow-[0_18px_50px_-16px_rgb(0_0_0/0.26)]"
              : "rounded-xl shadow-[0_16px_40px_-16px_rgb(0_0_0/0.25)]",
            !dock && (hero && heroPanel.opensUp ? "bottom-full mb-2" : "top-full mt-2"),
          )}
        >
          {showList ? (
            <>
              <div className={cn("flex items-center justify-between gap-3 border-b text-xs text-muted-foreground", dock ? "px-4 py-3.5" : "px-4 py-2")}>
                <p className={cn(dock && "font-medium text-foreground")}>
                  {relatedCareer ? "Carrera y cargos relacionados" : normalizedQuery ? (dock ? "Coincidencias" : "Cargos con sueldo oficial") : "Cargos más consultados"}
                </p>
                <p>{dock && region ? regions.find(({ slug }) => slug === region)?.name : "Mediana del grupo INE"}</p>
              </div>
              <ul id={listId} role="listbox" aria-label={dock ? "Cargos y carreras" : "Cargos"} className={cn(
                !hero && "overflow-y-auto overscroll-contain",
                dock ? "max-h-[min(25rem,55dvh)] p-1.5" : "py-1",
                !hero && !dock && "max-h-80",
              )}>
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
            <div className="space-y-3 px-4 py-4 text-sm">
              <p className="font-medium text-foreground">{emptyMessage}</p>
              {typedQuery && (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/empleos?q=${encodeURIComponent(typedQuery)}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpen(false)
                      track("search_submit", { query_type: "texto" })
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-medium text-background transition-colors hover:bg-foreground/85"
                  >
                    Buscar ofertas de «{typedQuery}» en Empleos
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
              {closestCargos.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground">Cargos cercanos con ficha INE:</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {closestCargos.map((cargo) => {
                      const regional = region && cargo.regions.includes(region)
                      const href = regional ? `/sueldos/${cargo.slug}/${region}` : `/sueldos/${cargo.slug}`
                      return (
                        <li key={cargo.slug}>
                          <Link
                            href={href}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setQuery(cargo.name)
                              setOpen(false)
                            }}
                            className="inline-flex min-h-8 items-center rounded-md border border-black/[0.1] bg-muted/40 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            {cargo.name}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </form>
  )
}

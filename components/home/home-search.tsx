"use client"

import { ArrowRightIcon, ArrowUpRightIcon, BriefcaseBusinessIcon, GraduationCapIcon, SearchIcon, WalletIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { rememberSearch, useSearchSuggestions } from "@/components/site/search-dock-suggestions"
import { useSearchIndex } from "@/components/site/search-index-context"
import { SearchRegionMenu } from "@/components/site/search-region-menu"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { track } from "@/lib/analytics"
import { salarySearchResults, type SearchCareer, type SearchCargo } from "@/lib/salary-search"
import { cn } from "@/lib/utils"

const modes = {
  empleos: { title: "Empleos", placeholder: "Cargo, empresa o habilidad", icon: BriefcaseBusinessIcon },
  sueldos: { title: "Sueldos", placeholder: "¿Qué cargo buscas?", icon: WalletIcon },
  carreras: { title: "Carreras", placeholder: "Nombre de la carrera", icon: GraduationCapIcon },
}
type Mode = keyof typeof modes
type Result = { label: string; href: string; hint?: string }

export function HomeSearch({
  cargos, careers, featured,
}: {
  cargos: SearchCargo[]
  careers: SearchCareer[]
  featured: string[]
}) {
  const router = useRouter()
  const { regions } = useSearchIndex()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>("empleos")
  const [query, setQuery] = useState("")
  const [region, setRegion] = useState("")
  const trigger = useRef<HTMLButtonElement>(null)
  const suggestions = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const term = query.trim()
  const jobs = useSearchSuggestions(term, open && mode === "empleos")

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (open || event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select, [role=dialog]"))) return
      if (!trigger.current?.getClientRects().length) return
      event.preventDefault()
      trigger.current.click()
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [open])

  // El teclado en iOS y Android puede reducir solo el área visible del navegador.
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia("(min-width: 48rem)")
    const viewport = window.visualViewport
    const fit = () => {
      if (!sheet.current || !viewport) return
      if (desktop.matches) {
        sheet.current.style.removeProperty("bottom")
        sheet.current.style.removeProperty("max-height")
        return
      }
      sheet.current.style.bottom = `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`
      sheet.current.style.maxHeight = `${viewport.height - 8}px`
    }
    fit()
    desktop.addEventListener("change", fit)
    viewport?.addEventListener("resize", fit)
    viewport?.addEventListener("scroll", fit)
    return () => {
      desktop.removeEventListener("change", fit)
      viewport?.removeEventListener("resize", fit)
      viewport?.removeEventListener("scroll", fit)
    }
  }, [open])

  function jobsHref(text: string) {
    const params = new URLSearchParams()
    if (text) params.set("q", text)
    if (region) params.set("region", region)
    return params.size ? `/empleos?${params}` : "/empleos"
  }

  function results(): Result[] {
    if (!open) return []
    if (mode === "empleos") {
      return jobs.fresh ? jobs.items.map(({ label }) => ({ label, href: jobsHref(label) })) : []
    }
    if (mode === "carreras" && !term) {
      return careers.slice(0, 5).map(({ name, slug }) => ({ label: name, href: `/carreras/${slug}` }))
    }
    const { options } = salarySearchResults({
      query: term, region, featured, minLength: 1,
      cargos: mode === "sueldos" ? cargos : [],
      careers: mode === "carreras" ? careers : [],
    })
    return options.map((option) => {
      if (option.kind === "career") return { label: option.item.name, href: `/carreras/${option.item.slug}` }
      const item = option.item
      const regional = region && item.regions.includes(region)
      return {
        label: item.name,
        href: `/sueldos/${item.slug}${regional ? "/" + region : ""}`,
        hint: region ? (regional ? "Regional" : "Nacional") : item.median ?? undefined,
      }
    })
  }

  const items = results()
  function go(result?: Result) {
    if (!result && term && mode !== "empleos") {
      input.current?.focus()
      return
    }
    const href = result?.href ?? (mode === "empleos" ? jobsHref(term)
      : mode === "sueldos" && region ? `/sueldos/region/${region}` : `/${mode}`)
    if (mode === "empleos") rememberSearch(result?.label ?? term)
    track("search_submit", { source: window.matchMedia("(min-width: 48rem)").matches ? "home_desktop" : "home_mobile", query_type: mode, has_query: Boolean(term || result) })
    setOpen(false)
    router.push(href)
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        ref={trigger}
        aria-keyshortcuts="/"
        aria-label="Buscar empleos, sueldos o carreras"
        id="abrir-busqueda-inicio"
        className="mx-auto flex min-h-16 w-full max-w-lg cursor-pointer items-center gap-3 rounded-full border border-black/10 bg-white py-2 pr-2 pl-5 text-left text-[15px] text-neutral-600 shadow-[0_5px_24px_-6px_rgb(35_45_57/0.24)] md:min-h-[72px] md:max-w-none md:gap-4 md:pr-2.5 md:pl-7 md:text-[17px] md:transition-shadow md:hover:shadow-[0_8px_32px_-6px_rgb(35_45_57/0.33)]"
      >
        <SearchIcon className="size-5 shrink-0" aria-hidden="true" />
        <span className="flex-1 md:hidden">Buscar empleos y más</span>
        <span className="hidden flex-1 md:block">Buscar empleos, sueldos o carreras</span>
        <kbd aria-hidden="true" className="hidden size-7 place-items-center rounded-md border text-sm text-muted-foreground md:grid">/</kbd>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background md:size-12">
          <ArrowRightIcon className="size-5" aria-hidden="true" />
        </span>
      </SheetTrigger>
      <SheetContent
        ref={sheet}
        side="bottom"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          input.current?.focus({ preventScroll: true })
        }}
        className="mx-auto h-[31.5rem]! max-h-[95dvh] max-w-xl gap-3 overflow-y-auto overscroll-contain rounded-t-3xl px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] motion-reduce:animate-none md:inset-y-0! md:my-auto md:h-[33rem]! md:max-w-[41rem] md:rounded-3xl md:p-7 md:shadow-2xl md:animate-none!"
      >
        <SheetTitle className="pr-10">
          <span className="display block text-[34px] md:text-[42px]">¿Qué buscas?</span>
        </SheetTitle>
        <div role="group" aria-label="Tipo de búsqueda" className="grid shrink-0 grid-cols-3 gap-1 rounded-2xl bg-muted p-1">
          {(Object.keys(modes) as Mode[]).map((key) => {
            const { title, icon: Icon } = modes[key]
            return (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                onClick={() => {
                  setMode(key)
                  input.current?.focus({ preventScroll: true })
                }}
                className={cn("flex min-h-11 items-center justify-center gap-1.5 cursor-pointer rounded-xl text-[13px] font-medium md:text-sm",
                  mode === key ? "bg-foreground text-background" : "text-neutral-600 hover:bg-black/5")}
              >
                <Icon aria-hidden="true" className="size-4 max-[374px]:hidden" />
                {title}
              </button>
            )
          })}
        </div>
        <form
          role="search"
          aria-label={modes[mode].title}
          onSubmit={(event) => {
            event.preventDefault()
            go(mode !== "empleos" && term ? items[0] : undefined)
          }}
          className="grid shrink-0 gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
        >
          <label className="flex min-h-12 items-center gap-3 rounded-xl border border-black/20 px-3 focus-within:border-foreground">
            <SearchIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <input
              ref={input}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              aria-label={modes[mode].placeholder}
              placeholder={modes[mode].placeholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && items.length) {
                  event.preventDefault()
                  suggestions.current?.querySelector("button")?.focus()
                }
              }}
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
            />
          </label>
          <div className="flex items-center gap-3">
            {mode !== "carreras" && (
              <div className="min-w-0 flex-1">
                <SearchRegionMenu compact variant="hero" regions={regions} value={region} onChange={setRegion} />
              </div>
            )}
            <button
              type="submit"
              className={cn("min-h-12 cursor-pointer rounded-xl bg-foreground px-6 font-semibold text-background hover:bg-foreground/85", mode === "carreras" && "max-md:w-full")}
            >
              Buscar
            </button>
          </div>
        </form>
        <div ref={suggestions} key={mode + term} className="min-h-16 flex-1 overflow-y-auto overscroll-contain border-t">
          {mode === "empleos" && !items.length && (
            <p role="status" className="pt-4 text-muted-foreground">
              {!jobs.fresh ? "Buscando sugerencias…" : term
                ? "Pulsa Buscar para ver ofertas con esas palabras."
                : "Pulsa Buscar para ver todas las ofertas."}
            </p>
          )}
          {items.map((item) => (
            <button
              type="button"
              key={item.href}
              onClick={() => go(item)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
                event.preventDefault()
                const next = event.key === "ArrowDown" ? event.currentTarget.nextElementSibling : event.currentTarget.previousElementSibling
                if (next instanceof HTMLButtonElement) next.focus()
                else input.current?.focus()
              }}
              className="flex min-h-12 w-full cursor-pointer items-center gap-3 border-b py-2 text-left last:border-0 hover:bg-muted focus-visible:bg-muted focus-visible:-outline-offset-2 active:bg-muted md:px-3"
            >
              <span className="flex-1">{item.label}</span>
              {item.hint && <span className="text-xs text-muted-foreground">{item.hint}</span>}
              <ArrowUpRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
          {term && !items.length && mode !== "empleos" && (
            <p role="status" className="pt-4 text-muted-foreground">
              {mode === "sueldos" ? "No encontramos ese cargo. Prueba con otro nombre." : "No encontramos esa carrera. Prueba con otro nombre."}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

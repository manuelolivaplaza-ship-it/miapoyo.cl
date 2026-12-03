"use client"

import {
  ArrowUpRightIcon,
  BookOpenIcon,
  ClockIcon,
  FileDownIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useId, useMemo, useState } from "react"
import type { ClusterId } from "@/content/guias/types"
import { normalizeText } from "@/lib/jobs/match"
import { cn } from "@/lib/utils"

export interface HubGuideItem {
  slug: string
  cluster: ClusterId
  pillar: boolean
  h1: string
  description: string
  keywords: string[]
  readingMinutes: number
  hasDocx: boolean
}

export interface HubClusterItem {
  id: ClusterId
  name: string
  pillar: string
}

interface GuiasHubExplorerProps {
  clusters: HubClusterItem[]
  guides: HubGuideItem[]
}

export function GuiasHubExplorer({ clusters, guides }: GuiasHubExplorerProps) {
  const searchInputId = useId()
  const [query, setQuery] = useState("")
  const [activeCluster, setActiveCluster] = useState<ClusterId | "todos">("todos")

  const normalizedQuery = useMemo(() => normalizeText(query), [query])

  const countsByCluster = useMemo(() => {
    const map = new Map<ClusterId, number>()
    for (const c of clusters) map.set(c.id, 0)
    for (const g of guides) {
      map.set(g.cluster, (map.get(g.cluster) ?? 0) + 1)
    }
    return map
  }, [clusters, guides])

  const matchingSlugs = useMemo(() => {
    const set = new Set<string>()
    for (const g of guides) {
      if (activeCluster !== "todos" && g.cluster !== activeCluster) continue
      if (normalizedQuery.length > 0) {
        const haystack = normalizeText(`${g.h1} ${g.description} ${g.keywords.join(" ")}`)
        const terms = normalizedQuery.split(" ").filter(Boolean)
        const matchesAll = terms.every((t) => haystack.includes(t))
        if (!matchesAll) continue
      }
      set.add(g.slug)
    }
    return set
  }, [activeCluster, guides, normalizedQuery])

  const isFiltered = activeCluster !== "todos" || normalizedQuery.length > 0
  const matchCount = matchingSlugs.size

  const resetFilters = () => {
    setQuery("")
    setActiveCluster("todos")
  }

  return (
    <div>
      {/* Barra de búsqueda y píldoras de filtro por clúster */}
      <div className="flex flex-col gap-5 border-b pb-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-lg">
            <label htmlFor={searchInputId} className="sr-only">
              Buscar guía por tema o palabra clave
            </label>
            <div className="relative flex items-center rounded-2xl border border-black/[0.14] bg-background shadow-[0_10px_28px_-18px_rgb(0_0_0/0.16)] transition-all focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/10">
              <SearchIcon className="ml-4 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id={searchInputId}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar guía (ej. finiquito, ATS, práctica, entrevista, SENCE)..."
                className="h-12 w-full bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground sm:text-[0.9375rem]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="mr-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="tabular-nums">
              {isFiltered
                ? `Mostrando ${matchCount} de ${guides.length} guías`
                : `${guides.length} guías publicadas en ${clusters.length} temas`}
            </span>
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                Restablecer filtros
              </button>
            )}
          </div>
        </div>

        <div role="group" aria-label="Filtrar guías por tema" className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={activeCluster === "todos"}
            onClick={() => setActiveCluster("todos")}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors sm:text-sm",
              activeCluster === "todos"
                ? "border-foreground bg-foreground text-background"
                : "border-black/[0.1] bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            <span>Todos</span>
            <span
              className={cn(
                "tabular-nums text-[0.75rem]",
                activeCluster === "todos" ? "text-background/75" : "text-muted-foreground",
              )}
            >
              {guides.length}
            </span>
          </button>

          {clusters.map((cluster) => {
            const active = activeCluster === cluster.id
            const count = countsByCluster.get(cluster.id) ?? 0
            return (
              <button
                key={cluster.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveCluster(cluster.id)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors sm:text-sm",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-black/[0.1] bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                )}
              >
                <span>{cluster.name}</span>
                <span
                  className={cn(
                    "tabular-nums text-[0.75rem]",
                    active ? "text-background/75" : "text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {isFiltered && matchCount === 0 && (
        <div className="mt-8 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-6 text-center sm:p-8">
          <p className="text-base font-medium text-foreground">
            No encontramos guías que coincidan con tu búsqueda.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Prueba con otra palabra clave o vuelve a mostrar los 7 temas completos.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-foreground/85"
          >
            Ver las {guides.length} guías
          </button>
        </div>
      )}

      {/* Todas las guías permanecen en el DOM (SSR e hidratación) usando `hidden` al filtrar */}
      <div className="mt-8 space-y-12">
        {clusters.map((cluster, index) => {
          const clusterGuides = guides.filter((g) => g.cluster === cluster.id)
          const pillar = clusterGuides.find((g) => g.slug === cluster.pillar || g.pillar)
          const satellites = clusterGuides.filter((g) => g.slug !== pillar?.slug)
          const hasAnyMatch = clusterGuides.some((g) => matchingSlugs.has(g.slug))
          const pillarVisible = pillar ? matchingSlugs.has(pillar.slug) : false

          return (
            <section
              key={cluster.id}
              aria-labelledby={`c-${cluster.id}`}
              className={cn("scroll-mt-24", !hasAnyMatch && "hidden")}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-3">
                <div className="flex items-baseline gap-3">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground tabular-nums uppercase">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2 id={`c-${cluster.id}`} className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {cluster.name}
                  </h2>
                </div>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {clusterGuides.length} {clusterGuides.length === 1 ? "guía" : "guías"}
                </span>
              </div>

              {pillar && (
                <article
                  className={cn(
                    "group mt-5 rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-5 transition-colors hover:border-foreground/40 sm:p-6",
                    !pillarVisible && "hidden",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-2.5 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-background uppercase">
                      <BookOpenIcon className="size-3" aria-hidden="true" />
                      Guía principal
                    </span>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                      {pillar.hasDocx && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 font-medium text-foreground">
                          <FileDownIcon className="size-3" aria-hidden="true" />
                          Incluye plantilla .docx
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <ClockIcon className="size-3.5" aria-hidden="true" />
                        {pillar.readingMinutes} min
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    <Link
                      href={`/guias/${pillar.slug}`}
                      className="inline-flex items-baseline gap-1.5 underline-offset-4 group-hover:underline"
                    >
                      <span>{pillar.h1}</span>
                      <ArrowUpRightIcon className="size-4 shrink-0 self-center text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" aria-hidden="true" />
                    </Link>
                  </h3>

                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">
                    {pillar.description}
                  </p>
                </article>
              )}

              {satellites.length > 0 && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {satellites.map((g) => {
                    const visible = matchingSlugs.has(g.slug)
                    return (
                      <article
                        key={g.slug}
                        className={cn(
                          "group flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-background p-5 transition-colors hover:border-foreground/35",
                          !visible && "hidden",
                        )}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <ClockIcon className="size-3.5" aria-hidden="true" />
                              {g.readingMinutes} min
                            </span>
                            {g.hasDocx && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] bg-[#FAFAFA] px-2 py-0.5 font-medium text-foreground">
                                <FileDownIcon className="size-3" aria-hidden="true" />
                                .docx
                              </span>
                            )}
                          </div>

                          <h3 className="mt-3 text-base font-semibold tracking-tight text-foreground">
                            <Link
                              href={`/guias/${g.slug}`}
                              className="inline-flex items-baseline gap-1 underline-offset-4 group-hover:underline"
                            >
                              <span>{g.h1}</span>
                              <ArrowUpRightIcon className="size-3.5 shrink-0 self-center text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" aria-hidden="true" />
                            </Link>
                          </h3>

                          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{g.description}</p>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

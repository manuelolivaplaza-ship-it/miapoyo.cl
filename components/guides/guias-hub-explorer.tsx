"use client"

import { ArrowRightIcon, ArrowUpRightIcon, ClockIcon, FileDownIcon, SearchIcon, XIcon } from "lucide-react"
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

/** Tarjeta blanca sin borde: se separa del fondo gris por luminosidad y se eleva un poco al pasar el cursor. */
const CARD =
  "group relative rounded-[1.75rem] bg-white shadow-[0_1px_2px_rgb(16_24_40/0.04)] transition-shadow duration-200 hover:shadow-[0_12px_32px_-16px_rgb(16_24_40/0.18)]"
/** El enlace del título cubre toda la tarjeta, así cualquier punto abre la guía. */
const STRETCHED =
  "after:absolute after:inset-0 after:rounded-[1.75rem] after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-current"

function FilterChip({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={(event) => {
        onClick()
        // En móvil la fila se desplaza de lado: deja visible el tema elegido.
        event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" })
      }}
      className={cn(
        "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors max-md:min-h-11",
        active
          ? "bg-[#181716] text-white"
          : "bg-white text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.05)] hover:bg-[#ebebea]",
      )}
    >
      <span>{label}</span>
      <span className={cn("tabular-nums", active ? "text-white/60" : "text-muted-foreground")}>{count}</span>
    </button>
  )
}

function Meta({ minutes, docx, onDark = false }: { minutes: number; docx: boolean; onDark?: boolean }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2 text-[12px]", onDark ? "text-white/60" : "text-muted-foreground")}>
      <span className="inline-flex items-center gap-1 tabular-nums">
        <ClockIcon className="size-3.5" aria-hidden="true" />
        {minutes} min de lectura
      </span>
      {docx && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5",
            onDark ? "bg-white/10 text-white" : "bg-[#f4f4f3] text-foreground",
          )}
        >
          <FileDownIcon className="size-3" aria-hidden="true" />
          Plantilla .docx
        </span>
      )}
    </div>
  )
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
      {/* Buscador y temas: fluyen con la página (nada fijo que se monte sobre el contenido). */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xl">
            <label htmlFor={searchInputId} className="sr-only">
              Buscar guía por tema o palabra clave
            </label>
            <div className="flex items-center rounded-full bg-white shadow-[0_1px_2px_rgb(16_24_40/0.05)] transition-shadow focus-within:shadow-[0_0_0_2px_rgb(24_23_22/0.85)]">
              <SearchIcon className="ml-5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id={searchInputId}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Busca: finiquito, entrevista, práctica, SENCE…"
                className="h-13 w-full bg-transparent px-3 text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="mr-2 inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-[#f4f4f3] hover:text-foreground"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <p className="flex flex-wrap items-center gap-3 px-1 text-[13px] text-muted-foreground" aria-live="polite">
            <span className="tabular-nums">
              {isFiltered ? `${matchCount} de ${guides.length} guías` : `${guides.length} guías en ${clusters.length} temas`}
            </span>
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-10 font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                Ver todas
              </button>
            )}
          </p>
        </div>

        <div
          role="group"
          aria-label="Filtrar guías por tema"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <FilterChip
            active={activeCluster === "todos"}
            label="Todos"
            count={guides.length}
            onClick={() => setActiveCluster("todos")}
          />
          {clusters.map((cluster) => (
            <FilterChip
              key={cluster.id}
              active={activeCluster === cluster.id}
              label={cluster.name}
              count={countsByCluster.get(cluster.id) ?? 0}
              onClick={() => setActiveCluster(cluster.id)}
            />
          ))}
        </div>
      </div>

      {isFiltered && matchCount === 0 && (
        <div className="mt-10 rounded-[1.75rem] bg-white p-8 text-center shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:p-10">
          <p className="text-lg font-medium text-foreground">No hay guías con esas palabras.</p>
          <p className="mt-1 text-[14px] text-muted-foreground">Prueba con otra palabra o mira todos los temas.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[#181716] px-5 text-sm font-medium text-white transition-colors hover:bg-[#2b2927]"
          >
            Ver las {guides.length} guías
          </button>
        </div>
      )}

      {/* Todas las guías permanecen en el DOM (SSR e hidratación) usando `hidden` al filtrar */}
      <div className="mt-12 space-y-14 lg:mt-16 lg:space-y-20">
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
              <div className="mb-5 flex items-baseline justify-between gap-3 px-1">
                <h2 id={`c-${cluster.id}`} className="flex items-baseline gap-3 text-2xl font-medium tracking-[-0.02em] text-foreground sm:text-[1.75rem]">
                  <span className="text-[13px] font-normal tracking-normal text-muted-foreground tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {cluster.name}
                </h2>
                <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                  {clusterGuides.length} {clusterGuides.length === 1 ? "guía" : "guías"}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {/* Guía principal: tarjeta oscura y ancha, el punto de partida de cada tema. */}
                {pillar && (
                  <article
                    className={cn(
                      "group relative flex flex-col justify-between gap-8 rounded-[1.75rem] bg-[#181716] p-6 text-white transition-colors hover:bg-[#201f1d] sm:col-span-2 sm:p-8",
                      !pillarVisible && "hidden",
                    )}
                  >
                    <div>
                      <p className="text-[12px] text-white/55">Empieza aquí</p>
                      <h3 className="mt-2 max-w-xl text-xl leading-snug font-medium tracking-[-0.015em] sm:text-2xl">
                        <Link href={`/guias/${pillar.slug}`} className={STRETCHED}>
                          {pillar.h1}
                        </Link>
                      </h3>
                      <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-white/65 sm:text-[15px]">{pillar.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Meta minutes={pillar.readingMinutes} docx={pillar.hasDocx} onDark />
                      <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-medium text-[#181716]">
                        Leer guía
                        <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </article>
                )}

                {satellites.map((g) => (
                  <article
                    key={g.slug}
                    className={cn(CARD, "flex flex-col justify-between gap-6 p-6", !matchingSlugs.has(g.slug) && "hidden")}
                  >
                    <div>
                      <h3 className="text-[17px] leading-snug font-medium tracking-[-0.01em] text-foreground">
                        <Link href={`/guias/${g.slug}`} className={STRETCHED}>
                          {g.h1}
                        </Link>
                      </h3>
                      <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-muted-foreground">{g.description}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <Meta minutes={g.readingMinutes} docx={g.hasDocx} />
                      <ArrowUpRightIcon
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

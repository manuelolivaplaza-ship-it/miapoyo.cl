"use client"

import { ArrowUpRightIcon, SearchIcon } from "lucide-react"
import Link from "next/link"
import { useId, useMemo, useRef, useState } from "react"
import { EmptyState } from "@/components/site/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { normalizeText } from "@/lib/jobs/match"

interface Searchable {
  name: string
  synonyms: string[]
}

interface SearchItem extends Searchable {
  slug: string
  cargos: (Searchable & { slug: string; group: string })[]
}

function matches(item: Searchable, query: string) {
  return [item.name, ...item.synonyms].some((label) => normalizeText(label).includes(query))
}

export function CareerSearch({ items, groups }: { items: SearchItem[]; groups: { code: string; name: string }[] }) {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState("")
  const normalized = normalizeText(query)
  const results = useMemo(() => items.flatMap((item) => {
    const cargos = group ? item.cargos.filter((cargo) => cargo.group === group) : item.cargos
    if (group && cargos.length === 0) return []
    if (!normalized || matches(item, normalized)) return [{ ...item, cargos }]
    const matchedCargos = cargos.filter((cargo) => matches(cargo, normalized))
    return matchedCargos.length ? [{ ...item, cargos: matchedCargos }] : []
  }), [items, normalized, group])

  function clear() {
    setQuery("")
    setGroup("")
    field.current?.focus()
  }

  return (
    <>
      <div data-cta-anchor className="grid gap-4 rounded-2xl border bg-muted/45 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] sm:p-4">
        <div>
          <Label htmlFor={`${id}-busqueda`} className="mb-2">Carrera o cargo</Label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id={`${id}-busqueda`}
              ref={field}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ej. Ingeniería comercial, analista de datos"
              autoComplete="off"
              className="h-12 rounded-xl bg-background pl-10 text-base"
            />
          </div>
        </div>
        <div className="min-w-0">
          <Label htmlFor={`${id}-grupo`} className="mb-2">Grupo ocupacional</Label>
          <NativeSelect
            id={`${id}-grupo`}
            value={group}
            onChange={(event) => setGroup(event.target.value)}
            className="w-full [&>select]:h-12 [&>select]:truncate [&>select]:rounded-xl [&>select]:bg-background"
          >
            <NativeSelectOption value="">Todos los grupos</NativeSelectOption>
            {groups.map(({ code, name }) => <NativeSelectOption key={code} value={code}>{name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </div>

      <div className="mt-4 flex min-h-10 items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground" role="status">
          {results.length === 1 ? "1 carrera" : `${results.length} carreras`}
        </p>
        {(query || group) && (
          <Button type="button" variant="ghost" className="px-3 text-sm" onClick={clear}>Limpiar filtros</Button>
        )}
      </div>

      {results.length ? (
        <ul aria-label="Carreras del catálogo" className="mt-2 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {results.map((item) => (
            <li key={item.slug} className="group relative rounded-2xl border bg-background p-4 transition-colors hover:border-foreground/35 sm:p-5">
              <h3 className="min-h-11 pr-10 text-left text-[1.1rem] leading-snug font-semibold sm:text-xl">
                <Link href={`/carreras/${item.slug}`} className="inline-flex min-h-11 items-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 after:absolute after:inset-0 after:rounded-2xl">
                  {item.name}
                  <span aria-hidden="true" className="absolute top-4 right-4 grid size-9 place-items-center rounded-full border bg-muted/30 text-muted-foreground transition-colors group-hover:border-foreground/35 group-hover:text-foreground">
                    <ArrowUpRightIcon className="size-4" />
                  </span>
                </Link>
              </h3>
              <div className="mt-2 border-t pt-3">
                {item.cargos.length ? (
                  <>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">{item.cargos.length === 1 ? "Cargo asociado" : "Cargos asociados"}</p>
                    <ul className="flex flex-wrap gap-1.5">
                      {item.cargos.map((cargo) => (
                        <li key={cargo.slug}>
                          <Link href={`/sueldos/${cargo.slug}`} className="relative z-10 inline-flex min-h-10 items-center rounded-lg bg-muted/80 px-2.5 py-1.5 text-xs leading-snug font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground hover:underline underline-offset-3">
                            {cargo.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : <p className="text-sm text-muted-foreground">Sin cargos asociados.</p>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No hay carreras que coincidan" description="Prueba con otro nombre de carrera o cargo, o cambia el grupo ocupacional." className="mt-2 bg-muted/30" />
      )}
    </>
  )
}

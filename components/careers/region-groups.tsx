"use client"

import { UsersRoundIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatNumber } from "@/lib/format"
import type { RegionRanking } from "./career-data"

type Row = RegionRanking["byEmployed"][number]

function Ranking({ title, rows }: { title: string; rows: Row[] }) {
  const id = useId()
  const max = Math.max(1, rows[0]?.employed ?? 0)

  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-background p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-muted/65">
          <UsersRoundIcon className="size-5" aria-hidden="true" />
        </span>
        <h3 id={id} className="text-lg font-semibold">
          {title}
        </h3>
      </div>
      {rows.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">Sin dato suficiente en esta región.</p>
      ) : (
        <ol className="mt-4 divide-y">
          {rows.map((row) => {
            const value = row.employed
            if (value === null) return null
            return (
              <li key={row.code} className="py-3.5 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <Link
                    href={`/sueldos/grupo/${row.code}`}
                    className="text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
                  >
                    {row.name}
                  </Link>
                  <p className="text-sm font-semibold tabular-nums">{formatNumber(value)} personas</p>
                </div>
                <div aria-hidden="true" className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-foreground/80" style={{ width: `${(value / max) * 100}%` }} />
                </div>
                {row.cargos.length > 0 && (
                  <ul aria-label={`Ejemplos de ${row.name}`} className="mt-1 flex flex-wrap gap-x-3">
                    {row.cargos.map((cargo) => (
                      <li key={cargo.slug}>
                        <Link
                          href={`/sueldos/${cargo.slug}`}
                          className="inline-flex min-h-10 items-center text-xs leading-snug text-muted-foreground underline underline-offset-3 hover:text-foreground"
                        >
                          {cargo.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

export function RegionGroups({ rankings }: { rankings: RegionRanking[] }) {
  const id = useId()
  const [slug, setSlug] = useState(rankings[0]?.slug ?? "nacional")
  const current = rankings.find((ranking) => ranking.slug === slug) ?? rankings[0]
  if (!current) return null

  return (
    <>
      <div className="max-w-xs">
        <Label htmlFor={id} className="mb-2">
          Región
        </Label>
        <NativeSelect
          id={id}
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          className="w-full [&>select]:h-12 [&>select]:rounded-xl [&>select]:bg-background"
        >
          {rankings.map(({ slug, name }) => (
            <NativeSelectOption key={slug} value={slug}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <p role="status" className="sr-only">{`Datos de ${current.name}`}</p>
      <div className="mt-5">
        <Ranking title="Grupos con más personas ocupadas" rows={current.byEmployed} />
      </div>
    </>
  )
}

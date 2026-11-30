"use client"

import { ArrowUpRightIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { jobicyIdPattern, jobStatusLabels, type JobAvailability, type SavedJob } from "@/lib/jobs/catalog-model"

export function ArchivedOffers({ entries }: { entries: [string, SavedJob][] }) {
  const ids = entries.map(([id]) => id).filter((id) => jobicyIdPattern.test(id)).slice(0, 100).sort().join(",")
  const [result, setResult] = useState<{ ids: string; states: Record<string, JobAvailability> }>()
  useEffect(() => {
    if (!ids) return
    const abort = new AbortController()
    fetch("/api/empleos/vigencia?ids=" + encodeURIComponent(ids), { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) return
        const data = await response.json() as { states: Record<string, JobAvailability> }
        if (!abort.signal.aborted) setResult({ ids, states: data.states })
      }).catch(() => {})
    return () => abort.abort()
  }, [ids])

  return entries.map(([id, entry]) => {
    const state = result?.ids === ids ? result.states[id] : undefined
    return (
      <article key={id} className="scroll-mt-24 rounded-2xl border bg-background p-4" tabIndex={-1} id={"oferta-" + id}>
        <p className="text-xs text-muted-foreground">{jobStatusLabels[entry.status]} · {entry.source}</p>
        <h3 className="mt-1 font-semibold wrap-anywhere">{entry.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{state === "closed" ? "La fuente confirmó que el aviso cerró."
          : state === "active" ? "Sigue abierto en la fuente." : "Vigencia por confirmar en el aviso original."}</p>
        {state !== "closed" && <a href={entry.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm underline underline-offset-4">
          Ver aviso original <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
        </a>}
      </article>
    )
  })
}

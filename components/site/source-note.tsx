import Link from "next/link"
import { longDate, type SourceNote as SourceNoteData } from "@/lib/data/official"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * «Fuente y fecha»: va bajo cada gráfico y cada cifra destacada.
 * Fuente enlazada, serie, periodo, n, método y enlace a la sección de la metodología.
 */
export function SourceNote({ note, className }: { note: SourceNoteData; className?: string }) {
  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      Fuente:{" "}
      <a href={note.sourceUrl} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-foreground">
        {note.sourceName}
        <span className="sr-only"> (abre en una pestaña nueva)</span>
      </a>
      . {note.series}. Periodo: {note.period}.{note.n !== undefined ? ` n = ${formatNumber(note.n)}.` : ""} {note.method}.
      Descargado el {longDate(note.downloadedAt)}.{" "}
      <Link href={`/metodologia#${note.methodAnchor}`} className="underline underline-offset-2 hover:text-foreground">
        Cómo lo calculamos
      </Link>
    </p>
  )
}

/** Marca para celdas que no cumplen el estándar de calidad del INE. */
export function NoData({ label = "Sin dato suficiente" }: { label?: string }) {
  return (
    <span className="text-muted-foreground" title="No cumple el estándar de calidad del INE (n, grados de libertad o CV)">
      {label}
    </span>
  )
}

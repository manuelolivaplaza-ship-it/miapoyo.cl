import Link from "next/link"
import { formatNumber } from "@/lib/format"
import type { SourceLine as SourceLineData } from "@/lib/ai/cv-types"

/** «Fuente y fecha» para componentes de cliente (SourceNote depende de módulos de servidor). */
export function SourceLine({ note }: { note: SourceLineData }) {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      Fuente:{" "}
      <a href={note.sourceUrl} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-foreground">
        {note.sourceName}
        <span className="sr-only"> (abre en una pestaña nueva)</span>
      </a>
      . {note.series}. Periodo: {note.period}.{note.n !== undefined ? ` n = ${formatNumber(note.n)}.` : ""} {note.method}.
      Descargado el {note.downloadedAtLabel}.{" "}
      <Link href={`/metodologia#${note.methodAnchor}`} className="underline underline-offset-2 hover:text-foreground">
        Cómo lo calculamos
      </Link>
    </p>
  )
}

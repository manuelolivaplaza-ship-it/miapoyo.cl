"use client"

// Celular: acciones del encabezado del editor. Descargar el PDF queda a la vista y el resto
// (deshacer, rehacer, Word y copia de datos) va en el menú «Más». En escritorio se oculta: ahí está la botonera flotante.
import { Loader2Icon, DownloadIcon, EllipsisIcon, FileTextIcon, RedoIcon, UndoIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { downloadWithAnchor, generateFilename } from "@reactive-resume/utils/file"
import { buildDocx } from "@reactive-resume/utils/resume/docx"
import { useCurrentResume, useResumeHistory } from "@rr-web/components/resume/use-resume"
import { createResumePdfBlob } from "@rr-web/libs/resume/pdf-document"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const itemClass = "min-h-11 gap-2 px-3 text-base"

export function MobileEditorActions() {
  const resume = useCurrentResume()
  const { undo, redo, canUndo, canRedo } = useResumeHistory()
  const [printing, setPrinting] = useState(false)

  async function downloadPdf() {
    if (printing) return
    const toastId = toast.loading("Preparando tu PDF…")
    setPrinting(true)
    try {
      downloadWithAnchor(await createResumePdfBlob(resume.data), generateFilename(resume.name, "pdf"))
    } catch {
      toast.error("No pudimos generar el PDF. Intenta de nuevo.")
    } finally {
      setPrinting(false)
      toast.dismiss(toastId)
    }
  }

  async function downloadDocx() {
    try {
      downloadWithAnchor(await buildDocx(resume.data), generateFilename(resume.name, "docx"))
    } catch {
      toast.error("No pudimos generar el Word. Intenta de nuevo.")
    }
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(resume.data, null, 2)], { type: "application/json" })
    downloadWithAnchor(blob, generateFilename(resume.name, "json"))
  }

  return (
    <div className="flex items-center gap-2 md:hidden">
      <button
        type="button"
        aria-label="Descargar PDF"
        title="Descargar PDF"
        disabled={printing}
        onClick={() => void downloadPdf()}
        className="inline-flex size-11 items-center justify-center rounded-full bg-foreground text-background transition-colors hover:bg-foreground/85 disabled:opacity-60"
      >
        {printing ? <Loader2Icon className="size-5 animate-spin" aria-hidden="true" /> : <DownloadIcon className="size-5" aria-hidden="true" />}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Más acciones"
            title="Más acciones"
            className="inline-flex size-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
          >
            <EllipsisIcon className="size-5" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem className={itemClass} disabled={!canUndo} onSelect={() => undo()}>
            <UndoIcon /> Deshacer
          </DropdownMenuItem>
          <DropdownMenuItem className={itemClass} disabled={!canRedo} onSelect={() => redo()}>
            <RedoIcon /> Rehacer
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className={itemClass} onSelect={() => void downloadPdf()}>
            <DownloadIcon /> Descargar PDF
          </DropdownMenuItem>
          <DropdownMenuItem className={itemClass} onSelect={() => void downloadDocx()}>
            <FileTextIcon /> Descargar Word
          </DropdownMenuItem>
          <DropdownMenuItem className={itemClass} onSelect={downloadJson}>
            <FileTextIcon /> Copia de datos (JSON)
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

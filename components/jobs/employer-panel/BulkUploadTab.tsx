"use client"

import { useState } from "react"
import { DownloadIcon, UploadCloudIcon, Undo2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics"
import type { ImportBatchItem } from "./types"

interface UploadPreview {
  batchId?: string
  summary?: { totalRows: number; validRows: number; invalidRows: number; duplicateRows: number }
  rows?: Array<{ rowNumber: number; status: string; title: string; error?: string; duplicateReason?: string }>
  reportCsv?: string
}

export function BulkUploadTab({
  batches,
  onReload,
}: {
  batches: ImportBatchItem[]
  onReload: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<UploadPreview | null>(null)
  const [feedback, setFeedback] = useState("")
  const [error, setError] = useState("")

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const form = new FormData()
      form.append("file", file)
      const res = await fetch("/api/empresas/panel/carga-masiva", {
        method: "POST",
        body: form,
      })
      const data = (await res.json().catch(() => ({}))) as UploadPreview & { message?: string }
      if (!res.ok) {
        setError(data.message ?? "No pudimos procesar el archivo.")
        return
      }
      setPreview(data)
      setFeedback(
        `Archivo validado: ${data.summary?.validRows ?? 0} válidas, ${data.summary?.invalidRows ?? 0} con error, ${data.summary?.duplicateRows ?? 0} duplicadas.`,
      )
      onReload()
    } finally {
      setBusy(false)
      e.target.value = ""
    }
  }

  async function publishBatch(batchId: string) {
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const res = await fetch(`/api/empresas/panel/carga-masiva/${encodeURIComponent(batchId)}/publicar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(data.message ?? "No pudimos publicar el lote.")
        return
      }
      track("employer_bulk_upload", { section: "bulk-upload" })
      setFeedback(data.message ?? "Lote publicado.")
      onReload()
    } finally {
      setBusy(false)
    }
  }

  async function undoBatch(batchId: string) {
    setBusy(true)
    setError("")
    setFeedback("")
    try {
      const res = await fetch(`/api/empresas/panel/carga-masiva/${encodeURIComponent(batchId)}/deshacer`, {
        method: "POST",
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(data.message ?? "No pudimos deshacer el lote.")
        return
      }
      setFeedback(data.message ?? "Lote deshecho.")
      onReload()
    } finally {
      setBusy(false)
    }
  }

  function downloadValidationCsv() {
    if (!preview?.reportCsv) return
    const blob = new Blob([preview.reportCsv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `reporte-validacion-${preview.batchId ?? "lote"}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-black/[0.09] bg-background p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-medium text-foreground">Carga masiva por Excel (.xlsx) o CSV</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Descarga la plantilla oficial con listas desplegables, valida cada fila antes de publicar y deshaz cualquier
              lote durante 24 horas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/empresas/panel/plantilla?formato=xlsx"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-black/25"
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              Plantilla Excel (.xlsx)
            </a>
            <a
              href="/api/empresas/panel/plantilla?formato=csv"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-black/25"
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              Plantilla CSV
            </a>
          </div>
        </div>

        {feedback && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{feedback}</p>}
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/[0.18] bg-[#FAFAFA] p-6 text-center hover:border-black/25">
          <UploadCloudIcon className="size-6 text-muted-foreground" aria-hidden="true" />
          <span className="text-xs font-medium text-foreground">
            {busy ? "Procesando archivo..." : "Selecciona un archivo .xlsx o .csv (máx. 4 MB)"}
          </span>
          <input
            type="file"
            accept=".xlsx,.csv"
            disabled={busy}
            onChange={(e) => void handleUpload(e)}
            className="sr-only"
          />
        </label>

        {preview?.rows && preview.rows.length > 0 && (
          <div className="space-y-3 border-t border-black/[0.06] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-foreground">
                Vista previa ({preview.rows.length} filas analizadas)
              </p>
              <div className="flex flex-wrap gap-2">
                {preview.reportCsv && (
                  <Button type="button" variant="outline" size="sm" onClick={downloadValidationCsv}>
                    Descargar reporte CSV
                  </Button>
                )}
                {preview.batchId && (preview.summary?.validRows ?? 0) > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() => void publishBatch(preview.batchId!)}
                    className="rounded-full bg-[#121210] text-white"
                  >
                    Publicar {preview.summary?.validRows} avisos válidos
                  </Button>
                )}
              </div>
            </div>

            <div className="max-h-60 overflow-auto rounded-xl border border-black/[0.08]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFAFA] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Fila</th>
                    <th className="px-3 py-2">Estado</th>
                    <th className="px-3 py-2">Cargo</th>
                    <th className="px-3 py-2">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 40).map((r) => (
                    <tr key={`${r.rowNumber}-${r.title}`} className="border-t border-black/[0.05]">
                      <td className="px-3 py-1.5">{r.rowNumber}</td>
                      <td className="px-3 py-1.5 font-medium">{r.status}</td>
                      <td className="px-3 py-1.5">{r.title || "—"}</td>
                      <td className="px-3 py-1.5 text-muted-foreground">{r.error ?? r.duplicateReason ?? "OK"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {batches.length > 0 && (
        <div className="rounded-2xl border border-black/[0.09] bg-background p-5 space-y-3">
          <h4 className="text-sm font-medium text-foreground">Historial de cargas masivas</h4>
          <div className="space-y-2">
            {batches.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.08] p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-foreground">{b.file_name}</p>
                  <p className="text-muted-foreground">
                    {b.created_count} creados · {b.error_count} inválidos · {b.skipped_count} omitidos · Estado: {b.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.status === "draft" && b.created_count > 0 && (
                    <Button type="button" size="sm" disabled={busy} onClick={() => void publishBatch(b.id)}>
                      Publicar lote
                    </Button>
                  )}
                  {b.status !== "undone" && (
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void undoBatch(b.id)}>
                      <Undo2Icon className="mr-1 size-3.5" aria-hidden="true" />
                      Deshacer (24h)
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

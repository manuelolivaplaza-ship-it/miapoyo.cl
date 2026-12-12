"use client"

import Link from "next/link"
import { useState } from "react"
import type { ExtractedInboundDraft } from "@/lib/jobs/inbound-draft"

export function ConfirmDraftClient({ token, initial }: { token: string; initial: ExtractedInboundDraft }) {
  const [title, setTitle] = useState(initial.title)
  const [company, setCompany] = useState(initial.company)
  const [comuna, setComuna] = useState(initial.comuna ?? "")
  const [description, setDescription] = useState(initial.description)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [doneMsg, setDoneMsg] = useState("")

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setBusy(true)
    try {
      const res = await fetch("/api/empleos/confirmar-borrador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          title: title.trim(),
          company: company.trim(),
          comuna: comuna.trim() || null,
          description: description.trim(),
        }),
      })
      const json = (await res.json()) as { ok?: boolean; message?: string }
      if (!res.ok || !json.ok) {
        setError(json.message ?? "No pudimos confirmar el borrador.")
        return
      }
      setDoneMsg(json.message ?? "Borrador enviado a moderación.")
    } catch {
      setError("Error de conexión al confirmar el borrador.")
    } finally {
      setBusy(false)
    }
  }

  if (doneMsg) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-950">
        <p className="font-semibold">{doneMsg}</p>
        <p className="text-xs">
          Opcional: si quieres gestionar tus avisos, editarlos o ver estadísticas, puedes crear una cuenta gratuita de empresa en el panel.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/empresas/registro"
            className="inline-flex min-h-10 items-center rounded-full bg-[#121210] px-5 text-xs font-medium text-white"
          >
            Crear cuenta de empresa (opcional)
          </Link>
          <Link
            href="/empleos"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground"
          >
            Ir a empleos
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleConfirm} className="space-y-4 rounded-2xl border border-black/[0.09] bg-background p-6">
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-foreground">Cargo</label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">Empresa</label>
          <input
            type="text"
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">Comuna</label>
          <input
            type="text"
            value={comuna}
            onChange={(e) => setComuna(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-foreground">Descripción</label>
        <textarea
          required
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-black/[0.15] bg-background p-3 text-sm"
        />
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-6 text-sm font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50"
      >
        {busy ? "Enviando..." : "Confirmar y enviar a moderación"}
      </button>
    </form>
  )
}

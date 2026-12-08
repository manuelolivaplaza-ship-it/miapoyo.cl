"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"

export function SourceReviewActions({
  id,
  nombre,
  ats,
  endpoint,
  dominioEmpresa,
  mode,
}: {
  id: string
  nombre?: string
  ats?: string
  endpoint?: string
  dominioEmpresa?: string
  mode: "proposal" | "source"
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")

  async function handle(action: "approve" | "reject") {
    setBusy(true)
    setMsg("")
    try {
      const apiAction =
        mode === "proposal"
          ? action === "approve"
            ? "approve_proposal"
            : "reject_proposal"
          : action === "approve"
            ? "approve_source"
            : "reject_source"
      const res = await fetch("/api/panel/fuentes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, nombre, ats, endpoint, dominioEmpresa, action: apiAction }),
      })
      if (!res.ok) {
        setMsg("No se pudo guardar")
        return
      }
      setMsg(action === "approve" ? "Aprobada" : "Rechazada")
      router.refresh()
    } catch {
      setMsg("Error de red")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => handle("approve")}
        className="inline-flex min-h-8 items-center rounded-full bg-[#121210] px-3 text-xs font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50"
      >
        Aprobar
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => handle("reject")}
        className="inline-flex min-h-8 items-center rounded-full border border-black/[0.15] bg-background px-3 text-xs font-medium text-foreground hover:border-foreground disabled:opacity-50"
      >
        Rechazar
      </button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  )
}

export function PermissionDateInput({ id, initialDate }: { id: string; initialDate?: string }) {
  const router = useRouter()
  const [fecha, setFecha] = useState(initialDate ?? "")
  const [saved, setSaved] = useState(false)

  async function save() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return
    setSaved(false)
    const res = await fetch("/api/panel/fuentes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "set_permission_date", fecha }),
    })
    if (res.ok) {
      setSaved(true)
      router.refresh()
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input
        type="date"
        value={fecha}
        onChange={(e) => setFecha(e.target.value)}
        aria-label={`Fecha de solicitud para ${id}`}
        className="h-8 rounded-lg border border-black/[0.14] bg-background px-2 text-xs"
      />
      <button
        type="button"
        onClick={save}
        className="inline-flex min-h-8 items-center rounded-full border border-black/[0.15] px-2.5 text-xs font-medium hover:border-foreground"
      >
        Guardar
      </button>
      {saved && <span className="text-[11px] text-muted-foreground">Guardado</span>}
    </div>
  )
}

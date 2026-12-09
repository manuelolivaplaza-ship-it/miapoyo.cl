"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function RegisterClaimForm({ onSuccess }: { onSuccess: () => void }) {
  const [mode, setMode] = useState<"register" | "claim">("register")
  const [companyName, setCompanyName] = useState("")
  const [rut, setRut] = useState("")
  const [website, setWebsite] = useState("")
  const [targetSlug, setTargetSlug] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")
  const [err, setErr] = useState("")

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg("")
    setErr("")
    try {
      const payload =
        mode === "register"
          ? { action: "register", companyName, rut, website }
          : { action: "claim", companySlug: targetSlug, rut, website }
      const res = await fetch("/api/empresas/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setErr(data.message ?? "No pudimos completar la solicitud.")
        return
      }
      setMsg(data.message ?? "Empresa registrada.")
      onSuccess()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-black/[0.09] bg-background p-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`min-h-9 rounded-full px-4 text-xs font-medium ${
            mode === "register" ? "bg-[#121210] text-white" : "border border-black/[0.12] bg-background"
          }`}
        >
          Registrar nueva empresa
        </button>
        <button
          type="button"
          onClick={() => setMode("claim")}
          className={`min-h-9 rounded-full px-4 text-xs font-medium ${
            mode === "claim" ? "bg-[#121210] text-white" : "border border-black/[0.12] bg-background"
          }`}
        >
          Reclamar empresa existente
        </button>
      </div>

      {msg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{msg}</p>}
      {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{err}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        {mode === "register" ? (
          <div className="space-y-1">
            <Label htmlFor="reg-company-name" className="text-xs">Razón social / Nombre</Label>
            <Input
              id="reg-company-name"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ej: Inversiones Sur SpA"
            />
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="claim-slug" className="text-xs">Slug de la ficha</Label>
            <Input
              id="claim-slug"
              required
              value={targetSlug}
              onChange={(e) => setTargetSlug(e.target.value)}
              placeholder="Ej: empresa-ejemplo"
            />
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="reg-rut" className="text-xs">RUT empresa</Label>
          <Input
            id="reg-rut"
            required
            value={rut}
            onChange={(e) => setRut(e.target.value)}
            placeholder="76.123.456-7"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="reg-web" className="text-xs">Sitio web HTTPS</Label>
          <Input
            id="reg-web"
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://tuempresa.cl"
          />
        </div>
      </div>

      <Button type="submit" disabled={busy} className="rounded-full bg-[#121210] text-white hover:bg-[#121210]/90">
        {busy ? "Guardando..." : mode === "register" ? "Crear cuenta de empresa" : "Reclamar ficha"}
      </Button>
    </form>
  )
}

"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { EmployerFeedItem } from "./types"

export function FeedsAtsTab({
  feeds,
  onReload,
}: {
  feeds: EmployerFeedItem[]
  onReload: () => void
}) {
  const [feedUrl, setFeedUrl] = useState("")
  const [format, setFormat] = useState<"json" | "xml">("json")
  const [rightsDeclared, setRightsDeclared] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")
  const [err, setErr] = useState("")

  async function addFeed(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg("")
    setErr("")
    try {
      const res = await fetch("/api/empresas/panel/feeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedUrl, format, rightsDeclared, syncNow: true }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        message?: string
        syncResult?: { message?: string }
      }
      if (!res.ok) {
        setErr(data.message ?? "No pudimos registrar el feed.")
        return
      }
      setMsg(data.syncResult?.message ?? "Feed registrado y sincronizado.")
      setFeedUrl("")
      onReload()
    } finally {
      setBusy(false)
    }
  }

  async function pauseFeed(id: string) {
    setBusy(true)
    setErr("")
    try {
      const res = await fetch(`/api/empresas/panel/feeds?id=${encodeURIComponent(id)}`, { method: "DELETE" })
      if (res.ok) onReload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={addFeed} className="space-y-4 rounded-2xl border border-black/[0.09] bg-background p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-medium text-foreground">Feeds JSON / XML propios</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Sincroniza tus vacantes desde una URL HTTPS pública. Si un aviso desaparece en 2 sincronizaciones
              seguidas se cierra automáticamente.
            </p>
          </div>
          <Link
            href="/empresas/conectar"
            className="inline-flex min-h-9 items-center rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-foreground"
          >
            Conectar ATS (Buk, Greenhouse, Lever…)
          </Link>
        </div>

        {msg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{msg}</p>}
        {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{err}</p>}

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <Input
              required
              type="url"
              placeholder="https://tuempresa.cl/empleos/feed.json"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
            />
          </div>
          <NativeSelect value={format} onChange={(e) => setFormat(e.target.value as "json" | "xml")}>
            <NativeSelectOption value="json">JSON</NativeSelectOption>
            <NativeSelectOption value="xml">XML</NativeSelectOption>
          </NativeSelect>
          <Button type="submit" disabled={busy || !rightsDeclared} className="rounded-full bg-[#121210] text-white">
            {busy ? "Sincronizando..." : "Registrar y sincronizar"}
          </Button>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-muted-foreground">
          <Checkbox checked={rightsDeclared} onCheckedChange={(v) => setRightsDeclared(Boolean(v))} />
          <span>
            Declaro que los avisos publicados en este feed pertenecen a nuestra empresa y autorizo su difusión en
            MiApoyo.cl.
          </span>
        </label>
      </form>

      {feeds.length > 0 && (
        <div className="rounded-2xl border border-black/[0.09] bg-background p-5 space-y-2">
          <h4 className="text-sm font-medium text-foreground">Feeds configurados</h4>
          {feeds.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.08] p-3 text-xs"
            >
              <div>
                <p className="font-medium text-foreground">{f.feed_url}</p>
                <p className="text-muted-foreground">
                  {f.format.toUpperCase()} · Estado: {f.status} · Activos: {f.offers_active_count} · Último resultado:{" "}
                  {f.last_result ?? "pendiente"}
                </p>
                {f.last_error && <p className="text-red-700">{f.last_error}</p>}
              </div>
              {f.status === "active" && (
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void pauseFeed(f.id)}>
                  Pausar feed
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

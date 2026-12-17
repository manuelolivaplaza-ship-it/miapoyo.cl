"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { track } from "@/lib/analytics"
import type { EmployerFeedItem } from "./types"

const ATS_PROVIDER_OPTIONS = [
  { id: "greenhouse", name: "Greenhouse" },
  { id: "lever", name: "Lever" },
  { id: "ashby", name: "Ashby" },
  { id: "workable", name: "Workable" },
  { id: "smartrecruiters", name: "SmartRecruiters" },
  { id: "teamtailor", name: "Teamtailor" },
  { id: "bamboohr", name: "BambooHR" },
  { id: "buk", name: "Buk" },
] as const

const ATS_AUTHORIZATION_TEXT =
  "Autorizo expresamente a MiApoyo.cl a consultar de forma periódica las vacantes públicas publicadas en nuestro sistema de reclutamiento (ATS), mostrarlas en el catálogo de empleos con atribución a nuestra empresa, utilizar sus requisitos para cálculo de calce, alertas y adaptación de CV, y dirigir a las personas postulantes hacia nuestro portal oficial. Esta autorización puede revocarse en cualquier momento con un clic desde el panel de empresas."

export function FeedsAtsTab({
  feeds,
  preloadedAts,
  onReload,
}: {
  feeds: EmployerFeedItem[]
  preloadedAts?: { provider: string; slug: string }
  onReload: () => void
}) {
  const initialProvider =
    preloadedAts?.provider && ATS_PROVIDER_OPTIONS.some((p) => p.id === preloadedAts.provider)
      ? preloadedAts.provider
      : "greenhouse"
  const [atsProvider, setAtsProvider] = useState(initialProvider)
  const [atsSlug, setAtsSlug] = useState(preloadedAts?.slug ?? "")
  const [bukApiKey, setBukApiKey] = useState("")
  const [atsAuthorized, setAtsAuthorized] = useState(false)
  const [atsBusy, setAtsBusy] = useState(false)
  const [atsMsg, setAtsMsg] = useState("")
  const [atsErr, setAtsErr] = useState("")

  const [feedUrl, setFeedUrl] = useState("")
  const [format, setFormat] = useState<"json" | "xml">("json")
  const [rightsDeclared, setRightsDeclared] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")
  const [err, setErr] = useState("")

  async function connectAts(e: React.FormEvent) {
    e.preventDefault()
    setAtsBusy(true)
    setAtsMsg("")
    setAtsErr("")
    try {
      const res = await fetch("/api/empresas/conectar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          provider: atsProvider,
          portalSlugOrToken: atsSlug,
          ...(atsProvider === "buk" && bukApiKey.trim() ? { apiKey: bukApiKey.trim() } : {}),
          authorizationAccepted: atsAuthorized,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setAtsErr(data.message ?? "No pudimos conectar el ATS.")
        return
      }
      track("employer_ats_connect_done", { section: atsProvider })
      setAtsMsg(data.message ?? "Conexión ATS activada.")
      setBukApiKey("")
      onReload()
    } finally {
      setAtsBusy(false)
    }
  }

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
      <form onSubmit={connectAts} className="space-y-4 rounded-2xl border border-black/[0.09] bg-background p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-medium text-foreground">Conectar ATS en 1 clic</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Autoriza tu tablero público de Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR
              o Buk para sincronizar tus vacantes directamente.
            </p>
          </div>
          <Link
            href="/empresas/conectar"
            className="inline-flex min-h-9 items-center rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-black/25"
          >
            Abrir asistente completo
          </Link>
        </div>

        {atsMsg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{atsMsg}</p>}
        {atsErr && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{atsErr}</p>}

        <div className="grid gap-3 sm:grid-cols-4">
          <NativeSelect value={atsProvider} onChange={(e) => setAtsProvider(e.target.value)}>
            {ATS_PROVIDER_OPTIONS.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <div className="sm:col-span-2">
            <Input
              required
              type="text"
              placeholder="Identificador o subdominio ATS (ej. miempresa)"
              value={atsSlug}
              onChange={(e) => setAtsSlug(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            disabled={atsBusy || !atsAuthorized || !atsSlug.trim()}
            className="rounded-full bg-[#121210] text-white"
          >
            {atsBusy ? "Conectando..." : "Autorizar y conectar"}
          </Button>
        </div>

        {atsProvider === "buk" && (
          <Input
            required
            type="password"
            placeholder="API key de solo lectura (módulo Selección Buk)"
            value={bukApiKey}
            onChange={(e) => setBukApiKey(e.target.value)}
          />
        )}

        <label className="flex items-start gap-2.5 text-xs text-muted-foreground">
          <Checkbox checked={atsAuthorized} onCheckedChange={(v) => setAtsAuthorized(Boolean(v))} />
          <span>{ATS_AUTHORIZATION_TEXT}</span>
        </label>
      </form>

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
            className="inline-flex min-h-9 items-center rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-black/25"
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

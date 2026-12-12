"use client"

import { ArrowRightIcon, Building2Icon, LoaderCircleIcon, MailCheckIcon, ShieldAlertIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { EmployerAuthLayout } from "../auth-layout"
import { BTN_PRIMARY, BTN_SOFT, INPUT } from "./ui"

export function PanelLogin({ initialError, validating }: { initialError?: string; validating?: boolean }) {
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError ?? "")
  const [notFound, setNotFound] = useState(false)
  const [sent, setSent] = useState<{ email: string; previewUrl?: string } | null>(null)

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    setBusy(true)
    setError("")
    setNotFound(false)
    try {
      const res = await fetch("/api/empresas/panel/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      })
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; previewUrl?: string; code?: string }
      if (!res.ok || !json.ok) {
        if (res.status === 404) setNotFound(true)
        else setError(json.message ?? "No pudimos enviar el enlace. Intenta de nuevo.")
        return
      }
      setSent({ email: email.trim(), previewUrl: json.previewUrl })
    } catch {
      setError("Sin conexión. Revisa tu internet e intenta de nuevo.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <EmployerAuthLayout>
      <div className="mx-auto w-full max-w-[25rem]">
        {validating ? (
          <div role="status" className="flex flex-col items-center text-center">
            <LoaderCircleIcon className="size-8 animate-spin text-muted-foreground" aria-hidden="true" />
            <p className="mt-4 text-lg font-medium text-foreground">Validando tu enlace…</p>
            <p className="mt-1 text-sm text-muted-foreground">Un segundo y entras a tu panel.</p>
          </div>
        ) : sent ? (
          <div role="status">
            <span className="grid size-12 place-items-center rounded-2xl bg-[var(--app-mint-soft)] text-[#0b7a57]">
              <MailCheckIcon className="size-6" aria-hidden="true" />
            </span>
            <h1 className="display mt-6 text-[2.25rem] leading-[1.05] tracking-[-0.02em] text-foreground">Revisa tu correo</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Enviamos un enlace de acceso a <span className="font-medium text-foreground">{sent.email}</span>. Ábrelo en este
              equipo para entrar. Vence en 15 minutos.
            </p>
            {sent.previewUrl && (
              <p className="mt-5 rounded-2xl bg-[var(--app-sky-soft)] p-4 text-xs break-all text-[#0c6aa8]">
                Desarrollo, sin correo configurado:{" "}
                <a href={sent.previewUrl} className="font-medium underline">
                  abrir el enlace de acceso
                </a>
              </p>
            )}
            <div className="mt-8 flex flex-wrap gap-2">
              <button type="button" onClick={() => void submit()} disabled={busy} className={BTN_SOFT}>
                {busy ? "Reenviando…" : "Reenviar enlace"}
              </button>
              <button type="button" onClick={() => setSent(null)} className={cn(BTN_SOFT, "shadow-none")}>
                Usar otro correo
              </button>
            </div>
            <p className="mt-6 text-xs leading-relaxed text-muted-foreground">¿No llega? Revisa la carpeta de spam o promociones.</p>
          </div>
        ) : (
          <>
            <h1 className="display text-[2.4rem] leading-[1.03] tracking-[-0.02em] text-foreground sm:text-[2.75rem]">
              Entra a tu panel
              <br />
              de empresa
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              <span className="text-foreground">Sin contraseñas.</span> Escribe tu correo de trabajo y te enviamos un enlace para
              entrar.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-3">
              <label htmlFor="employer-email" className="block text-[13px] font-medium text-foreground">
                Correo de trabajo
              </label>
              <input
                id="employer-email"
                type="email"
                required
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@tuempresa.cl"
                className={cn(INPUT, "min-h-12 text-[15px]")}
              />
              <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "min-h-12 w-full text-[15px]")}>
                {busy ? "Enviando…" : "Enviarme el enlace"}
                {!busy && <ArrowRightIcon className="size-4" aria-hidden="true" />}
              </button>
            </form>

            {error && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl bg-[var(--app-rose-soft)] p-4 text-sm text-[#b4233a]">
                <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}

            {notFound ? (
              <div role="alert" className="mt-6 rounded-[1.5rem] bg-[#f4f5f7] p-5">
                <p className="text-[15px] font-medium text-foreground">No encontramos una empresa con ese correo</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  Si es tu primera vez, registra tu empresa: toma un minuto y es gratis. Si tu equipo ya la registró, pide que te
                  inviten desde su panel.
                </p>
                <Link href={`/empresas/registro?correo=${encodeURIComponent(email.trim())}`} className={cn(BTN_PRIMARY, "mt-4")}>
                  Registrar mi empresa
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="mt-10 flex items-center gap-4 rounded-[1.5rem] bg-[#f4f5f7] p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.06)]">
                  <Building2Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">¿Primera vez?</span>
                  <span className="block text-[13px] text-muted-foreground">Registra tu empresa gratis en un minuto.</span>
                </span>
                <Link href="/empresas/registro" className={cn(BTN_SOFT, "min-h-9 px-3.5 text-[13px]")}>
                  Registrarme
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </EmployerAuthLayout>
  )
}

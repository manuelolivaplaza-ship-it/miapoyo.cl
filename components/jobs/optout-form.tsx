"use client"

import { useEffect, useState } from "react"
import { CheckCircle2Icon, Loader2Icon, ShieldCheckIcon } from "lucide-react"

type VerificationMethod = "email" | "dns" | "file"
type OptoutScope = "all" | "logo"

interface PendingResponse {
  ok: true
  status: "pending"
  method: VerificationMethod
  domain: string
  scope?: OptoutScope
  emailSent?: boolean
  previewUrl?: string
  txtHost?: string
  txtValue?: string
  fileUrl?: string
  fileContent?: string
  token?: string
}

export function OptoutForm({
  initialToken,
  initialDomain,
  initialScope,
}: {
  initialToken?: string
  initialDomain?: string
  initialScope?: OptoutScope
}) {
  const [domain, setDomain] = useState(initialDomain ?? "")
  const [contactEmail, setContactEmail] = useState("")
  const [method, setMethod] = useState<VerificationMethod>("email")
  const [scope, setScope] = useState<OptoutScope>(initialScope ?? "all")
  const [hideName, setHideName] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [verifying, setVerifying] = useState(Boolean(initialToken && initialDomain))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingResponse | null>(null)
  const [confirmedDomain, setConfirmedDomain] = useState<string | null>(null)
  const [confirmedScope, setConfirmedScope] = useState<OptoutScope>(initialScope ?? "all")

  useEffect(() => {
    if (!initialToken || !initialDomain) return
    let cancelled = false
    fetch(
      `/api/empresas/retirar?domain=${encodeURIComponent(initialDomain)}&token=${encodeURIComponent(initialToken)}`,
      { cache: "no-store" },
    )
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean
          domain?: string
          scope?: OptoutScope
          error?: string
        }
        if (cancelled) return
        if (res.ok && data.ok) {
          setConfirmedDomain(data.domain ?? initialDomain)
          if (data.scope) setConfirmedScope(data.scope)
        } else {
          setError(data.error ?? "No pudimos confirmar el enlace de retiro.")
        }
      })
      .catch(() => {
        if (!cancelled) setError("Error de red al confirmar el enlace de retiro.")
      })
      .finally(() => {
        if (!cancelled) setVerifying(false)
      })
    return () => {
      cancelled = true
    }
  }, [initialToken, initialDomain])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    setPending(null)

    try {
      const res = await fetch("/api/empresas/retirar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain, contactEmail, method, hideName: scope === "all" ? hideName : false, scope }),
      })
      const data = (await res.json().catch(() => ({}))) as PendingResponse & { error?: string }
      if (!res.ok) {
        setError(data.error ?? "No pudimos procesar tu solicitud.")
        return
      }
      setPending(data)
    } catch {
      setError("Error de conexión. Intenta nuevamente en unos segundos.")
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerifyTechnical(action: "dns" | "file") {
    if (!pending?.token || !pending.domain) return
    setVerifying(true)
    setError(null)
    try {
      const res = await fetch(
        `/api/empresas/retirar?action=${action}&domain=${encodeURIComponent(pending.domain)}&token=${encodeURIComponent(pending.token)}`,
        { cache: "no-store" },
      )
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        domain?: string
        scope?: OptoutScope
        error?: string
      }
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Aún no pudimos verificar el dominio.")
        return
      }
      setConfirmedDomain(data.domain ?? pending.domain)
      if (data.scope) setConfirmedScope(data.scope)
      else if (pending.scope) setConfirmedScope(pending.scope)
      setPending(null)
    } catch {
      setError("Error de red al verificar el dominio.")
    } finally {
      setVerifying(false)
    }
  }

  if (confirmedDomain) {
    const logoOnly = confirmedScope === "logo"
    return (
      <div className="rounded-2xl border border-black/[0.12] bg-[#FAFAFA] p-6 sm:p-8" role="status">
        <div className="flex items-start gap-3">
          <CheckCircle2Icon className="mt-0.5 size-6 shrink-0 text-foreground" aria-hidden="true" />
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-foreground">
              {logoOnly ? "Retiro de logo confirmado" : "Retiro permanente confirmado"}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {logoOnly ? (
                <>
                  El logo asociado a <strong className="text-foreground">{confirmedDomain}</strong> fue retirado y quedó
                  excluido de futuras descargas. Los avisos de tu empresa siguen publicados con monograma.
                </>
              ) : (
                <>
                  Todos los avisos asociados a <strong className="text-foreground">{confirmedDomain}</strong> fueron
                  retirados del catálogo de MiApoyo.cl y el dominio quedó excluido de futuras consultas.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (verifying && initialToken) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border p-6" role="status">
        <Loader2Icon className="size-5 animate-spin text-foreground" aria-hidden="true" />
        <p className="text-sm text-foreground">Confirmando solicitud de retiro...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-black/[0.1] bg-background p-6 sm:p-8">
        <div>
          <label htmlFor="optout-domain" className="block text-sm font-medium text-foreground">
            Dominio de la empresa
          </label>
          <input
            id="optout-domain"
            name="domain"
            type="text"
            required
            placeholder="tuempresa.cl"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-lg border border-black/[0.18] bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Sin https:// ni rutas. Retiraremos todos los avisos cuyo enlace apunte a este dominio o sus subdominios.
          </p>
        </div>

        <div>
          <label htmlFor="optout-email" className="block text-sm font-medium text-foreground">
            Correo de contacto
          </label>
          <input
            id="optout-email"
            name="contactEmail"
            type="email"
            required
            placeholder="equipo@tuempresa.cl"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-lg border border-black/[0.18] bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none"
          />
          {method === "email" && (
            <p className="mt-1 text-xs text-muted-foreground">
              Debe ser un correo corporativo del mismo dominio indicado arriba.
            </p>
          )}
        </div>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-foreground">¿Qué deseas retirar?</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                {
                  id: "all",
                  label: "Todos los avisos y el logo",
                  desc: "Retira vacantes y logo del dominio.",
                },
                {
                  id: "logo",
                  label: "Solo el logo de la empresa",
                  desc: "Mantiene los avisos con monograma.",
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className={`flex min-h-11 cursor-pointer flex-col rounded-xl border p-3.5 text-sm transition-colors ${
                  scope === opt.id
                    ? "border-black/40 bg-[#FAFAFA]"
                    : "border-black/[0.12] bg-background hover:border-black/[0.3]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="scope"
                    value={opt.id}
                    checked={scope === opt.id}
                    onChange={() => setScope(opt.id)}
                    className="size-4 accent-[#121210]"
                  />
                  <span className="font-medium text-foreground">{opt.label}</span>
                </div>
                <span className="mt-1 pl-6 text-xs text-muted-foreground">{opt.desc}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-foreground">Método de verificación</legend>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {(
              [
                { id: "email", label: "Correo del dominio", desc: "Enlace de un solo uso" },
                { id: "dns", label: "Registro DNS TXT", desc: "_miapoyo.tuempresa.cl" },
                { id: "file", label: "Archivo .well-known", desc: "miapoyo-optout.txt" },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className={`flex min-h-11 cursor-pointer flex-col rounded-xl border p-3.5 text-sm transition-colors ${
                  method === opt.id
                    ? "border-black/40 bg-[#FAFAFA]"
                    : "border-black/[0.12] bg-background hover:border-black/[0.3]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="method"
                    value={opt.id}
                    checked={method === opt.id}
                    onChange={() => setMethod(opt.id)}
                    className="size-4 accent-[#121210]"
                  />
                  <span className="font-medium text-foreground">{opt.label}</span>
                </div>
                <span className="mt-1 pl-6 text-xs text-muted-foreground">{opt.desc}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {scope === "all" && (
          <label className="flex min-h-11 cursor-pointer items-start gap-2.5 pt-1 text-sm text-foreground">
            <input
              type="checkbox"
              checked={hideName}
              onChange={(e) => setHideName(e.target.checked)}
              className="mt-0.5 size-4 accent-[#121210]"
            />
            <span>Ocultar el nombre de nuestra empresa en el registro público de fuentes (/fuentes).</span>
          </label>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white transition-colors hover:bg-[#121210]/85 disabled:opacity-60"
        >
          {submitting && <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />}
          {submitting
            ? "Procesando solicitud..."
            : scope === "logo"
              ? "Ocultar logo y enviar verificación"
              : "Ocultar avisos y enviar verificación"}
        </button>
      </form>

      {pending && (
        <div className="space-y-4 rounded-2xl border border-black/[0.14] bg-[#FAFAFA] p-6 sm:p-8" role="status">
          <div className="flex items-start gap-3">
            <ShieldCheckIcon className="mt-0.5 size-6 shrink-0 text-foreground" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                {pending.scope === "logo"
                  ? `Logo oculto de inmediato para ${pending.domain}`
                  : `Avisos ocultos de inmediato para ${pending.domain}`}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {pending.scope === "logo" ? (
                  <>
                    Ocultamos preventivamente el logo de <strong className="text-foreground">{pending.domain}</strong>{" "}
                    durante 7 días manteniendo tus avisos con monograma. Completa la verificación para hacer el retiro
                    permanente.
                  </>
                ) : (
                  <>
                    Ocultamos preventivamente todos los avisos de{" "}
                    <strong className="text-foreground">{pending.domain}</strong> durante 7 días. Completa la
                    verificación para hacer el retiro permanente.
                  </>
                )}
              </p>
            </div>
          </div>

          {pending.method === "email" && (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                {pending.emailSent
                  ? "Enviamos un enlace de verificación de un solo uso al correo indicado. Revisa tu bandeja de entrada."
                  : "Enlace de verificación generado. Si estás en entorno local sin correo configurado, usa el enlace de vista previa:"}
              </p>
              {pending.previewUrl && (
                <p className="break-all rounded-lg border bg-background p-3 font-mono text-xs text-foreground">
                  <a href={pending.previewUrl} className="underline underline-offset-4">
                    {pending.previewUrl}
                  </a>
                </p>
              )}
            </div>
          )}

          {pending.method === "dns" && pending.txtHost && pending.txtValue && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                Agrega el siguiente registro <strong className="text-foreground">TXT</strong> en la zona DNS de tu dominio:
              </p>
              <dl className="space-y-2 rounded-xl border bg-background p-4 text-xs">
                <div>
                  <dt className="font-semibold text-foreground">Host / Nombre</dt>
                  <dd className="mt-0.5 break-all font-mono text-muted-foreground">{pending.txtHost}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Valor</dt>
                  <dd className="mt-0.5 break-all font-mono text-muted-foreground">{pending.txtValue}</dd>
                </div>
              </dl>
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyTechnical("dns")}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85 disabled:opacity-60"
              >
                {verifying && <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />}
                Verificar registro DNS ahora
              </button>
            </div>
          )}

          {pending.method === "file" && pending.fileUrl && pending.fileContent && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                Publica un archivo de texto plano en la siguiente URL con el código indicado:
              </p>
              <dl className="space-y-2 rounded-xl border bg-background p-4 text-xs">
                <div>
                  <dt className="font-semibold text-foreground">URL del archivo</dt>
                  <dd className="mt-0.5 break-all font-mono text-muted-foreground">{pending.fileUrl}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Contenido exacto</dt>
                  <dd className="mt-0.5 break-all font-mono text-muted-foreground">{pending.fileContent}</dd>
                </div>
              </dl>
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyTechnical("file")}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85 disabled:opacity-60"
              >
                {verifying && <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />}
                Verificar archivo ahora
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

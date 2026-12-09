"use client"

import { CheckCircle2Icon, EyeIcon, Link2Icon, ShieldAlertIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { getTurnstileToken, turnstileSiteKey } from "@/lib/ai/turnstile-client"
import { extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"

export interface AtsProviderOption {
  id: string
  name: string
  placeholder: string
  hint: string
}

interface PreviewOfferItem {
  id: string
  title: string
  location?: string
  datePosted: string
  url: string
}

interface Props {
  providers: readonly AtsProviderOption[]
  authorizationVersion: string
  authorizationText: string
}

export function AtsConnectForm({ providers, authorizationVersion, authorizationText }: Props) {
  const baseId = useId()
  const [provider, setProvider] = useState(providers[0]?.id ?? "greenhouse")
  const [portalSlug, setPortalSlug] = useState("")
  const [bukApiKey, setBukApiKey] = useState("")
  const [companyName, setCompanyName] = useState("")
  const [companyRut, setCompanyRut] = useState("")
  const [contactName, setContactName] = useState("")
  const [contactRole, setContactRole] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [authorizationAccepted, setAuthorizationAccepted] = useState(false)
  const [websiteHp, setWebsiteHp] = useState("")

  const startedAtRef = useRef<number>(0)
  const botRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    startedAtRef.current = Date.now()
  }, [])

  const [previewBusy, setPreviewBusy] = useState(false)
  const [previewError, setPreviewError] = useState("")
  const [previewResult, setPreviewResult] = useState<{
    totalFound: number
    offers: PreviewOfferItem[]
  } | null>(null)

  const [submitBusy, setSubmitBusy] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const [devVerifyUrl, setDevVerifyUrl] = useState("")

  const selectedProvider = providers.find((p) => p.id === provider) ?? providers[0]
  const rutCheck = companyRut.trim() ? validateChileanRut(companyRut) : null
  const emailDomain = extractEmailDomain(contactEmail)
  const isCorpEmail = isCorporateEmailDomain(emailDomain)

  async function handlePreview() {
    setPreviewError("")
    setPreviewResult(null)
    if (!portalSlug.trim()) {
      setPreviewError("Ingresa el identificador o subdominio de tu ATS para previsualizar.")
      return
    }
    setPreviewBusy(true)
    try {
      const res = await fetch("/api/empresas/conectar?action=preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          provider,
          portalSlugOrToken: portalSlug.trim(),
          ...(provider === "buk" ? { apiKey: bukApiKey.trim() } : {}),
        }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        totalFound?: number
        offers?: PreviewOfferItem[]
        error?: string
        message?: string
      }
      if (!res.ok || !json.ok) {
        setPreviewError(json.error ?? json.message ?? "No pudimos leer el tablero público.")
        return
      }
      setPreviewResult({
        totalFound: json.totalFound ?? 0,
        offers: json.offers ?? [],
      })
    } catch {
      setPreviewError("Error de conexión al consultar el ATS.")
    } finally {
      setPreviewBusy(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitError("")
    setSuccessMsg("")
    setDevVerifyUrl("")

    if (provider === "buk" && !bukApiKey.trim()) {
      setSubmitError("Para conectar Buk debes ingresar la API key de lectura del módulo Selección.")
      return
    }
    if (!rutCheck?.valid) {
      setSubmitError("Ingresa un RUT de empresa chileno válido (ej. 76.123.456-7).")
      return
    }
    if (!isCorpEmail) {
      setSubmitError("Usa un correo corporativo propio de tu empresa (no Gmail, Hotmail o Yahoo).")
      return
    }
    if (!authorizationAccepted) {
      setSubmitError("Debes aceptar la autorización expresa para conectar el ATS.")
      return
    }

    setSubmitBusy(true)
    try {
      const turnstileToken =
        turnstileSiteKey && botRef.current ? await getTurnstileToken(botRef.current).catch(() => null) : null

      const res = await fetch("/api/empresas/conectar?action=connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          companyName: companyName.trim(),
          companyRut: companyRut.trim(),
          contactName: contactName.trim(),
          contactRole: contactRole.trim(),
          contactEmail: contactEmail.trim(),
          provider,
          portalSlugOrToken: portalSlug.trim(),
          ...(provider === "buk" ? { apiKey: bukApiKey.trim() } : {}),
          authorizationAccepted: true,
          website_hp: websiteHp,
          startedAt: startedAtRef.current,
          turnstileToken,
        }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        message?: string
        previewUrl?: string
      }
      if (!res.ok || !json.ok) {
        setSubmitError(json.message ?? "No pudimos registrar la conexión ATS.")
        return
      }
      setSuccessMsg(json.message ?? "Solicitud registrada. Revisa tu correo corporativo para confirmar.")
      if (json.previewUrl) setDevVerifyUrl(json.previewUrl)
    } catch {
      setSubmitError("Error de conexión al enviar la autorización.")
    } finally {
      setSubmitBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 rounded-2xl border border-black/[0.09] bg-background p-6 sm:p-8">
      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`${baseId}-hp`}>Sitio web adicional</label>
        <input
          id={`${baseId}-hp`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHp}
          onChange={(e) => setWebsiteHp(e.target.value)}
        />
      </div>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-foreground">1. Selecciona y previsualiza tu ATS</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-provider`} className="block text-xs font-medium text-foreground">
              Plataforma ATS
            </label>
            <select
              id={`${baseId}-provider`}
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value)
                setPreviewResult(null)
                setPreviewError("")
              }}
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-slug`} className="block text-xs font-medium text-foreground">
              Identificador / subdominio público
            </label>
            <div className="flex gap-2">
              <input
                id={`${baseId}-slug`}
                type="text"
                required
                value={portalSlug}
                onChange={(e) => setPortalSlug(e.target.value)}
                placeholder={selectedProvider?.placeholder ?? "tu-empresa"}
                className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={handlePreview}
                disabled={previewBusy}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-black/[0.15] bg-[#FAFAFA] px-4 text-xs font-medium text-foreground hover:border-foreground disabled:opacity-50"
              >
                <EyeIcon className="size-3.5" aria-hidden="true" />
                <span>{previewBusy ? "Leyendo..." : "Previsualizar"}</span>
              </button>
            </div>
            {selectedProvider?.hint && <p className="text-xs text-muted-foreground">{selectedProvider.hint}</p>}
          </div>
        </div>

        {provider === "buk" && (
          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-buk-key`} className="block text-xs font-medium text-foreground">
              API key de Buk (permiso de solo lectura en módulo Selección)
            </label>
            <input
              id={`${baseId}-buk-key`}
              type="password"
              required
              autoComplete="off"
              value={bukApiKey}
              onChange={(e) => setBukApiKey(e.target.value)}
              placeholder="Pega aquí tu API key generada en Buk"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
            <p className="text-xs text-muted-foreground">
              Se guarda cifrada en el servidor y se usa únicamente para leer procesos de selección abiertos y publicados. Puedes revocarla con un clic.
            </p>
          </div>
        )}

        {previewError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
            {previewError}
          </div>
        )}

        {previewResult && (
          <div className="space-y-2 rounded-xl border border-black/[0.09] bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold text-foreground">
              Vacantes públicas detectadas: {previewResult.totalFound}
              {previewResult.totalFound > 10 ? " (mostrando las primeras 10)" : ""}
            </p>
            {previewResult.offers.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                El tablero respondió correctamente, pero no tiene vacantes públicas abiertas en este momento.
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.06] text-xs">
                {previewResult.offers.map((offer) => (
                  <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="font-medium text-foreground">{offer.title}</span>
                    <span className="text-muted-foreground">
                      {[offer.location, offer.datePosted].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4 border-t border-black/[0.08] pt-6">
        <h2 className="text-base font-semibold text-foreground">2. Datos de la empresa y representante</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-company`} className="block text-xs font-medium text-foreground">
              Razón social o nombre de la empresa
            </label>
            <input
              id={`${baseId}-company`}
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ej. Servicios Austral SpA"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-rut`} className="block text-xs font-medium text-foreground">
              RUT de la empresa
            </label>
            <input
              id={`${baseId}-rut`}
              type="text"
              required
              value={companyRut}
              onChange={(e) => setCompanyRut(e.target.value)}
              placeholder="Ej. 76.123.456-7"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
            {rutCheck && (
              <p className={`text-xs ${rutCheck.valid ? "text-emerald-700" : "text-red-700"}`}>
                {rutCheck.valid ? `RUT válido: ${rutCheck.formatted}` : "RUT inválido: revisa el dígito verificador."}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-contact-name`} className="block text-xs font-medium text-foreground">
              Nombre completo de quien autoriza
            </label>
            <input
              id={`${baseId}-contact-name`}
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Nombre y apellido"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${baseId}-contact-role`} className="block text-xs font-medium text-foreground">
              Cargo en la empresa
            </label>
            <input
              id={`${baseId}-contact-role`}
              type="text"
              required
              value={contactRole}
              onChange={(e) => setContactRole(e.target.value)}
              placeholder="Ej. Jefatura de Personas / Selección"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor={`${baseId}-email`} className="block text-xs font-medium text-foreground">
              Correo corporativo (recibirás el enlace de confirmación)
            </label>
            <input
              id={`${baseId}-email`}
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="personas@tuempresa.cl"
              className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
            />
            {contactEmail.includes("@") && !isCorpEmail && (
              <p className="text-xs text-amber-800">
                Debes usar un correo con dominio corporativo propio (no Gmail, Hotmail o Yahoo).
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3 border-t border-black/[0.08] pt-6">
        <h2 className="text-base font-semibold text-foreground">
          3. Autorización expresa ({authorizationVersion})
        </h2>
        <div className="rounded-xl border border-black/[0.09] bg-[#FAFAFA] p-4 text-xs leading-relaxed text-muted-foreground">
          {authorizationText}
        </div>
        <label className="flex min-h-10 cursor-pointer items-start gap-2.5 text-xs text-foreground sm:text-sm">
          <input
            type="checkbox"
            checked={authorizationAccepted}
            onChange={(e) => setAuthorizationAccepted(e.target.checked)}
            className="mt-0.5 size-4 rounded border-black/30"
          />
          <span>
            Declaro representar a la empresa indicada y acepto esta autorización y los{" "}
            <Link href="/terminos#empleadores" className="underline underline-offset-2">
              términos para empleadores
            </Link>
            .
          </span>
        </label>
      </section>

      <div ref={botRef} />

      {submitError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 sm:text-sm">
          <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {successMsg && (
        <div role="status" className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 sm:text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </p>
          {devVerifyUrl && (
            <p className="text-xs">
              Enlace directo de desarrollo:{" "}
              <a href={devVerifyUrl} className="font-medium underline underline-offset-2">
                {devVerifyUrl}
              </a>
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.08] pt-4">
        <p className="text-xs text-muted-foreground">
          Puedes revocar esta conexión en 1 clic desde{" "}
          <Link href="/empresas/panel" className="underline underline-offset-2">
            el panel de empresas
          </Link>
          .
        </p>
        <button
          type="submit"
          disabled={submitBusy}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50"
        >
          <Link2Icon className="size-4" aria-hidden="true" />
          <span>{submitBusy ? "Enviando..." : "Autorizar y enviar confirmación"}</span>
        </button>
      </div>
    </form>
  )
}

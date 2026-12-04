"use client"

import {
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CopyIcon,
  DownloadIcon,
  SendIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { getTurnstileToken, turnstileSiteKey } from "@/lib/ai/turnstile-client"
import { peekOpenResume } from "@/lib/jobs/cv-bridge"

interface Props {
  offerId: string
  offerTitle: string
  companyName: string
  sourceName: string
  offerUrl: string
  isDirectOffer: boolean
}

const CONSENT_TEXT =
  "Autorizo a MiApoyo.cl a enviar mis datos de contacto, mensaje y currículum adjunto a la empresa responsable de este aviso para gestionar mi postulación."

function readLocalResumePayload(): Record<string, unknown> | null {
  const open = peekOpenResume()
  if (open) return open as unknown as Record<string, unknown>
  try {
    const raw = window.localStorage.getItem("miapoyo-resume-v1")
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function DirectApplyModal({
  offerId,
  offerTitle,
  companyName,
  sourceName,
  offerUrl,
  isDirectOffer,
}: Props) {
  const router = useRouter()
  const baseId = useId()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [coverMessage, setCoverMessage] = useState("")
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [websiteHp, setWebsiteHp] = useState("")
  const [cvPayload, setCvPayload] = useState<Record<string, unknown> | null>(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const [copiedAnswers, setCopiedAnswers] = useState(false)
  const botRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const localCv = readLocalResumePayload()
      if (localCv) {
        setCvPayload(localCv)
        const basics = (localCv.basics as Record<string, unknown> | undefined) ?? {}
        if (typeof basics.name === "string" && !name) setName(basics.name)
        if (typeof basics.email === "string" && !email) setEmail(basics.email)
        if (typeof basics.phone === "string" && !phone) setPhone(basics.phone)
      }
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  function handleDownloadCv() {
    const localCv = readLocalResumePayload()
    if (!localCv) {
      router.push(`/cv?aviso=${encodeURIComponent(offerId)}`)
      return
    }
    const blob = new Blob([JSON.stringify(localCv, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "mi-cv-miapoyo.json"
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleCopyAnswers() {
    const localCv = readLocalResumePayload()
    const basics = (localCv?.basics as Record<string, unknown> | undefined) ?? {}
    const candidateName = (typeof basics.name === "string" && basics.name) || name || "Candidato/a"
    const role = (typeof basics.role === "string" && basics.role) || offerTitle
    const summary = typeof basics.summary === "string" ? basics.summary : ""

    const text = [
      `Postulación: ${offerTitle} en ${companyName}`,
      `Nombre: ${candidateName}`,
      `Perfil: ${role}`,
      summary ? `Resumen: ${summary}` : "",
      `Disponibilidad: Inmediata / a convenir`,
    ]
      .filter(Boolean)
      .join("\n")

    try {
      await navigator.clipboard.writeText(text)
      setCopiedAnswers(true)
      window.setTimeout(() => setCopiedAnswers(false), 2500)
    } catch {
      // Silencio si el navegador bloquea portapapeles sin foco.
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSuccessMsg("")

    if (!consentAccepted) {
      setError("Debes autorizar el envío de tus datos para postular.")
      return
    }

    setBusy(true)
    try {
      const turnstileToken =
        turnstileSiteKey && botRef.current ? await getTurnstileToken(botRef.current).catch(() => null) : null

      const res = await fetch("/api/empleos/postular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offerId,
          applicantName: name.trim(),
          applicantEmail: email.trim(),
          applicantPhone: phone.trim(),
          coverMessage: coverMessage.trim(),
          cvPayload: cvPayload ?? {},
          consentAccepted: true,
          consentText: CONSENT_TEXT,
          website_hp: websiteHp,
          turnstileToken,
        }),
      })
      const json = (await res.json()) as { ok?: boolean; message?: string }
      if (!res.ok || !json.ok) {
        setError(json.message ?? "No pudimos enviar tu postulación.")
        return
      }
      setSuccessMsg(json.message ?? "Postulación enviada correctamente.")
    } catch {
      setError("Error de conexión al enviar tu postulación.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleDownloadCv}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground hover:border-foreground"
        >
          <DownloadIcon className="size-3.5" aria-hidden="true" />
          <span>Descargar mi CV listo</span>
        </button>

        <button
          type="button"
          onClick={handleCopyAnswers}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-xs font-medium text-foreground hover:border-foreground"
        >
          <CopyIcon className="size-3.5" aria-hidden="true" />
          <span>{copiedAnswers ? "Respuestas copiadas" : "Copiar respuestas frecuentes"}</span>
        </button>

        {isDirectOffer ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
          >
            <SendIcon className="size-4" aria-hidden="true" />
            <span>Postular en 1 clic</span>
          </button>
        ) : (
          <a
            href={offerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Postular en {sourceName}</span>
            <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </a>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${baseId}-title`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-black/[0.12] bg-background p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] pb-4">
              <div>
                <h2 id={`${baseId}-title`} className="text-lg font-semibold text-foreground">
                  Postular a {offerTitle}
                </h2>
                <p className="text-xs text-muted-foreground">{companyName}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar ventana de postulación"
                className="inline-flex size-9 items-center justify-center rounded-full border border-black/[0.1] text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </div>

            {successMsg ? (
              <div className="mt-5 space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                  <CheckCircle2Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  <span>{successMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white"
                >
                  Listo
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="sr-only" aria-hidden="true">
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={websiteHp}
                    onChange={(e) => setWebsiteHp(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${baseId}-name`} className="block text-xs font-medium text-foreground">
                    Nombre completo
                  </label>
                  <input
                    id={`${baseId}-name`}
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tu nombre y apellido"
                    className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${baseId}-email`} className="block text-xs font-medium text-foreground">
                    Correo electrónico
                  </label>
                  <input
                    id={`${baseId}-email`}
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.cl"
                    className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${baseId}-phone`} className="block text-xs font-medium text-foreground">
                    Teléfono (opcional)
                  </label>
                  <input
                    id={`${baseId}-phone`}
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+56 9 1234 5678"
                    className="min-h-11 w-full rounded-xl border border-black/[0.15] bg-background px-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${baseId}-msg`} className="block text-xs font-medium text-foreground">
                    Mensaje breve para la empresa (opcional)
                  </label>
                  <textarea
                    id={`${baseId}-msg`}
                    rows={3}
                    maxLength={2500}
                    value={coverMessage}
                    onChange={(e) => setCoverMessage(e.target.value)}
                    placeholder="Resume brevemente tu experiencia relacionada con este cargo..."
                    className="w-full rounded-xl border border-black/[0.15] bg-background p-3 text-sm"
                  />
                </div>

                <p className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-3 text-xs text-muted-foreground">
                  {cvPayload
                    ? "Se adjuntará automáticamente la información de tu CV guardado en este navegador."
                    : "No detectamos un CV guardado en este navegador; puedes crear uno en /cv o postular con tus datos de contacto."}
                </p>

                <label className="flex min-h-10 cursor-pointer items-start gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 size-4 rounded border-black/30"
                  />
                  <span>{CONSENT_TEXT}</span>
                </label>

                <div ref={botRef} />

                {error && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                    <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] px-4 text-xs font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85 disabled:opacity-50"
                  >
                    <SendIcon className="size-3.5" aria-hidden="true" />
                    <span>{busy ? "Enviando..." : "Enviar postulación"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}

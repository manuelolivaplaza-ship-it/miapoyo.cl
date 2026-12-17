"use client"

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BadgeCheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  HourglassIcon,
  MailCheckIcon,
  PencilIcon,
  SendIcon,
  ShieldAlertIcon,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { getTurnstileToken, turnstileSiteKey } from "@/lib/ai/turnstile-client"
import { track, trackOncePerSession } from "@/lib/analytics"
import { extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"
import { cn } from "@/lib/utils"
import { EmployerAuthLayout } from "./auth-layout"
import { BTN_PRIMARY, BTN_SOFT, Field, INPUT } from "./panel/ui"

type Step = 1 | 2 | 3

const STEPS: Array<{ n: Step; label: string }> = [
  { n: 1, label: "Tu empresa" },
  { n: 2, label: "Tu acceso" },
  { n: 3, label: "Confirmar" },
]

export function EmployerSignup({
  claimSlug,
  claimName,
  initialEmail,
  initialWebsite = "",
  detectedAtsProvider,
  detectedAtsSlug,
  detectedOfferCount = 0,
}: {
  claimSlug?: string | null
  claimName?: string | null
  initialEmail?: string | null
  initialWebsite?: string
  detectedAtsProvider?: string
  detectedAtsSlug?: string
  detectedOfferCount?: number
}) {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState(claimName ?? "")
  const [rut, setRut] = useState("")
  const [website, setWebsite] = useState(initialWebsite)
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState(initialEmail ?? "")
  const [terms, setTerms] = useState(false)
  const [honeypot, setHoneypot] = useState("")
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState<{
    email: string
    previewUrl?: string
    status: "verified" | "pending_review"
    verificationReason?: string
  } | null>(null)
  const startedAt = useRef(0)
  const botRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    startedAt.current = Date.now()
    if (claimSlug) {
      trackOncePerSession(`claim_prefilled:${claimSlug}`, "employer_signup_step", {
        step: "claim_prefilled",
        has_ats: Boolean(detectedAtsProvider),
      })
    }
  }, [claimSlug, detectedAtsProvider])

  const rutCheck = rut.trim() ? validateChileanRut(rut) : null
  const domain = extractEmailDomain(email.trim())
  const corporate = Boolean(domain && isCorporateEmailDomain(domain))
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const websiteOk = !website.trim() || /^https:\/\/[^\s]+\.[^\s]+/.test(website.trim())

  const step1Errors = {
    name: name.trim().length < 2 ? "Escribe el nombre de la empresa." : "",
    rut: !rutCheck ? "Escribe el RUT de la empresa." : !rutCheck.valid ? "El RUT no es válido: revisa el dígito verificador." : "",
    website: websiteOk ? "" : "El sitio debe empezar con https://",
  }
  const step2Errors = {
    fullName: fullName.trim().length < 2 ? "Escribe tu nombre." : "",
    email: !emailLooksValid ? "Escribe un correo válido." : !corporate ? "Usa tu correo de la empresa (no Gmail, Hotmail u otros personales)." : "",
  }

  function goTo(next: Step) {
    setStep(next)
    setError("")
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  function next() {
    const errs = step === 1 ? step1Errors : step2Errors
    const keys = Object.keys(errs)
    setTouched((t) => ({ ...t, ...Object.fromEntries(keys.map((k) => [k, true])) }))
    if (Object.values(errs).some(Boolean)) return
    goTo((step + 1) as Step)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (step !== 3) {
      next()
      return
    }
    if (!terms) {
      setError("Acepta los términos para empleadores para continuar.")
      return
    }
    setBusy(true)
    setError("")
    try {
      let turnstileToken: string | null = null
      if (turnstileSiteKey && botRef.current) turnstileToken = await getTurnstileToken(botRef.current).catch(() => null)
      const res = await fetch("/api/empresas/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          rut: rutCheck?.formatted ?? rut.trim(),
          website: website.trim() || undefined,
          email: email.trim().toLowerCase(),
          fullName: fullName.trim(),
          claimSlug: claimSlug || undefined,
          detectedAtsProvider: detectedAtsProvider || undefined,
          detectedAtsSlug: detectedAtsSlug || undefined,
          termsAccepted: true,
          website_hp: honeypot,
          startedAt: startedAt.current,
          turnstileToken,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        message?: string
        previewUrl?: string
        status?: "verified" | "pending_review"
        verificationReason?: string
        needsManualReview?: boolean
      }
      if (!res.ok || !json.ok) {
        setError(json.message ?? "No pudimos registrar la empresa. Intenta de nuevo.")
        return
      }
      const resolvedStatus: "verified" | "pending_review" =
        json.status === "verified" || (!json.status && !json.needsManualReview) ? "verified" : "pending_review"
      track(claimSlug ? "employer_claim_submit" : "employer_signup_submit", {
        status: resolvedStatus,
        has_ats: Boolean(detectedAtsProvider),
      })
      setDone({
        email: email.trim().toLowerCase(),
        previewUrl: json.previewUrl,
        status: resolvedStatus,
        verificationReason: json.verificationReason,
      })
    } catch {
      setError("Sin conexión. Revisa tu internet e intenta de nuevo.")
    } finally {
      setBusy(false)
    }
  }

  const aside = <SignupAside name={name} rut={rutCheck?.valid ? rutCheck.formatted : ""} domain={corporate ? domain : null} step={done ? 4 : step} />

  if (done) {
    return (
      <EmployerAuthLayout aside={aside}>
        <div role="status" className="mx-auto w-full max-w-[26rem]">
          <span className="grid size-12 place-items-center rounded-2xl bg-[var(--app-mint-soft)] text-[#0b7a57]">
            <MailCheckIcon className="size-6" aria-hidden="true" />
          </span>
          <h1 className="display mt-6 text-[2.4rem] leading-[1.03] tracking-[-0.02em] text-foreground">Revisa tu correo</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Enviamos un enlace a <span className="font-medium text-foreground">{done.email}</span>. Ábrelo para confirmar tu
            correo y entrar al panel de <span className="text-foreground">{name.trim()}</span>. Vence en 24 horas.
          </p>
          {done.previewUrl && (
            <p className="mt-5 rounded-2xl bg-[var(--app-sky-soft)] p-4 text-xs break-all text-[#0c6aa8]">
              Desarrollo, sin correo configurado:{" "}
              <a href={done.previewUrl} className="font-medium underline">
                abrir el enlace de confirmación
              </a>
            </p>
          )}
          <ol className="mt-8 space-y-4">
            {[
              { icon: MailCheckIcon, title: "Confirma tu correo", body: "Con el enlace que te enviamos.", current: true },
              { icon: SendIcon, title: "Publica tu primer aviso", body: "Desde el panel, en unos minutos." },
              {
                icon: HourglassIcon,
                title: done.status === "verified" ? "Empresa verificada automáticamente" : "Revisión manual de tu empresa",
                body:
                  done.status === "verified"
                    ? "Tu empresa quedó verificada automáticamente. Al confirmar el correo podrás publicar de inmediato."
                    : done.verificationReason || "Revisaremos tu solicitud manualmente. Mientras, tus avisos pasan por una revisión breve.",
              },
            ].map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full",
                    s.current ? "bg-[var(--app-ink)] text-white" : "bg-[#f4f5f7] text-muted-foreground",
                  )}
                >
                  <s.icon className="size-4" aria-hidden="true" />
                </span>
                <span className="pt-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    {i + 1}. {s.title}
                  </span>
                  <span className="block text-[13px] leading-relaxed text-muted-foreground">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-xs text-muted-foreground">¿No llega? Revisa spam o promociones, o vuelve a intentarlo en unos minutos.</p>
        </div>
      </EmployerAuthLayout>
    )
  }

  const showErr = (key: string, msg: string) => (touched[key] && msg ? msg : "")

  return (
    <EmployerAuthLayout aside={aside}>
      <form
        onSubmit={submit}
        onFocus={() =>
          trackOncePerSession("signup_form_start", "employer_signup_step", {
            step: "form_start",
            is_claim: Boolean(claimSlug),
          })
        }
        noValidate
        className="mx-auto w-full max-w-[26rem]"
      >
        <ol aria-label="Pasos del registro" className="flex items-center gap-2">
          {STEPS.map((s, i) => (
            <li key={s.n} className="flex flex-1 items-center gap-2">
              <span
                aria-current={step === s.n ? "step" : undefined}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors duration-300",
                  s.n < step ? "bg-[var(--app-ink)]" : s.n === step ? "bg-[var(--app-ink)]/60" : "bg-black/10",
                )}
              />
              <span className="sr-only">
                Paso {i + 1}: {s.label}
                {s.n < step ? " (listo)" : s.n === step ? " (actual)" : ""}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13px] text-muted-foreground">
          Paso {step} de 3 · {STEPS[step - 1].label}
        </p>

        {claimSlug && step === 1 && (
          <p className="mt-4 rounded-2xl bg-[var(--app-sky-soft)] p-4 text-[13px] leading-relaxed text-[#0c6aa8]">
            Estás reclamando la ficha de <span className="font-medium">{claimName || claimSlug}</span>. Usa un correo del dominio
            de la empresa para que la asociemos sin revisión manual.
          </p>
        )}
        {detectedAtsProvider && step === 1 && (
          <p className="mt-3 rounded-2xl bg-[var(--app-mint-soft)] p-4 text-[13px] leading-relaxed text-[#0b7a57]">
            Detectamos avisos publicados vía <span className="font-medium capitalize">{detectedAtsProvider}</span>
            {detectedOfferCount > 0 ? ` (${detectedOfferCount} activos)` : ""}; tras confirmar tu correo podrás conectar ese ATS en 1 clic.
          </p>
        )}

        <h1 ref={headingRef} tabIndex={-1} className="display mt-3 text-[2.25rem] leading-[1.04] tracking-[-0.02em] text-foreground outline-none sm:text-[2.6rem]">
          {step === 1 ? "Registra tu empresa" : step === 2 ? "¿Con qué correo entrarás?" : "Revisa y confirma"}
        </h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
          {step === 1 ? (
            <>
              <span className="text-foreground">Gratis y sin tarjeta.</span> Con el RUT verificamos que la empresa existe.
            </>
          ) : step === 2 ? (
            <>
              <span className="text-foreground">Sin contraseñas.</span> Cada vez que entres te enviaremos un enlace a este correo.
            </>
          ) : (
            "Al confirmar te enviamos un enlace para entrar a tu panel."
          )}
        </p>

        <div className="mt-8 space-y-5">
          {step === 1 && (
            <>
              <Field label="Nombre de la empresa" htmlFor="su-name" hint={showErr("name", step1Errors.name) || "Como la conocen quienes postulan."}>
                <input
                  id="su-name"
                  autoComplete="organization"
                  autoFocus
                  value={name}
                  maxLength={160}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  aria-invalid={Boolean(showErr("name", step1Errors.name))}
                  placeholder="Ej.: Andes Logística"
                  className={INPUT}
                />
              </Field>
              <Field label="RUT de la empresa" htmlFor="su-rut">
                <div className="relative">
                  <input
                    id="su-rut"
                    inputMode="text"
                    autoComplete="off"
                    value={rut}
                    maxLength={14}
                    onChange={(e) => setRut(e.target.value)}
                    onBlur={() => {
                      setTouched((t) => ({ ...t, rut: true }))
                      if (rutCheck?.valid) setRut(rutCheck.formatted)
                    }}
                    aria-invalid={Boolean(showErr("rut", step1Errors.rut))}
                    aria-describedby="su-rut-status"
                    placeholder="76.123.456-7"
                    className={cn(INPUT, "pr-28 tabular-nums")}
                  />
                  {rutCheck?.valid && (
                    <span className="pointer-events-none absolute top-1/2 right-3 inline-flex -translate-y-1/2 items-center gap-1 text-xs font-medium text-[#0b7a57]">
                      <CircleCheckIcon className="size-4" aria-hidden="true" />
                      Válido
                    </span>
                  )}
                </div>
                <p id="su-rut-status" className={cn("text-xs", showErr("rut", step1Errors.rut) ? "font-medium text-[#b4233a]" : "text-muted-foreground")}>
                  {showErr("rut", step1Errors.rut) || "Lo usamos solo para verificar la empresa. No se publica."}
                </p>
              </Field>
              <Field label="Sitio web" htmlFor="su-web" optional>
                <input
                  id="su-web"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  onBlur={() => {
                    setTouched((t) => ({ ...t, website: true }))
                    const w = website.trim()
                    if (w && !/^https?:\/\//i.test(w)) setWebsite(`https://${w}`)
                  }}
                  aria-invalid={Boolean(showErr("website", step1Errors.website))}
                  placeholder="https://tuempresa.cl"
                  className={INPUT}
                />
                {showErr("website", step1Errors.website) && <p className="text-xs font-medium text-[#b4233a]">{step1Errors.website}</p>}
              </Field>
            </>
          )}

          {step === 2 && (
            <>
              <Field label="Tu nombre" htmlFor="su-person">
                <input
                  id="su-person"
                  autoComplete="name"
                  autoFocus
                  value={fullName}
                  maxLength={120}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
                  aria-invalid={Boolean(showErr("fullName", step2Errors.fullName))}
                  placeholder="Nombre y apellido"
                  className={INPUT}
                />
                {showErr("fullName", step2Errors.fullName) && <p className="text-xs font-medium text-[#b4233a]">{step2Errors.fullName}</p>}
              </Field>
              <Field label="Correo de la empresa" htmlFor="su-email">
                <input
                  id="su-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  aria-invalid={Boolean(showErr("email", step2Errors.email))}
                  aria-describedby="su-email-status"
                  placeholder="nombre@tuempresa.cl"
                  className={INPUT}
                />
                <p id="su-email-status" className="text-xs">
                  {emailLooksValid && corporate ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#0b7a57]">
                      <CircleCheckIcon className="size-3.5" aria-hidden="true" />
                      Dominio de la empresa: {domain}
                    </span>
                  ) : emailLooksValid && !corporate ? (
                    <span className="inline-flex items-start gap-1 font-medium text-[#b4233a]">
                      <CircleAlertIcon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                      Usa tu correo de la empresa: los correos personales no permiten verificarla.
                    </span>
                  ) : showErr("email", step2Errors.email) ? (
                    <span className="font-medium text-[#b4233a]">{step2Errors.email}</span>
                  ) : (
                    <span className="text-muted-foreground">Tu equipo podrá sumarse después con correos del mismo dominio.</span>
                  )}
                </p>
              </Field>
            </>
          )}

          {step === 3 && (
            <>
              <dl className="divide-y divide-black/[0.06] rounded-[1.5rem] bg-[#f4f5f7] px-5">
                {[
                  { label: "Empresa", value: name.trim(), to: 1 as Step },
                  { label: "RUT", value: rutCheck?.formatted ?? rut, to: 1 as Step },
                  ...(website.trim() ? [{ label: "Sitio web", value: website.trim().replace(/^https?:\/\//, ""), to: 1 as Step }] : []),
                  { label: "Tu nombre", value: fullName.trim(), to: 2 as Step },
                  { label: "Correo", value: email.trim(), to: 2 as Step },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-3 py-3.5">
                    <dt className="w-24 shrink-0 text-[13px] text-muted-foreground">{row.label}</dt>
                    <dd className="min-w-0 flex-1 truncate text-sm text-foreground">{row.value}</dd>
                    <button
                      type="button"
                      onClick={() => goTo(row.to)}
                      aria-label={`Editar ${row.label.toLowerCase()}`}
                      className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-black/[0.06] hover:text-foreground"
                    >
                      <PencilIcon className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </dl>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl p-1 text-[13px] leading-relaxed text-foreground">
                <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--app-ink)]" />
                <span>
                  Represento a esta empresa y acepto los{" "}
                  <Link href="/terminos#empleadores" target="_blank" className="underline underline-offset-2">
                    términos para empleadores
                  </Link>
                  : avisos reales, sin cobros a postulantes y con respeto a sus datos.
                </span>
              </label>
            </>
          )}
        </div>

        {/* Campo trampa para bots: invisible para personas y lectores de pantalla. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="su-company-site">No completar</label>
          <input id="su-company-site" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </div>
        <div ref={botRef} aria-hidden="true" className="hidden" />

        {error && (
          <p role="alert" className="mt-5 flex items-start gap-2 rounded-2xl bg-[var(--app-rose-soft)] p-4 text-sm text-[#b4233a]">
            <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="mt-8 flex items-center gap-2">
          {step > 1 && (
            <button type="button" onClick={() => goTo((step - 1) as Step)} className={BTN_SOFT}>
              <ArrowLeftIcon className="size-4" aria-hidden="true" />
              Atrás
            </button>
          )}
          <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "min-h-12 flex-1 text-[15px]")}>
            {step < 3 ? "Continuar" : busy ? "Creando tu cuenta…" : "Crear cuenta de empresa"}
            {!busy && <ArrowRightIcon className="size-4" aria-hidden="true" />}
          </button>
        </div>

        <p className="mt-8 text-center text-[13px] text-muted-foreground">
          ¿Ya registraste tu empresa?{" "}
          <Link href="/empresas/panel" className="font-medium text-foreground underline underline-offset-4">
            Entrar al panel
          </Link>
        </p>
      </form>
    </EmployerAuthLayout>
  )
}

/** Vitrina del registro: la ficha de la empresa se arma en vivo mientras se completa el formulario. */
function SignupAside({ name, rut, domain, step }: { name: string; rut: string; domain: string | null; step: number }) {
  const display = name.trim() || "Tu empresa"
  const initials =
    display
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "TE"
  const timeline = [
    { label: "Datos de la empresa", done: step > 1 },
    { label: "Correo de acceso", done: step > 2 },
    { label: "Correo confirmado", done: false, current: step === 4 },
    { label: "Empresa verificada", done: false },
  ]
  return (
    <div className="flex h-full flex-col justify-center p-10 xl:p-14">
      <span className="pointer-events-none absolute -top-40 -right-40 size-[32rem] rounded-full bg-[radial-gradient(circle,rgb(18_184_134/0.28),transparent_65%)]" />
      <span className="pointer-events-none absolute -bottom-48 -left-32 size-[30rem] rounded-full bg-[radial-gradient(circle,rgb(30_155_240/0.22),transparent_65%)]" />
      <p className="relative text-[13px] text-white/55">Así te verán quienes postulan</p>
      <div className="relative mt-4 max-w-md rounded-[1.75rem] bg-white p-6 text-[#0e1d1b] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#0e1d1b] text-base font-semibold text-white">{initials}</span>
          <div className="min-w-0">
            <p className={cn("truncate text-xl font-medium tracking-[-0.01em] transition-colors", name.trim() ? "text-[#0e1d1b]" : "text-black/30")}>{display}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-black/50">
              <BadgeCheckIcon className="size-4 text-[#1e9bf0]" aria-hidden="true" />
              {domain ?? "tuempresa.cl"}
            </p>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-black/[0.06] pt-5 text-center">
          {[
            ["Avisos", "—"],
            ["Responde en", "—"],
            ["RUT", rut ? "✓" : "—"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] text-black/45">{label}</dt>
              <dd className="mt-1 text-lg font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 space-y-2">
          {[0.9, 0.7].map((w, i) => (
            <div key={i} className="flex items-center gap-3 rounded-2xl bg-[#f4f5f7] p-3">
              <span className="size-8 rounded-xl bg-black/[0.06]" />
              <span className="flex-1 space-y-1.5">
                <span className="block h-2 rounded-full bg-black/[0.1]" style={{ width: `${w * 100}%` }} />
                <span className="block h-2 w-1/2 rounded-full bg-black/[0.06]" />
              </span>
            </div>
          ))}
        </div>
      </div>
      <ol className="relative mt-8 max-w-md space-y-3">
        {timeline.map((t) => (
          <li key={t.label} className="flex items-center gap-3 text-sm">
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full transition-colors",
                t.done ? "bg-[#12b886] text-white" : t.current ? "bg-white text-[#0e1d1b]" : "ring-1 ring-white/25 ring-inset",
              )}
            >
              {t.done && <CircleCheckIcon className="size-4" aria-hidden="true" />}
            </span>
            <span className={t.done || t.current ? "text-white" : "text-white/50"}>{t.label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

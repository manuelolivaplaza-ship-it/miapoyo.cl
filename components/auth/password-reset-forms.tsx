"use client"

import { ArrowLeftIcon, CheckCircle2Icon, EyeIcon, EyeOffIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { accountRequest } from "@/lib/account/session"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 8
const inputClass = "h-12 rounded-xl px-3.5 text-base md:text-sm"

export function ForgotPasswordForm() {
  const id = useId()
  const [email, setEmail] = useState("")
  const [emailError, setEmailError] = useState<string | null>(null)
  const [requestError, setRequestError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [devDirectReset, setDevDirectReset] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const trimmed = email.trim()
    setRequestError(null)
    setSent(false)
    setDevDirectReset(false)

    if (!EMAIL_RE.test(trimmed)) {
      setEmailError("Ingresa un correo válido.")
      document.getElementById(`${id}-email`)?.focus()
      return
    }
    setEmailError(null)

    setSubmitting(true)
    try {
      const res = await accountRequest<{ sent: boolean; devDirectReset?: boolean }>("/api/cuenta/recuperar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      })
      setSent(Boolean(res.sent))
      setDevDirectReset(Boolean(res.devDirectReset))
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "No pudimos enviar el enlace. Intenta de nuevo.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate aria-busy={submitting} className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-email`}>Correo electrónico</Label>
          <Input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.cl"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? `${id}-email-error` : undefined}
            className={inputClass}
          />
          {emailError && (
            <p id={`${id}-email-error`} className="text-sm text-destructive">
              {emailError}
            </p>
          )}
        </div>

        {requestError && (
          <p role="alert" className="text-sm text-destructive">
            {requestError}
          </p>
        )}

        {sent && (
          <div role="status" className="space-y-2 rounded-xl border bg-muted p-4 text-sm leading-relaxed">
            <p className="flex items-start gap-2.5">
              <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                Si existe una cuenta asociada a ese correo, enviamos un enlace para crear una nueva contraseña. Revisa tu bandeja de entrada y la carpeta de spam.
              </span>
            </p>
            {devDirectReset && (
              <p className="pl-6.5 text-xs text-muted-foreground">
                Entorno local sin servidor de correo:{" "}
                <Link href="/nueva-clave" className="font-semibold text-foreground underline underline-offset-4">
                  ir directo a definir nueva contraseña
                </Link>
                .
              </p>
            )}
          </div>
        )}

        <Button type="submit" size="lg" className="h-12 rounded-xl" disabled={submitting}>
          {submitting ? "Enviando enlace…" : "Enviar enlace de recuperación"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link
          href="/ingresar"
          className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  )
}

export function NewPasswordForm() {
  const id = useId()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmVisible, setConfirmVisible] = useState(false)
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [requestError, setRequestError] = useState<string | null>(null)
  const [updated, setUpdated] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setRequestError(null)
    setUpdated(false)

    const next: { password?: string; confirm?: string } = {}
    if (password.length < MIN_PASSWORD) {
      next.password = `Usa al menos ${MIN_PASSWORD} caracteres.`
    }
    if (confirmPassword !== password) {
      next.confirm = "Las contraseñas no coinciden."
    }
    setErrors(next)
    if (next.password) {
      document.getElementById(`${id}-password`)?.focus()
      return
    }
    if (next.confirm) {
      document.getElementById(`${id}-confirm`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await accountRequest<{ updated: boolean }>("/api/cuenta/clave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      })
      setUpdated(true)
      setPassword("")
      setConfirmPassword("")
      setPasswordVisible(false)
      setConfirmVisible(false)
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "No pudimos guardar tu nueva contraseña.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate aria-busy={submitting} className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-password`}>Nueva contraseña</Label>
          <div className="relative">
            <Input
              id={`${id}-password`}
              name="password"
              type={passwordVisible ? "text" : "password"}
              autoComplete="new-password"
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? `${id}-password-error` : `${id}-password-hint`}
              className={`${inputClass} pr-12`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute inset-y-0 right-1 my-auto size-10 text-muted-foreground"
              aria-label={passwordVisible ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setPasswordVisible(!passwordVisible)}
            >
              {passwordVisible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
            </Button>
          </div>
          {!errors.password && (
            <p id={`${id}-password-hint`} className="text-sm text-muted-foreground">
              Mínimo {MIN_PASSWORD} caracteres.
            </p>
          )}
          {errors.password && (
            <p id={`${id}-password-error`} className="text-sm text-destructive">
              {errors.password}
            </p>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${id}-confirm`}>Confirmar nueva contraseña</Label>
          <div className="relative">
            <Input
              id={`${id}-confirm`}
              name="confirmPassword"
              type={confirmVisible ? "text" : "password"}
              autoComplete="new-password"
              maxLength={128}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(errors.confirm)}
              aria-describedby={errors.confirm ? `${id}-confirm-error` : undefined}
              className={`${inputClass} pr-12`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute inset-y-0 right-1 my-auto size-10 text-muted-foreground"
              aria-label={confirmVisible ? "Ocultar confirmación" : "Mostrar confirmación"}
              onClick={() => setConfirmVisible(!confirmVisible)}
            >
              {confirmVisible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
            </Button>
          </div>
          {errors.confirm && (
            <p id={`${id}-confirm-error`} className="text-sm text-destructive">
              {errors.confirm}
            </p>
          )}
        </div>

        {requestError && (
          <div role="alert" className="space-y-1.5 rounded-xl border border-destructive/40 p-3.5 text-sm text-destructive">
            <p>{requestError}</p>
            <p className="text-xs text-muted-foreground">
              Si tu enlace venció, puedes{" "}
              <Link href="/recuperar-clave" className="font-semibold text-foreground underline underline-offset-4">
                solicitar uno nuevo
              </Link>
              .
            </p>
          </div>
        )}

        {updated && (
          <div role="status" className="space-y-3 rounded-xl border bg-muted p-4 text-sm leading-relaxed">
            <p className="flex items-start gap-2.5">
              <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>Tu contraseña quedó actualizada. Ya puedes continuar en tu cuenta.</span>
            </p>
            <div className="flex flex-wrap gap-2 pl-6.5">
              <Button asChild size="sm" className="rounded-lg">
                <Link href="/app">Ir a mi espacio</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href="/ingresar">Iniciar sesión</Link>
              </Button>
            </div>
          </div>
        )}

        <Button type="submit" size="lg" className="h-12 rounded-xl" disabled={submitting}>
          {submitting ? "Guardando contraseña…" : "Guardar nueva contraseña"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link
          href="/ingresar"
          className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  )
}

"use client"

import { CheckCircle2Icon, EyeIcon, EyeOffIcon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { accountRequest, setAccount } from "@/lib/account/session"
import type { LocalProfile } from "@/lib/alerts/types"
import { track } from "@/lib/analytics"
import { sanitizeNextPath } from "@/lib/platform/types"
import { cn } from "@/lib/utils"
import { AuthTerms } from "./auth-terms"

export type AuthMode = "login" | "register"
type Errors = Partial<Record<"email" | "password", string>>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 8

interface AuthFormProps {
  mode: AuthMode
  appearance?: "page" | "dialog"
  /** Si se pasa, se llama al terminar en vez de redirigir. */
  onSuccess?: () => void
  source?: "pagina" | "barra_busqueda" | "asistente" | "cv_creador" | "busqueda_empleo"
}

export function AuthForm({ mode, onSuccess, source = "pagina", appearance = "dialog" }: AuthFormProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = useId()
  const [errors, setErrors] = useState<Errors>({})
  const [requestError, setRequestError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isPage = appearance === "page"
  const isRegister = mode === "register"
  const inputClass = isPage ? "h-12 rounded-xl px-3.5 text-base md:text-sm [@media(min-width:1024px)_and_(max-height:760px)]:h-11" : "h-11"

  const rawNext = searchParams?.get("seguir") ?? (source === "asistente" ? "/app/asistente" : "/app")
  const destination = sanitizeNextPath(rawNext)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const form = event.currentTarget
    const data = new FormData(form)
    const email = String(data.get("email") ?? "").trim()
    const password = String(data.get("password") ?? "")
    setRequestError(null)
    setConfirmation(false)

    const next: Errors = {}
    if (!EMAIL_RE.test(email)) next.email = "Ingresa un correo válido."
    if (isRegister && password.length < MIN_PASSWORD) next.password = `Usa al menos ${MIN_PASSWORD} caracteres.`
    if (mode === "login" && !password) next.password = "Escribe tu contraseña."
    setErrors(next)
    if (Object.keys(next).length > 0) {
      const firstField = Object.keys(next)[0]
      document.getElementById(`${id}-${firstField}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      const result = await accountRequest<{ profile?: LocalProfile; confirmationRequired?: boolean }>("/api/cuenta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, email, password, next: destination }),
      })
      track(mode === "register" ? "sign_up" : "login", { method: "email", source })
      if (result.confirmationRequired || result.profile) {
        const passwordField = form.elements.namedItem("password")
        if (passwordField instanceof HTMLInputElement) passwordField.value = ""
        setPasswordVisible(false)
      }
      if (result.confirmationRequired) {
        setConfirmation(true)
      } else if (result.profile) {
        setAccount(result.profile, true)
        if (onSuccess) onSuccess()
        else router.push(destination)
      }
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Intenta de nuevo.")
    } finally {
      setSubmitting(false)
    }
  }

  const field = (name: keyof Errors, hint?: string) => ({
    id: `${id}-${name}`,
    name,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${id}-${name}-error` : hint,
    required: true,
  })

  const errorText = (name: keyof Errors) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} className="text-sm text-destructive">
        {errors[name]}
      </p>
    ) : null

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={submitting} className={cn("grid gap-5", isPage && "gap-4 [@media(min-width:1024px)_and_(max-height:760px)]:gap-3")}>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-email`}>{isPage ? "Correo electrónico" : "Correo"}</Label>
        <Input {...field("email")} type="email" autoComplete="email" inputMode="email" maxLength={254} placeholder={isPage ? "tu@correo.cl" : undefined} className={inputClass} />
        {errorText("email")}
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${id}-password`}>Contraseña</Label>
          {mode === "login" && (
            <Link
              href="/recuperar-clave"
              className="text-xs font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          )}
        </div>
        <div className="relative">
          <Input
            {...field("password", isRegister ? `${id}-password-hint` : undefined)}
            type={passwordVisible ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            maxLength={128}
            className={cn(inputClass, "pr-12")}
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
        {isRegister && !errors.password && (
          <p id={`${id}-password-hint`} className="text-sm text-muted-foreground">Mínimo {MIN_PASSWORD} caracteres.</p>
        )}
        {errorText("password")}
      </div>
      {requestError && (
        <p role="alert" className="text-sm text-destructive">{requestError}</p>
      )}
      {confirmation && (
        <p role="status" className="flex items-start gap-2.5 rounded-lg border bg-muted p-3 text-sm">
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Revisa tu correo y abre el enlace de confirmación para activar tu cuenta.
        </p>
      )}
      <Button type="submit" size="lg" className={isPage ? "h-12 rounded-xl [@media(min-width:1024px)_and_(max-height:760px)]:h-11" : "h-11 rounded-full"} disabled={submitting}>
        {submitting ? (isRegister ? "Creando cuenta…" : "Ingresando…") : isRegister ? "Crear cuenta gratis" : isPage ? "Iniciar sesión" : "Ingresar"}
      </Button>
      {isRegister && !isPage && <AuthTerms />}
    </form>
  )
}

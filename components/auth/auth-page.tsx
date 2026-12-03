import Link from "next/link"
import { Suspense } from "react"
import { Logo } from "@/components/site/logo"
import { googleAuthEnabled } from "@/lib/account/google"
import { AuthForm, type AuthMode } from "./auth-form"
import { AuthShowcase } from "./auth-showcase"
import { AuthTerms } from "./auth-terms"
import { GoogleAuthButton } from "./google-auth-button"

type AuthSearchParams = Promise<Record<string, string | string[] | undefined>>

async function AuthNotice({ searchParams, mode }: { searchParams: AuthSearchParams; mode: AuthMode }) {
  const params = await searchParams
  const message = params.google === "interrumpido"
    ? "El acceso con Google quedó incompleto. Puedes intentarlo de nuevo o continuar con tu correo."
    : params.google === "no-disponible"
      ? "No pudimos conectar con Google. Intenta más tarde o usa tu correo."
      : mode === "login" && params.confirmacion === "fallida"
        ? "No pudimos abrir el enlace de confirmación. Si ya confirmaste tu correo, puedes iniciar sesión aquí."
        : null

  return message && <p role="status" className="mb-5 rounded-xl border bg-muted px-4 py-3 text-sm leading-relaxed">{message}</p>
}

export function AuthPage({ mode, searchParams }: { mode: AuthMode; searchParams: AuthSearchParams }) {
  const isRegister = mode === "register"
  const googleEnabled = googleAuthEnabled()

  return (
    <div data-auth-page className="grid min-h-dvh flex-1 bg-background lg:h-dvh lg:min-h-0 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:overflow-hidden">
      <div className="flex min-h-0 flex-col px-5 sm:px-8 lg:overflow-y-auto lg:px-10 xl:px-14">
        <div className="flex min-h-19 shrink-0 items-center sm:min-h-22 lg:min-h-[clamp(2.75rem,7vh,6rem)]">
          <Logo className="text-xl" />
        </div>
        <div className="mx-auto flex w-full max-w-101 flex-1 flex-col justify-center pt-6 pb-12 sm:pt-8 sm:pb-16 lg:py-[clamp(0.25rem,3.5vh,3rem)]">
          <h1 className="display text-[clamp(3rem,9vw,4.25rem)] lg:text-[clamp(2.25rem,min(4.5vw,7.5vh),4.25rem)]">{isRegister ? "Crea tu cuenta" : "Inicia sesión"}</h1>
          <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base lg:mt-[clamp(0.5rem,1.4vh,0.75rem)]">
            {isRegister
              ? "Solo necesitas tu correo y contraseña para entrar. Tu contacto, a qué te dedicas y tu historial laboral los sumas después a tu ritmo."
              : "Entra a tu espacio de trabajo para revisar nuevas ofertas de tu radar, tu CV y tus postulaciones."}
          </p>
          <div className="mt-7 sm:mt-8 lg:mt-[clamp(1rem,3.5vh,2rem)]">
            <Suspense>
              <AuthNotice searchParams={searchParams} mode={mode} />
              <AuthForm key={mode} mode={mode} appearance="page" />
            </Suspense>
          </div>
          {googleEnabled && (
            <>
              <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground lg:my-[clamp(0.625rem,2.2vh,1.25rem)]" aria-hidden="true">
                <span className="h-px flex-1 bg-border" />
                o
                <span className="h-px flex-1 bg-border" />
              </div>
              <GoogleAuthButton enabled={googleEnabled} mode={mode} />
            </>
          )}
          <p className="mt-5 text-center text-sm text-muted-foreground lg:mt-[clamp(0.25rem,1.5vh,1.25rem)]">
            {isRegister ? "¿Ya tienes cuenta?" : "¿Todavía no tienes cuenta?"}{" "}
            <Link href={isRegister ? "/ingresar" : "/registro"} className="inline-flex min-h-10 items-center font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
              {isRegister ? "Inicia sesión" : "Crea una gratis"}
            </Link>
          </p>
          <AuthTerms className="mx-auto mt-3 max-w-xs text-center [@media(min-width:1024px)_and_(max-height:760px)]:mt-1" />
        </div>
      </div>
      <AuthShowcase mode={mode} />
    </div>
  )
}

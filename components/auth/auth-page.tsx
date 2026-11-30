import { BellIcon, FileTextIcon, SparklesIcon } from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"
import { Logo } from "@/components/site/logo"
import { googleAuthEnabled } from "@/lib/account/google"
import { AuthForm, type AuthMode } from "./auth-form"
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

function AuthPreview() {
  return (
    <aside aria-labelledby="auth-preview-title" className="relative isolate hidden min-h-full items-center overflow-hidden bg-neutral-950 px-8 py-14 text-neutral-100 lg:flex xl:px-14">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_17%,#2a2a2a_0%,transparent_62%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#fff_1px,transparent_1px)] bg-size-[23px_23px] opacity-[0.07] mask-[linear-gradient(to_bottom,#000,transparent_85%)]" />
      <div className="mx-auto w-full max-w-[34rem]">
        <h2 id="auth-preview-title" className="display max-w-lg pb-1 text-[clamp(2.85rem,4.45vw,4.75rem)]">
          Herramientas para tu <em className="text-neutral-300">búsqueda laboral.</em>
        </h2>
        <div className="mt-8 grid grid-cols-2 gap-3 xl:gap-4">
          <div className="relative isolate col-span-2 flex min-h-58 items-end overflow-hidden rounded-[1.3rem] border border-white/15 bg-white/[0.07] p-5 xl:min-h-64 xl:p-6">
            <div className="relative z-10 max-w-[46%]">
              <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                <FileTextIcon aria-hidden="true" className="size-[1.125rem]" />
              </div>
              <h3 className="text-base font-medium">Creador de currículum</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">Edita tu CV y descárgalo en PDF o Word.</p>
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute top-10 -right-2 w-[48%] min-w-43 rotate-8 rounded-xl border border-white/15 bg-neutral-700 p-5 shadow-[0_16px_50px_-12px_#0009] xl:top-8 xl:right-7">
              <div className="h-44 rounded-sm border border-white/25" />
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute top-7 right-3.5 w-[46%] min-w-43 -rotate-8 rounded-xl border border-white/30 bg-neutral-100 p-5 shadow-[0_16px_50px_-12px_#0009] xl:top-8 xl:right-12">
              <div className="h-3.5 w-3/5 rounded-xs bg-neutral-800" />
              <div className="mt-2.5 h-1.5 w-2/5 rounded-full bg-neutral-300" />
              <div className="mt-4 border-t border-neutral-300 pt-3.5">
                <div className="h-1.5 w-1/3 rounded-full bg-neutral-700" />
                <div className="mt-2.5 grid gap-1.5">
                  <div className="h-1 w-full rounded-full bg-neutral-300" />
                  <div className="h-1 w-5/6 rounded-full bg-neutral-300" />
                  <div className="h-1 w-3/4 rounded-full bg-neutral-300" />
                </div>
              </div>
              <div className="mt-4 border-t border-neutral-300 pt-3.5">
                <div className="h-1.5 w-2/5 rounded-full bg-neutral-700" />
                <div className="mt-2.5 grid gap-1.5">
                  <div className="h-1 w-full rounded-full bg-neutral-300" />
                  <div className="h-1 w-3/4 rounded-full bg-neutral-300" />
                </div>
              </div>
            </div>
          </div>
          {[
            { icon: BellIcon, title: "Alertas de empleo", detail: "Revisa ofertas según tus preferencias." },
            { icon: SparklesIcon, title: "Asistente IA", detail: "Guarda conversaciones y retómalas después." },
          ].map(({ icon: Icon, title, detail }) => (
            <div key={title} className="rounded-[1.3rem] border border-white/15 bg-white/[0.07] p-5 xl:p-6">
              <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                <Icon aria-hidden="true" className="size-[1.125rem]" />
              </div>
              <h3 className="text-base font-medium">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">{detail}</p>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}

export function AuthPage({ mode, searchParams }: { mode: AuthMode; searchParams: AuthSearchParams }) {
  const isRegister = mode === "register"

  return (
    <div data-auth-page className="grid min-h-dvh flex-1 bg-background lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]">
      <div className="flex flex-col px-5 sm:px-8 lg:px-10 xl:px-14">
        <div className="flex min-h-19 items-center sm:min-h-22 lg:min-h-24">
          <Logo className="text-xl" />
        </div>
        <div className="mx-auto flex w-full max-w-101 flex-1 flex-col justify-center pt-6 pb-12 sm:pt-8 sm:pb-16 lg:pb-20">
          <h1 className="display text-[clamp(3rem,9vw,4.25rem)]">{isRegister ? "Crea tu cuenta" : "Inicia sesión"}</h1>
          <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">
            {isRegister
              ? "Guarda tus conversaciones y accede a tu perfil laboral con una cuenta gratuita."
              : "Accede a tu perfil y retoma las conversaciones que guardaste."}
          </p>
          <div className="mt-7 sm:mt-8">
            <Suspense>
              <AuthNotice searchParams={searchParams} mode={mode} />
            </Suspense>
            <AuthForm key={mode} mode={mode} appearance="page" />
          </div>
          <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            o
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleAuthButton enabled={googleAuthEnabled()} mode={mode} />
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {isRegister ? "¿Ya tienes cuenta?" : "¿Todavía no tienes cuenta?"}{" "}
            <Link href={isRegister ? "/ingresar" : "/registro"} className="inline-flex min-h-10 items-center font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
              {isRegister ? "Inicia sesión" : "Crea una gratis"}
            </Link>
          </p>
          <AuthTerms className="mx-auto mt-3 max-w-xs text-center" />
        </div>
      </div>
      <AuthPreview />
    </div>
  )
}

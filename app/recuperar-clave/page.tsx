import { ForgotPasswordForm } from "@/components/auth/password-reset-forms"
import { Logo } from "@/components/site/logo"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Recuperar contraseña",
  description: "Solicita un enlace seguro en tu correo para restablecer la contraseña de tu cuenta en MiApoyo.",
  path: "/recuperar-clave",
  noindex: true,
})

export default function RecuperarClavePage() {
  return (
    <div data-auth-page className="flex min-h-dvh flex-1 flex-col bg-background px-5 pt-20 pb-12 sm:px-8">
      <div className="mx-auto flex w-full max-w-101 flex-1 flex-col justify-center">
        <div className="mb-6">
          <Logo className="text-xl" />
        </div>
        <h1 className="display text-[clamp(2.5rem,8vw,3.75rem)]">Recupera tu clave</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">
          Escribe el correo con el que creaste tu cuenta y te enviaremos un enlace para definir una nueva contraseña.
        </p>
        <div className="mt-7">
          <ForgotPasswordForm />
        </div>
      </div>
    </div>
  )
}

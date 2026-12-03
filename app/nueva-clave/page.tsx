import { NewPasswordForm } from "@/components/auth/password-reset-forms"
import { Logo } from "@/components/site/logo"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Nueva contraseña",
  description: "Define una nueva contraseña para acceder a tu cuenta y espacio de trabajo en MiApoyo.",
  path: "/nueva-clave",
  noindex: true,
})

export default function NuevaClavePage() {
  return (
    <div data-auth-page className="flex min-h-dvh flex-1 flex-col bg-background px-5 pt-20 pb-12 sm:px-8">
      <div className="mx-auto flex w-full max-w-101 flex-1 flex-col justify-center">
        <div className="mb-6">
          <Logo className="text-xl" />
        </div>
        <h1 className="display text-[clamp(2.5rem,8vw,3.75rem)]">Nueva contraseña</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">
          Elige una contraseña nueva de al menos 8 caracteres para volver a entrar a tu cuenta.
        </p>
        <div className="mt-7">
          <NewPasswordForm />
        </div>
      </div>
    </div>
  )
}

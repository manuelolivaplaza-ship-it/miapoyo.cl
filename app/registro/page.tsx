import { AuthPage } from "@/components/auth/auth-page"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Crear cuenta gratis",
  description: "Crea una cuenta gratis en MiApoyo con tu correo o Google para guardar tus conversaciones y acceder a tu perfil laboral.",
  path: "/registro",
  noindex: true,
})

export default function RegistroPage({ searchParams }: PageProps<"/registro">) {
  return <AuthPage mode="register" searchParams={searchParams} />
}

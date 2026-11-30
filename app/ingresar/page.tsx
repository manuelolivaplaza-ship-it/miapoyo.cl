import { AuthPage } from "@/components/auth/auth-page"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Iniciar sesión",
  description: "Inicia sesión en MiApoyo con tu correo o Google para acceder a tu perfil y tus conversaciones guardadas.",
  path: "/ingresar",
  noindex: true,
})

export default function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  return <AuthPage mode="login" searchParams={searchParams} />
}

import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"

const passwordBody = z.object({
  password: z.string().min(8).max(128),
})

export async function POST(request: Request) {
  await connection()
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  const parsed = passwordBody.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Usa al menos 8 caracteres para tu nueva contraseña." }, 400)
  }

  if (auth.devUser) {
    return privateJson({ updated: true })
  }

  const { error } = await auth.supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if (error.code === "weak_password") {
      return privateJson({ message: "Elige una contraseña más segura." }, 400)
    }
    if (error.code === "same_password") {
      return privateJson({ message: "La nueva contraseña debe ser distinta a la actual." }, 400)
    }
    if (error.status === 429) {
      return privateJson({ message: "Espera un momento antes de intentarlo de nuevo." }, 429)
    }
    if (error.status === 0 || (error.status ?? 0) >= 500) {
      return privateJson({ message: "No pudimos conectar con el servicio de cuentas." }, 503)
    }
    return privateJson({ message: "No pudimos actualizar tu contraseña. Vuelve a intentarlo." }, 400)
  }

  return privateJson({ updated: true })
}

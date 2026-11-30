import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, accountProfile, authenticatedAccount, fetchAccountProfile, privateJson, profileDetails } from "@/lib/account/server"
import { clearSessionCookies, supabaseServer } from "@/lib/supabase/server"

const credentials = z.object({
  mode: z.enum(["login", "register"]),
  email: z.email().max(254),
  password: z.string().min(1).max(128),
  next: z.enum(["/asistente", "/panel"]).default("/panel"),
})

export async function GET() {
  await connection()
  const auth = await authenticatedAccount()
  if (auth.error) return privateJson({ profile: null }, auth.error.status === 401 ? 200 : auth.error.status)
  const { profile, error } = await fetchAccountProfile(auth.supabase, auth.user)
  if (error) return privateJson({ message: "No pudimos cargar los datos de tu perfil." }, 503)
  return privateJson({ profile })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const parsed = credentials.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return privateJson({ message: "Revisa el correo y la contraseña." }, 400)
  const { mode, email, password, next } = parsed.data
  if (mode === "register" && password.length < 8) return privateJson({ message: "Usa al menos 8 caracteres." }, 400)
  const supabase = await supabaseServer()
  if (!supabase) return privateJson({ message: "Las cuentas aún no están habilitadas en este sitio." }, 503)

  const callback = new URL("/auth/confirmar", process.env.MIAPOYO_AUTH_ORIGIN?.trim() || request.url)
  callback.searchParams.set("seguir", next.slice(1))
  const { data, error } = mode === "register"
    ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: callback.toString() } })
    : await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    if (error.code === "email_not_confirmed") return privateJson({ message: "Confirma tu correo antes de ingresar." }, 400)
    if (error.code === "weak_password") return privateJson({ message: "Elige una contraseña más segura." }, 400)
    if (error.status === 429) return privateJson({ message: "Espera un momento antes de intentarlo de nuevo." }, 429)
    if (error.status === 0 || (error.status ?? 0) >= 500) return privateJson({ message: "No pudimos conectar con el servicio de cuentas." }, 503)
    return privateJson({ message: mode === "login" ? "El correo o la contraseña no coinciden." : "No pudimos crear la cuenta con esos datos." }, 400)
  }
  if (!data.session || !data.user) return privateJson({ confirmationRequired: true })
  const { profile } = await fetchAccountProfile(supabase, data.user)
  return privateJson({ profile })
}

export async function PATCH(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const parsed = profileDetails.strict().safeParse(await request.json().catch(() => null))
  if (!parsed.success) return privateJson({ message: "Revisa los campos del perfil." }, 400)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  const { data, error } = await auth.supabase.rpc("update_miapoyo_profile", { changes: parsed.data }).single<{ details: unknown; updated_at: string }>()
  if (error || !data) return privateJson({ message: "No pudimos guardar tu perfil. Intenta de nuevo." }, 503)
  return privateJson({ profile: accountProfile(auth.user, data.details, data.updated_at) })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error?.status === 409) return auth.error
  if (auth.supabase) await auth.supabase.auth.signOut({ scope: "local" })
  await clearSessionCookies()
  return privateJson({ profile: null })
}

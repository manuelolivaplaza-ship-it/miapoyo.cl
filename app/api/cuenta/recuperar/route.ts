import { connection } from "next/server"
import { z } from "zod"
import { isLocalDevAuthEnabled } from "@/lib/account/dev-store"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp, consumePersistent } from "@/lib/ai/rate-limit"
import { supabaseServer } from "@/lib/supabase/server"

const recoverBody = z.object({
  email: z.email().max(254),
})

export async function POST(request: Request) {
  await connection()
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const limit = await consumePersistent("message", `recover:${clientIp(request)}`)
  if (!limit.ok) {
    return privateJson({ message: limit.message, retryAfterSeconds: limit.retryAfterSeconds }, 429)
  }

  const parsed = recoverBody.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Ingresa un correo válido." }, 400)
  }

  const supabase = await supabaseServer()
  if (!supabase) {
    if (isLocalDevAuthEnabled()) {
      return privateJson({ sent: true, devDirectReset: true })
    }
    return privateJson({ message: "Las cuentas aún no están habilitadas en este sitio." }, 503)
  }

  const origin = (process.env.MIAPOYO_AUTH_ORIGIN?.trim() || new URL(request.url).origin).replace(/\/$/, "")
  await supabase.auth
    .resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/auth/confirmar?seguir=/nueva-clave`,
    })
    .catch(() => undefined)

  return privateJson({ sent: true })
}

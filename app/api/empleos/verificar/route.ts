import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { verifyEmployerOfferToken } from "@/lib/jobs/moderation"

const verifySchema = z.object({
  token: z.string().trim().min(32, "Token inválido.").max(128),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const parsed = verifySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Token de verificación inválido." }, 400)
  }

  const result = await verifyEmployerOfferToken(parsed.data.token)
  if (!result.ok) {
    const status =
      result.code === "unavailable"
        ? 503
        : result.code === "error"
          ? 502
          : result.code === "expired"
            ? 410
            : 400
    return privateJson({ ok: false, code: result.code, message: result.message }, status)
  }

  return privateJson({
    ok: true,
    offer: result.offer,
    status: "pending_review",
    message: "Correo verificado. Tu aviso pasó a la cola de moderación de MiApoyo.cl.",
  })
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? ""
  const result = await verifyEmployerOfferToken(token)
  if (!result.ok) {
    const status =
      result.code === "unavailable"
        ? 503
        : result.code === "error"
          ? 502
          : result.code === "expired"
            ? 410
            : 400
    return privateJson({ ok: false, code: result.code, message: result.message }, status)
  }

  return privateJson({
    ok: true,
    offer: result.offer,
    status: "pending_review",
    message: "Correo verificado. Tu aviso pasó a la cola de moderación de MiApoyo.cl.",
  })
}

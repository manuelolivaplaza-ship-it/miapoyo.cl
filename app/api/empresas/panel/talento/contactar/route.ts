import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import {
  getEmployerSession,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { isTalentSearchEnabled, requestTalentContact } from "@/lib/empresas/talent"

const contactSchema = z.object({
  anonymousId: z.string().trim().min(8).max(64),
  offerId: z.string().trim().min(3).max(160),
  message: z.string().trim().min(20, "Escribe un mensaje claro de al menos 20 caracteres.").max(1200),
})

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  if (!isTalentSearchEnabled()) {
    return privateJson({ message: "La búsqueda de talento está desactivada temporalmente." }, 503)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para contactar candidatos." }, 401)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "contact_talent")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const parsed = contactSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Revisa los datos de contacto." }, 400)
  }

  const result = await requestTalentContact({
    employer: check.employer,
    actorEmail: session.email,
    anonymousId: parsed.data.anonymousId,
    offerId: parsed.data.offerId,
    message: parsed.data.message,
  })

  if (!result.ok) {
    return privateJson({ message: result.message }, 400)
  }

  return privateJson(result, 201)
}

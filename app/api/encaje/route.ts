import { after, connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { applyGuestCookie } from "@/lib/ai/guest-identity"
import { rankForProfile } from "@/lib/encaje/rank"
import { resolveEncajeSubject } from "@/lib/encaje/subject"

// POST /api/encaje — ranking «Mejor para ti»: las ofertas que mejor encajan con el perfil,
// con su puntaje 0–100 y su explicación. Cuentas: perfil guardado + CV. Invitados: perfil local.

const bodySchema = z.object({ profile: z.unknown().optional() })

export async function POST(request: Request) {
  await connection()
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  let body: z.infer<typeof bodySchema> = {}
  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (parsed.success) body = parsed.data
  } catch {
    // Cuerpo vacío: se usa el perfil de la cuenta, si hay.
  }

  const subject = await resolveEncajeSubject(request, body.profile)
  const respond = (res: Response) => applyGuestCookie(res, subject.cookieToSet)
  if (!subject.profile) return respond(privateJson({ profile: false, results: [] }))

  const ranking = await rankForProfile({
    subjectKey: subject.subjectKey,
    userId: subject.userId,
    profile: subject.profile,
    defer: (task) => after(() => task().catch((error: unknown) => console.warn(`[encaje] ${(error as Error).message}`))),
  })
  if (!ranking) return respond(privateJson({ profile: true, results: [], message: "El puntaje de encaje no está disponible." }, 503))
  return respond(privateJson({ profile: true, ...ranking }))
}

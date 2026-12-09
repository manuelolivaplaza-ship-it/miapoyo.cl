import { after, connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { applyGuestCookie } from "@/lib/ai/guest-identity"
import { offerIdPattern } from "@/lib/jobs/catalog-model"
import { encajeAdmin, scoreOneOffer, WEIGHTS_VERSION } from "@/lib/encaje/rank"
import { resolveEncajeSubject } from "@/lib/encaje/subject"

// POST /api/encaje/senal — señal de feedback sobre una oferta (guardar, «no me interesa», clic en
// postular). Se guarda con el puntaje y sus componentes, recalculados en el servidor, para ajustar
// los pesos con scripts/encaje/ajustar-pesos.ts. Solo se registra si la persona tiene perfil.

const bodySchema = z.object({
  jobId: z.string().regex(offerIdPattern),
  signal: z.enum(["guardar", "no_me_interesa", "postular"]),
  profile: z.unknown().optional(),
})

export async function POST(request: Request) {
  await connection()
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  let body: z.infer<typeof bodySchema>
  try {
    const raw: unknown = JSON.parse(await request.text())
    const parsed = bodySchema.safeParse(raw)
    if (!parsed.success) return privateJson({ message: "Señal inválida." }, 400)
    body = parsed.data
  } catch {
    return privateJson({ message: "Señal inválida." }, 400)
  }

  const subject = await resolveEncajeSubject(request, body.profile)
  const respond = (res: Response) => applyGuestCookie(res, subject.cookieToSet)
  const supabase = encajeAdmin()
  if (!subject.profile || !supabase) return respond(new Response(null, { status: 204 }))
  const profile = subject.profile

  after(async () => {
    const fit = await scoreOneOffer(profile, body.jobId)
    const { error } = await supabase.from("miapoyo_fit_feedback").upsert(
      {
        subject_key: subject.subjectKey,
        user_id: subject.userId,
        job_id: body.jobId,
        signal: body.signal,
        score: fit?.score ?? null,
        components: fit?.components ?? {},
        weights_version: WEIGHTS_VERSION,
      },
      { onConflict: "subject_key,job_id,signal", ignoreDuplicates: true },
    )
    if (error) console.warn(`[encaje:senal] ${error.message}`)
  })
  return respond(new Response(null, { status: 204 }))
}

import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { publishImportBatch } from "@/lib/empresas/bulk-import"
import { getEmployerSession, requireEmployerPermission, resolveEmployerContext } from "@/lib/empresas/store"

const bodySchema = z.object({
  offerIds: z.array(z.string().trim().min(3).max(160)).max(2500).optional(),
})

export async function POST(request: Request, context: { params: Promise<{ batchId: string }> }) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para publicar el lote." }, 401)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "manage_offers")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const { batchId } = await context.params
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})))
  const result = await publishImportBatch({
    employer: check.employer,
    actorEmail: session.email,
    batchId,
    offerIds: parsed.success ? parsed.data.offerIds : undefined,
  })

  if (!result.ok) {
    return privateJson({ message: result.message }, 400)
  }

  return privateJson(result)
}

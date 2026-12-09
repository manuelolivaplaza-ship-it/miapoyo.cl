import { acceptsMutation, privateJson } from "@/lib/account/server"
import { undoImportBatch } from "@/lib/empresas/bulk-import"
import { getEmployerSession, requireEmployerPermission, resolveEmployerContext } from "@/lib/empresas/store"

export async function POST(request: Request, context: { params: Promise<{ batchId: string }> }) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para deshacer el lote." }, 401)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "bulk_import")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const { batchId } = await context.params
  const result = await undoImportBatch({
    employer: check.employer,
    actorEmail: session.email,
    batchId,
  })

  if (!result.ok) {
    return privateJson({ message: result.message }, 400)
  }

  return privateJson(result)
}

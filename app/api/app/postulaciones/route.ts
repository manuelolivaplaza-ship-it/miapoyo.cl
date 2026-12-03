import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { offerIdPattern } from "@/lib/jobs/catalog-model"
import { applicationStatuses, offerSnapshotSchema } from "@/lib/platform/types"

const upsertSchema = z.object({
  offerId: z.string().regex(offerIdPattern),
  status: z.enum(applicationStatuses),
  snapshot: offerSnapshotSchema,
  notes: z.string().max(1000).optional(),
  pitch: z.string().max(1500).nullable().optional(),
  appliedAt: z.string().nullable().optional(),
  followUpAt: z.string().nullable().optional(),
})

const deleteSchema = z.object({
  offerId: z.string().regex(offerIdPattern),
})

export async function PUT(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  const parsed = upsertSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return privateJson({ message: "Revisa los datos de la postulación." }, 400)
  const item = parsed.data

  const nowIso = new Date().toISOString()
  const appliedAt =
    item.appliedAt !== undefined
      ? item.appliedAt
      : item.status === "postule"
        ? nowIso
        : null
  const followUpAt =
    item.followUpAt !== undefined
      ? item.followUpAt
      : item.status === "postule"
        ? new Date(Date.now() + 7 * 86_400_000).toISOString()
        : null

  const payload: Record<string, unknown> = {
    user_id: auth.user.id,
    offer_id: item.offerId,
    status: item.status,
    offer_snapshot: item.snapshot,
    ...(item.notes !== undefined ? { notes: item.notes } : {}),
    ...(item.pitch !== undefined ? { pitch: item.pitch } : {}),
    ...(appliedAt !== null ? { applied_at: appliedAt } : {}),
    ...(followUpAt !== null ? { follow_up_at: followUpAt } : {}),
  }

  const { data, error } = await auth.supabase
    .from("miapoyo_applications")
    .upsert(payload, { onConflict: "user_id,offer_id" })
    .select("offer_id, status, offer_snapshot, notes, pitch, applied_at, follow_up_at, updated_at")
    .single()

  if (error || !data) {
    return privateJson({ savedInCloud: false, updatedAt: nowIso })
  }

  return privateJson({
    savedInCloud: true,
    record: {
      offerId: data.offer_id,
      status: data.status,
      snapshot: data.offer_snapshot,
      notes: data.notes ?? "",
      pitch: data.pitch ?? null,
      appliedAt: data.applied_at ?? null,
      followUpAt: data.follow_up_at ?? null,
      updatedAt: data.updated_at,
    },
  })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return privateJson({ message: "Identificador inválido." }, 400)

  await auth.supabase
    .from("miapoyo_applications")
    .delete()
    .eq("user_id", auth.user.id)
    .eq("offer_id", parsed.data.offerId)

  return privateJson({ deleted: true })
}

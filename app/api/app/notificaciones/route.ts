import { connection } from "next/server"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"

const patchBody = z.object({
  id: z.string().max(160).optional(),
  offerId: z.string().max(160).optional(),
  all: z.boolean().optional(),
})

export async function GET(request: Request) {
  await connection()
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  if (auth.devUser) {
    return privateJson({ notifications: [], persistedInCloud: false })
  }

  const query = await auth.supabase
    .from("miapoyo_notifications")
    .select("id, offer_id, title, company, score, url, read, found_at")
    .eq("user_id", auth.user.id)
    .order("found_at", { ascending: false })
    .limit(40)

  if (query.error || !query.data) {
    return privateJson({ notifications: [], persistedInCloud: false })
  }

  const notifications = query.data.map((row) => ({
    id: String(row.id),
    offerId: String(row.offer_id),
    title: String(row.title),
    company: String(row.company),
    score: Number(row.score),
    url: String(row.url),
    read: Boolean(row.read),
    foundAt: String(row.found_at),
  }))

  return privateJson({ notifications, persistedInCloud: true })
}

export async function PATCH(request: Request) {
  await connection()
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error

  const parsed = patchBody.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return privateJson({ message: "Parámetros inválidos." }, 400)
  }

  if (auth.devUser) {
    return privateJson({ updated: true })
  }

  let query = auth.supabase
    .from("miapoyo_notifications")
    .update({ read: true })
    .eq("user_id", auth.user.id)
    .eq("read", false)

  if (parsed.data.id) {
    query = query.eq("id", parsed.data.id)
  } else if (parsed.data.offerId) {
    query = query.eq("offer_id", parsed.data.offerId)
  }

  const result = await query
  return privateJson({ updated: !result.error })
}

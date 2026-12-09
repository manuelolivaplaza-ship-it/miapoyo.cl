import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { checkAndAutoPauseEmployerOnBlock } from "@/lib/empresas/talent"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const decisionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
    requestId: z.string().uuid(),
    shareFields: z.array(z.enum(["name", "email", "phone", "cv_summary"])).min(1).max(4),
    ttlDays: z.number().int().min(7).max(60).default(30),
  }),
  z.object({
    action: z.enum(["reject", "block"]),
    requestId: z.string().uuid(),
  }),
])

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export async function GET(request: Request) {
  const auth = await authenticatedAccount(request)
  if ("error" in auth) return auth.error

  const admin = getAdminClient()
  if (!admin || !UUID_RE.test(auth.user.id)) {
    return privateJson({ views: [], requests: [] })
  }

  const [viewsRes, reqsRes] = await Promise.all([
    admin
      .from("miapoyo_talent_profile_views")
      .select("id, employer_name, viewed_at")
      .eq("candidate_user_id", auth.user.id)
      .order("viewed_at", { ascending: false })
      .limit(40),
    admin
      .from("miapoyo_talent_contact_requests")
      .select("id, employer_id, offer_id, message, status, share_expires_at, responded_at, created_at")
      .eq("candidate_user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ])

  return privateJson({
    views: viewsRes.data ?? [],
    requests: reqsRes.data ?? [],
  })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }

  const auth = await authenticatedAccount(request)
  if ("error" in auth) return auth.error

  const admin = getAdminClient()
  if (!admin || !UUID_RE.test(auth.user.id)) {
    return privateJson({ message: "Servicio de talento no disponible en este entorno." }, 503)
  }

  const parsed = decisionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Acción inválida." }, 400)
  }

  const { data: reqRow } = await admin
    .from("miapoyo_talent_contact_requests")
    .select("id, employer_id, candidate_user_id, status")
    .eq("id", parsed.data.requestId)
    .eq("candidate_user_id", auth.user.id)
    .maybeSingle()

  if (!reqRow) {
    return privateJson({ message: "Solicitud no encontrada." }, 404)
  }

  const nowIso = new Date().toISOString()

  if (parsed.data.action === "accept") {
    const { profile } = await fetchAccountProfile(auth.supabase, auth.user)
    const sharedContact: Record<string, unknown> = {}
    if (parsed.data.shareFields.includes("name")) sharedContact.name = profile?.name ?? auth.user.email ?? "Candidato"
    if (parsed.data.shareFields.includes("email")) sharedContact.email = profile?.email ?? auth.user.email ?? null
    if (parsed.data.shareFields.includes("phone")) sharedContact.phone = profile?.phone ?? null
    if (parsed.data.shareFields.includes("cv_summary")) sharedContact.summary = profile?.headline ?? profile?.cargo ?? null

    const expiresAt = new Date(Date.now() + parsed.data.ttlDays * 86_400_000).toISOString()

    await admin
      .from("miapoyo_talent_contact_requests")
      .update({
        status: "accepted",
        shared_fields: parsed.data.shareFields,
        shared_payload: sharedContact,
        share_expires_at: expiresAt,
        responded_at: nowIso,
      })
      .eq("id", reqRow.id)

    return privateJson({ ok: true, status: "accepted", sharedExpiresAt: expiresAt })
  }

  const nextStatus = parsed.data.action === "block" ? "blocked" : "rejected"
  await admin
    .from("miapoyo_talent_contact_requests")
    .update({ status: nextStatus, shared_payload: {}, responded_at: nowIso })
    .eq("id", reqRow.id)

  if (parsed.data.action === "block") {
    await admin.from("miapoyo_talent_blocks").upsert(
      {
        candidate_user_id: auth.user.id,
        employer_id: reqRow.employer_id,
        reason: "blocked_by_candidate",
      },
      { onConflict: "candidate_user_id,employer_id" },
    )
    await checkAndAutoPauseEmployerOnBlock(reqRow.employer_id)
  }

  return privateJson({ ok: true, status: nextStatus })
}

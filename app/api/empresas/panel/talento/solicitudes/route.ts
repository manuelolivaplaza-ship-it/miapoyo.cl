import { privateJson } from "@/lib/account/server"
import {
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { anonymousCandidateToken } from "@/lib/empresas/talent"

export async function GET() {
  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para ver tus solicitudes de contacto." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "search_talent")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_talent_contact_requests?employer_id=eq.${encodeURIComponent(check.employer.id)}&select=id,candidate_user_id,offer_id,message,status,shared_payload,share_expires_at,responded_at,created_at&order=created_at.desc&limit=100`,
    {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => null)

  const rows = res && res.ok ? ((await res.json()) as Array<Record<string, unknown>>) : []
  const nowIso = new Date().toISOString()

  return privateJson({
    ok: true,
    requests: rows.map((r) => {
      const isAccepted = r.status === "accepted"
      const expiresAt = typeof r.share_expires_at === "string" ? r.share_expires_at : null
      const unexpired = !expiresAt || expiresAt > nowIso
      return {
        id: r.id,
        anonymousId: anonymousCandidateToken(String(r.candidate_user_id ?? ""), check.employer.id),
        offerId: r.offer_id,
        message: r.message,
        status: r.status,
        sharedContact: isAccepted && unexpired ? r.shared_payload : null,
        sharedExpiresAt: expiresAt,
        respondedAt: r.responded_at,
        createdAt: r.created_at,
      }
    }),
  })
}

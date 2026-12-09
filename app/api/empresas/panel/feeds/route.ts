import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { recordAuditLog } from "@/lib/empresas/audit"
import { syncEmployerFeed, type EmployerFeedRow } from "@/lib/empresas/feed-sync"
import {
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { assertSafePublicHttpsUrl } from "@/lib/security/ssrf"

const createFeedSchema = z.object({
  feedUrl: z.string().trim().url().max(500),
  format: z.enum(["json", "xml"]).default("json"),
  rightsDeclared: z.literal(true, {
    error: "Debes declarar que los avisos de este feed son propios y autorizados para publicar en MiApoyo.",
  }),
  syncNow: z.boolean().optional().default(true),
})

export async function GET() {
  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Inicia sesión para ver tus feeds." }, 401)

  const db = getSupabaseAdminConfig()
  if (!db) return privateJson({ message: "Base de datos no configurada." }, 503)

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "manage_feeds_ats")
  if (!check.ok) return privateJson({ message: check.message }, check.status)

  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_employer_feeds?employer_id=eq.${encodeURIComponent(check.employer.id)}&select=id,employer_id,feed_url,format,status,rights_accepted,rights_version,last_synced_at,last_result,last_error,offers_active_count,created_at&order=created_at.desc&limit=20`,
    {
      headers: { apikey: db.key, Authorization: `Bearer ${db.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  ).catch(() => null)

  const feeds = res && res.ok ? await res.json() : []
  return privateJson({ ok: true, feeds })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Inicia sesión para registrar un feed." }, 401)

  const db = getSupabaseAdminConfig()
  if (!db) return privateJson({ message: "Base de datos no configurada." }, 503)

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "manage_feeds_ats")
  if (!check.ok) return privateJson({ message: check.message }, check.status)

  const parsed = createFeedSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: parsed.error.issues[0]?.message ?? "Datos inválidos." }, 400)
  }

  try {
    await assertSafePublicHttpsUrl(parsed.data.feedUrl)
  } catch (err) {
    return privateJson({ message: err instanceof Error ? err.message : "URL de feed no segura." }, 400)
  }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  }

  const createRes = await fetch(`${db.url}/rest/v1/miapoyo_employer_feeds`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      employer_id: check.employer.id,
      feed_url: parsed.data.feedUrl,
      format: parsed.data.format,
      status: "active",
      rights_accepted: true,
      rights_version: "2026-12-v1",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })

  if (!createRes.ok) {
    return privateJson({ message: "No pudimos registrar el feed en este momento." }, 503)
  }

  const createdRows = (await createRes.json()) as EmployerFeedRow[]
  const feed = createdRows[0]

  await recordAuditLog({
    employerId: check.employer.id,
    actorEmail: session.email,
    action: "feed_registered",
    targetType: "feed",
    targetId: feed?.id ?? parsed.data.feedUrl,
    metadata: { feedUrl: parsed.data.feedUrl, format: parsed.data.format },
  })

  let syncResult: { ok: boolean; syncedCount: number; closedCount: number; message: string } | null = null
  if (parsed.data.syncNow && feed) {
    syncResult = await syncEmployerFeed({ feed, employer: check.employer, actorEmail: session.email })
  }

  return privateJson({ ok: true, feed, syncResult }, 201)
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Solicitud no permitida." }, 403)
  }

  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Inicia sesión para desactivar un feed." }, 401)

  const db = getSupabaseAdminConfig()
  if (!db) return privateJson({ message: "Base de datos no configurada." }, 503)

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "manage_feeds_ats")
  if (!check.ok) return privateJson({ message: check.message }, check.status)

  const url = new URL(request.url)
  const feedId = url.searchParams.get("id")?.trim()
  if (!feedId) return privateJson({ message: "Falta id del feed." }, 400)

  await fetch(
    `${db.url}/rest/v1/miapoyo_employer_feeds?id=eq.${encodeURIComponent(feedId)}&employer_id=eq.${encodeURIComponent(check.employer.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: "paused" }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    },
  )

  await recordAuditLog({
    employerId: check.employer.id,
    actorEmail: session.email,
    action: "feed_paused",
    targetType: "feed",
    targetId: feedId,
  })

  return privateJson({ ok: true, paused: true })
}

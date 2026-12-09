import "server-only"

export function maskIpPrefix(rawIp: string | null | undefined): string {
  const clean = (rawIp ?? "").trim()
  if (!clean || clean === "unknown") return "unknown"
  if (clean.includes(":")) {
    const parts = clean.split(":").filter(Boolean)
    return `${parts.slice(0, 4).join(":")}::/64`
  }
  const v4 = clean.split(".")
  if (v4.length === 4) {
    return `${v4[0]}.${v4[1]}.${v4[2]}.0/24`
  }
  return "masked"
}

export interface AuditLogInput {
  employerId?: string | null
  actorEmail?: string | null
  actorUserId?: string | null
  action: string
  targetType?: string
  targetId?: string
  ip?: string | null
  result?: "ok" | "denied" | "error"
  metadata?: Record<string, unknown>
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return

  const row = {
    employer_id: input.employerId ?? null,
    actor_email: input.actorEmail ? input.actorEmail.toLowerCase().slice(0, 160) : null,
    actor_user_id: input.actorUserId ?? null,
    action: input.action.slice(0, 80),
    target_type: input.targetType?.slice(0, 60) ?? null,
    target_id: input.targetId?.slice(0, 140) ?? null,
    ip_prefix: maskIpPrefix(input.ip),
    result: input.result ?? "ok",
    metadata: input.metadata ?? {},
  }

  await fetch(`${url.replace(/\/+$/, "")}/rest/v1/miapoyo_audit_logs`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  }).catch(() => undefined)
}

export async function listEmployerAuditLogs(employerId: string, limit = 100) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return []
  try {
    const res = await fetch(
      `${url.replace(/\/+$/, "")}/rest/v1/miapoyo_audit_logs?employer_id=eq.${encodeURIComponent(employerId)}&select=id,actor_email,action,target_type,target_id,ip_prefix,result,metadata,created_at&order=created_at.desc&limit=${Math.min(200, Math.max(1, limit))}`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      },
    )
    if (!res.ok) return []
    const rows = (await res.json()) as Array<Record<string, unknown>>
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

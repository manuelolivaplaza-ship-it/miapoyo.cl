import crypto from "node:crypto"
import { cookies } from "next/headers"
import { z } from "zod"
import { acceptsMutation, privateJson } from "@/lib/account/server"
import { clientIp } from "@/lib/ai/rate-limit"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { recordAuditLog } from "@/lib/empresas/audit"
import { EMPLOYER_ROLES } from "@/lib/empresas/roles"
import {
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"
import { EMPLOYER_SESSION_COOKIE, signEmployerSessionToken } from "@/lib/jobs/ats-connections"
import { extractEmailDomain } from "@/lib/jobs/scam-filter"
import { siteConfig } from "@/lib/site"

const inviteSchema = z.object({
  action: z.literal("invite"),
  email: z.string().trim().email().max(160),
  role: z.enum(EMPLOYER_ROLES),
})

const changeRoleSchema = z.object({
  action: z.literal("change_role"),
  memberId: z.string().uuid(),
  role: z.enum(EMPLOYER_ROLES),
})

const acceptInviteSchema = z.object({
  action: z.literal("accept_invite"),
  token: z.string().trim().min(10).max(200),
})

const actionSchema = z.discriminatedUnion("action", [inviteSchema, changeRoleSchema, acceptInviteSchema])

export async function GET() {
  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Sesión requerida." }, 401)

  const ctx = await resolveEmployerContext(session)
  const perm = requireEmployerPermission(ctx, "view_stats")
  if (!perm.ok) return privateJson({ message: perm.message }, perm.status)

  const db = getSupabaseAdminConfig()
  if (!db) return privateJson({ message: "Base de datos no configurada." }, 503)

  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, Accept: "application/json" }
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_employer_members?employer_id=eq.${encodeURIComponent(perm.employer.id)}&status=neq.removed&select=id,email,full_name,role,status,weekly_digest_enabled,daily_applications_digest,created_at&order=created_at.asc`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
  )
  const members = res.ok ? await res.json() : []
  return privateJson({ ok: true, members, employer: perm.employer, myRole: perm.member.role })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Origen no permitido." }, 403)
  const rawBody = await request.json().catch(() => null)
  const parsed = actionSchema.safeParse(rawBody)
  if (!parsed.success) return privateJson({ message: "Solicitud inválida." }, 400)

  const db = getSupabaseAdminConfig()
  if (!db) return privateJson({ message: "Base de datos no configurada." }, 503)
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  }
  const ip = clientIp(request)

  if (parsed.data.action === "accept_invite") {
    const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex")
    const invRes = await fetch(
      `${db.url}/rest/v1/miapoyo_employer_invitations?token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,employer_id,email,role,expires_at,accepted_at&limit=1`,
      { headers, cache: "no-store" },
    )
    const rows = invRes.ok ? ((await invRes.json()) as Array<{ id: string; employer_id: string; email: string; role: string; expires_at: string; accepted_at: string | null }>) : []
    const inv = rows[0]
    if (!inv || inv.accepted_at || Date.parse(inv.expires_at) < Date.now()) {
      return privateJson({ message: "La invitación no es válida o venció." }, 400)
    }

    await fetch(`${db.url}/rest/v1/miapoyo_employer_members?on_conflict=employer_id,email`, {
      method: "POST",
      headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        employer_id: inv.employer_id,
        email: inv.email.toLowerCase(),
        role: inv.role,
        status: "active",
      }),
      cache: "no-store",
    })
    await fetch(`${db.url}/rest/v1/miapoyo_employer_invitations?id=eq.${encodeURIComponent(inv.id)}`, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ accepted_at: new Date().toISOString() }),
      cache: "no-store",
    })
    await recordAuditLog({
      employerId: inv.employer_id,
      actorEmail: inv.email,
      action: "team.accept_invite",
      targetType: "member",
      targetId: inv.email,
      ip,
    })
    // El enlace llegó al correo invitado: abrirlo prueba que es suyo, así que entra directo al panel de esa empresa.
    const jar = await cookies()
    jar.set(
      EMPLOYER_SESSION_COOKIE,
      signEmployerSessionToken({ email: inv.email.toLowerCase(), companySlug: null, employerId: inv.employer_id }),
      { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86_400 },
    )
    return privateJson({ ok: true, email: inv.email.toLowerCase(), message: "Invitación aceptada. Ya eres parte del equipo." })
  }

  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Sesión requerida." }, 401)
  const ctx = await resolveEmployerContext(session)
  const perm = requireEmployerPermission(ctx, "manage_team")
  if (!perm.ok) return privateJson({ message: perm.message }, perm.status)

  if (parsed.data.action === "invite") {
    const targetEmail = parsed.data.email.toLowerCase()
    const dom = extractEmailDomain(targetEmail)
    if (!dom || dom !== perm.employer.primary_domain) {
      return privateJson(
        { message: `El correo invitado debe pertenecer al dominio verificado (${perm.employer.primary_domain}).` },
        400,
      )
    }
    const rawToken = crypto.randomBytes(24).toString("base64url")
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex")
    await fetch(`${db.url}/rest/v1/miapoyo_employer_invitations`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        employer_id: perm.employer.id,
        email: targetEmail,
        role: parsed.data.role,
        invited_by_email: perm.member.email,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      }),
      cache: "no-store",
    })

    const inviteUrl = `${siteConfig.url}/empresas/panel?invitacion=${encodeURIComponent(rawToken)}`
    await sendTransactionalEmail({
      to: targetEmail,
      subject: `Invitación al panel de ${perm.employer.name} en MiApoyo.cl`,
      text: `${perm.member.email} te invitó como ${parsed.data.role} al panel de ${perm.employer.name}. Acepta aquí: ${inviteUrl}`,
      html: `<p><strong>${perm.member.email}</strong> te invitó con rol <strong>${parsed.data.role}</strong> al panel de <strong>${perm.employer.name}</strong>.</p><p><a href="${inviteUrl}">Aceptar invitación</a></p>`,
    })

    await recordAuditLog({
      employerId: perm.employer.id,
      actorEmail: perm.member.email,
      action: "team.invite",
      targetType: "member",
      targetId: targetEmail,
      ip,
      metadata: { role: parsed.data.role },
    })

    return privateJson({
      ok: true,
      ...(process.env.NODE_ENV !== "production" ? { previewUrl: inviteUrl } : {}),
      message: `Invitación enviada a ${targetEmail}.`,
    })
  }

  // change_role
  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_employer_members?id=eq.${encodeURIComponent(parsed.data.memberId)}&employer_id=eq.${encodeURIComponent(perm.employer.id)}`,
    {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ role: parsed.data.role, updated_at: new Date().toISOString() }),
      cache: "no-store",
    },
  )
  if (!res.ok) {
    return privateJson({ message: "No pudimos cambiar el rol (debe quedar al menos un propietario activo)." }, 400)
  }

  await recordAuditLog({
    employerId: perm.employer.id,
    actorEmail: perm.member.email,
    action: "team.change_role",
    targetType: "member",
    targetId: parsed.data.memberId,
    ip,
    metadata: { role: parsed.data.role },
  })
  return privateJson({ ok: true, message: "Rol actualizado." })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Origen no permitido." }, 403)
  const session = await getEmployerSession()
  if (!session) return privateJson({ message: "Sesión requerida." }, 401)
  const ctx = await resolveEmployerContext(session)
  const perm = requireEmployerPermission(ctx, "manage_team")
  if (!perm.ok) return privateJson({ message: perm.message }, perm.status)

  const memberId = new URL(request.url).searchParams.get("memberId")?.trim()
  if (!memberId) return privateJson({ message: "Falta memberId." }, 400)

  const db = getSupabaseAdminConfig()
  if (!db) return privateJson({ message: "Base de datos no configurada." }, 503)

  const res = await fetch(
    `${db.url}/rest/v1/miapoyo_employer_members?id=eq.${encodeURIComponent(memberId)}&employer_id=eq.${encodeURIComponent(perm.employer.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: db.key,
        Authorization: `Bearer ${db.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ status: "removed", updated_at: new Date().toISOString() }),
      cache: "no-store",
    },
  )
  if (!res.ok) {
    return privateJson({ message: "No pudimos quitar al miembro (debe quedar al menos un propietario activo)." }, 400)
  }

  await recordAuditLog({
    employerId: perm.employer.id,
    actorEmail: perm.member.email,
    action: "team.remove",
    targetType: "member",
    targetId: memberId,
    ip: clientIp(request),
  })
  return privateJson({ ok: true, message: "Miembro eliminado del equipo." })
}

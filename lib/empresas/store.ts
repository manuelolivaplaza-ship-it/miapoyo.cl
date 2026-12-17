import "server-only"

import crypto from "node:crypto"
import { cookies } from "next/headers"
import {
  EMPLOYER_SESSION_COOKIE,
  verifyEmployerSessionToken,
  type EmployerSessionPayload,
} from "@/lib/jobs/ats-connections"
import { plainText, slugifyCompany } from "@/lib/jobs/catalog-normalize"
import { extractEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"
import { canRole, type EmployerPermission, type EmployerRole } from "./roles"
import { evaluateEmployerAutoVerification } from "./verification-policy"

export const EMPLOYER_TERMS_VERSION = "2026-12-v2"

export interface EmployerRecord {
  id: string
  name: string
  slug: string
  rut: string
  rut_valid: boolean
  website: string | null
  primary_domain: string
  status: "pending_review" | "verified" | "trusted" | "suspended"
  trust_tier: "new" | "trusted"
  approved_offers_count: number
  claimed_at: string | null
  suspended_at: string | null
  talent_paused_until: string | null
  logo_url?: string | null
  logo_url_192?: string | null
  logo_updated_at?: string | null
  verification_reason?: string | null
  verification_rule?: string | null
  verified_mode?: "auto" | "manual" | null
  verified_at?: string | null
}

export interface EmployerMemberRecord {
  id: string
  employer_id: string
  email: string
  full_name: string | null
  role: EmployerRole
  status: "pending" | "active" | "removed"
  weekly_digest_enabled: boolean
  daily_applications_digest: boolean
}

export interface ResolvedEmployerContext {
  session: EmployerSessionPayload
  activeEmployer: EmployerRecord | null
  activeMember: EmployerMemberRecord | null
  companies: Array<{ employer: EmployerRecord; role: EmployerRole }>
}

export function getSupabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

export function getEmployerConfigLimits() {
  return {
    offerTtlDays: Math.max(7, Math.min(90, Number(process.env.EMPLOYER_OFFER_TTL_DAYS ?? 30))),
    maxRenewals: Math.max(0, Math.min(10, Number(process.env.EMPLOYER_MAX_RENEWALS ?? 3))),
    unverifiedMaxOffers: Math.max(1, Math.min(20, Number(process.env.EMPLOYER_UNVERIFIED_MAX_OFFERS ?? 5))),
    trustMinApproved: Math.max(1, Math.min(50, Number(process.env.EMPLOYER_TRUST_MIN_APPROVED ?? 5))),
  }
}

export async function getEmployerSession(): Promise<EmployerSessionPayload | null> {
  const jar = await cookies()
  return verifyEmployerSessionToken(jar.get(EMPLOYER_SESSION_COOKIE)?.value)
}

export async function resolveEmployerContext(
  session: EmployerSessionPayload,
  requestedEmployerId?: string | null,
): Promise<ResolvedEmployerContext> {
  const db = getSupabaseAdminConfig()
  if (!db) {
    return { session, activeEmployer: null, activeMember: null, companies: [] }
  }

  const headers = { apikey: db.key, Authorization: `Bearer ${db.key}`, Accept: "application/json" }
  const email = session.email.toLowerCase()

  try {
    const membersRes = await fetch(
      `${db.url}/rest/v1/miapoyo_employer_members?email=eq.${encodeURIComponent(email)}&status=eq.active&select=id,employer_id,email,full_name,role,status,weekly_digest_enabled,daily_applications_digest&limit=30`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    const members = membersRes.ok ? ((await membersRes.json()) as EmployerMemberRecord[]) : []
    if (!Array.isArray(members) || members.length === 0) {
      return { session, activeEmployer: null, activeMember: null, companies: [] }
    }

    const empIds = [...new Set(members.map((m) => m.employer_id))]
    const baseCols =
      "id,name,slug,rut,rut_valid,website,primary_domain,status,trust_tier,approved_offers_count,claimed_at,suspended_at,talent_paused_until"
    let empRes = await fetch(
      `${db.url}/rest/v1/miapoyo_employers?id=in.(${empIds.map((id) => `"${id}"`).join(",")})&select=${baseCols},logo_url,logo_url_192,logo_updated_at,verification_reason,verification_rule,verified_mode,verified_at`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    if (!empRes.ok) {
      empRes = await fetch(
        `${db.url}/rest/v1/miapoyo_employers?id=in.(${empIds.map((id) => `"${id}"`).join(",")})&select=${baseCols}`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      )
    }
    const employers = empRes.ok ? ((await empRes.json()) as EmployerRecord[]) : []
    const empById = new Map(employers.map((e) => [e.id, e]))

    const companies: Array<{ employer: EmployerRecord; role: EmployerRole }> = []
    for (const m of members) {
      const emp = empById.get(m.employer_id)
      if (emp) companies.push({ employer: emp, role: m.role })
    }

    const preferredId = requestedEmployerId || session.employerId
    const activePair =
      (preferredId ? companies.find((c) => c.employer.id === preferredId) : null) ??
      (session.companySlug ? companies.find((c) => c.employer.slug === session.companySlug) : null) ??
      companies[0] ??
      null

    const activeMember = activePair
      ? members.find((m) => m.employer_id === activePair.employer.id) ?? null
      : null

    return {
      session,
      activeEmployer: activePair?.employer ?? null,
      activeMember,
      companies,
    }
  } catch {
    return { session, activeEmployer: null, activeMember: null, companies: [] }
  }
}

export function requireEmployerPermission(
  ctx: ResolvedEmployerContext,
  permission: EmployerPermission,
): { ok: true; employer: EmployerRecord; member: EmployerMemberRecord } | { ok: false; status: number; message: string } {
  if (!ctx.activeEmployer || !ctx.activeMember) {
    return { ok: false, status: 403, message: "No tienes una empresa activa asociada en el panel." }
  }
  if (ctx.activeEmployer.status === "suspended") {
    return { ok: false, status: 403, message: "Esta empresa se encuentra suspendida por moderación." }
  }
  if (!canRole(ctx.activeMember.role, permission)) {
    return { ok: false, status: 403, message: "Tu rol en la empresa no tiene permiso para realizar esta acción." }
  }
  return { ok: true, employer: ctx.activeEmployer, member: ctx.activeMember }
}

export async function registerOrClaimEmployer(input: {
  name: string
  rut: string
  website?: string
  email: string
  fullName?: string
  claimSlug?: string
}): Promise<{
  ok: boolean
  employerId?: string
  slug?: string
  status?: "verified" | "pending_review"
  verificationReason?: string
  verificationRule?: string
  verifiedMode?: "auto" | "manual" | null
  verificationToken?: string
  needsManualReview?: boolean
  message: string
}> {
  const db = getSupabaseAdminConfig()
  if (!db) return { ok: false, message: "Base de datos no configurada." }

  const email = input.email.trim().toLowerCase()
  const domain = extractEmailDomain(email)
  if (!domain) {
    return { ok: false, message: "Ingresa un correo electrónico válido." }
  }

  const rutCheck = validateChileanRut(input.rut)
  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  }

  // Verificar si el dominio ya pertenece a otra empresa
  const domRes = await fetch(
    `${db.url}/rest/v1/miapoyo_employer_domains?domain=eq.${encodeURIComponent(domain)}&select=employer_id,status&limit=5`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
  )
  const existingDomains = domRes.ok
    ? ((await domRes.json()) as Array<{ employer_id: string; status: string }>)
    : []

  const slug = slugifyCompany(input.claimSlug || input.name) || `empresa-${Date.now()}`
  const policy = evaluateEmployerAutoVerification({
    rut: input.rut,
    email,
    website: input.website,
    domainAlreadyUsed: existingDomains.length > 0,
  })
  const status = policy.status
  const needsManualReview = status !== "verified"
  const verifiedMode: "auto" | null = status === "verified" ? "auto" : null
  const nowIso = new Date().toISOString()

  const basePayload = {
    name: plainText(input.name).slice(0, 160),
    slug,
    rut: rutCheck.formatted || plainText(input.rut).slice(0, 20),
    rut_valid: rutCheck.valid,
    website: input.website?.trim() || null,
    primary_domain: domain,
    status,
    trust_tier: "new",
    terms_version: EMPLOYER_TERMS_VERSION,
    terms_accepted_at: nowIso,
    ...(input.claimSlug && policy.domainMatchesWebsite && existingDomains.length === 0 ? { claimed_at: nowIso } : {}),
  }

  const extendedPayload = {
    ...basePayload,
    verification_reason: policy.reasonLabel,
    verification_rule: policy.rule,
    verified_mode: verifiedMode,
    verified_at: status === "verified" ? nowIso : null,
  }

  let empRes = await fetch(`${db.url}/rest/v1/miapoyo_employers`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify(extendedPayload),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  })

  if (!empRes.ok && empRes.status === 400) {
    const errText = await empRes.clone().text().catch(() => "")
    if (
      errText.includes("verification_reason") ||
      errText.includes("verification_rule") ||
      errText.includes("verified_mode") ||
      errText.includes("verified_at") ||
      errText.includes("PGRST204") ||
      errText.includes("column")
    ) {
      empRes = await fetch(`${db.url}/rest/v1/miapoyo_employers`, {
        method: "POST",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify(basePayload),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      })
    }
  }

  if (!empRes.ok) {
    const errText = await empRes.text().catch(() => "")
    if (errText.includes("duplicate") || errText.includes("unique")) {
      return {
        ok: false,
        message: "Ya existe una empresa registrada con ese identificador. Si trabajas ahí, solicita una invitación al propietario.",
      }
    }
    return { ok: false, message: "No pudimos registrar la empresa en este momento." }
  }

  const created = (await empRes.json()) as Array<{ id: string; slug: string }>
  const employer = created[0]
  if (!employer) return { ok: false, message: "Error al crear la empresa." }

  await fetch(`${db.url}/rest/v1/miapoyo_employer_domains`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({
      employer_id: employer.id,
      domain,
      status: status === "verified" ? "verified" : "pending_review",
      verified_at: status === "verified" ? nowIso : null,
    }),
    cache: "no-store",
  }).catch(() => undefined)

  await fetch(`${db.url}/rest/v1/miapoyo_employer_members`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({
      employer_id: employer.id,
      email,
      full_name: input.fullName ? plainText(input.fullName).slice(0, 120) : null,
      role: "propietario",
      status: "active",
    }),
    cache: "no-store",
  }).catch(() => undefined)

  // Crear enlace mágico para iniciar sesión tras confirmar correo
  const rawToken = crypto.randomBytes(24).toString("base64url")
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex")
  await fetch(`${db.url}/rest/v1/miapoyo_employer_sessions`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({
      email,
      company_slug: employer.slug,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 24 * 3600_000).toISOString(),
    }),
    cache: "no-store",
  }).catch(() => undefined)

  return {
    ok: true,
    employerId: employer.id,
    slug: employer.slug,
    status,
    verificationReason: policy.reasonLabel,
    verificationRule: policy.rule,
    verifiedMode,
    verificationToken: rawToken,
    needsManualReview,
    message:
      status === "verified"
        ? "Empresa registrada y verificada automáticamente. Enviamos un enlace a tu correo para ingresar al panel."
        : `Registro recibido en revisión manual: ${policy.reasonLabel}`,
  }
}

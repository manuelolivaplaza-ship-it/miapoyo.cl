import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const talentProfileSchema = z.object({
  enabled: z.boolean().default(false),
  consentAccepted: z.boolean().optional().default(false),
  consentText: z.string().trim().max(1000).optional(),
  headline: z.string().trim().max(160).nullable().optional(),
  regionSlug: z.string().trim().max(80).nullable().optional(),
  comuna: z.string().trim().max(85).nullable().optional(),
  modality: z.enum(["presencial", "hibrido", "remoto"]).nullable().optional(),
  yearsExperience: z.number().int().min(0).max(50).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(70)).max(24).default([]),
  availabilityNote: z.string().trim().max(240).nullable().optional(),
})

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function GET(request: Request) {
  const auth = await authenticatedAccount(request)
  if ("error" in auth) return auth.error

  const admin = getAdminClient()
  if (!admin || !UUID_RE.test(auth.user.id)) {
    return privateJson({
      talent: {
        enabled: false,
        headline: null,
        regionSlug: null,
        yearsExperience: null,
        skills: [],
        updatedAt: null,
      },
    })
  }

  const { data, error } = await admin
    .from("miapoyo_talent_profiles")
    .select("enabled, headline, region_slug, comuna, modality, years_experience, skills, consent_granted_at, consent_revoked_at, updated_at")
    .eq("user_id", auth.user.id)
    .maybeSingle()

  if (error) {
    return privateJson({ message: "No pudimos cargar tu perfil anonimo de talento." }, 500)
  }

  return privateJson({
    talent: {
      enabled: Boolean(data?.enabled && !data?.consent_revoked_at),
      headline: data?.headline ?? null,
      regionSlug: data?.region_slug ?? null,
      comuna: data?.comuna ?? null,
      modality: data?.modality ?? null,
      yearsExperience: data?.years_experience ?? null,
      skills: Array.isArray(data?.skills) ? data.skills : [],
      consentAcceptedAt: data?.consent_granted_at ?? null,
      consentRevokedAt: data?.consent_revoked_at ?? null,
      updatedAt: data?.updated_at ?? null,
    },
  })
}

export async function PUT(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }

  const auth = await authenticatedAccount(request)
  if ("error" in auth) return auth.error

  const parsed = talentProfileSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Revisa los datos de tu perfil de talento.", issues: parsed.error.issues }, 400)
  }

  const admin = getAdminClient()
  if (!admin || !UUID_RE.test(auth.user.id)) {
    return privateJson({ message: "El directorio de talento no esta disponible en este entorno." }, 503)
  }

  if (parsed.data.enabled && !parsed.data.consentAccepted) {
    return privateJson(
      { message: "Debes marcar explícitamente el consentimiento informado para activar la búsqueda de talento." },
      400,
    )
  }

  const nowIso = new Date().toISOString()
  const payload = {
    user_id: auth.user.id,
    enabled: parsed.data.enabled,
    headline: parsed.data.headline ? parsed.data.headline : null,
    region_slug: parsed.data.regionSlug ? parsed.data.regionSlug : null,
    comuna: parsed.data.comuna ? parsed.data.comuna : null,
    modality: parsed.data.modality ?? null,
    years_experience: parsed.data.yearsExperience ?? null,
    skills: parsed.data.skills,
    consent_version: "2026-12-v1",
    consent_origin: "app_perfil",
    consent_granted_at: parsed.data.enabled ? nowIso : null,
    consent_revoked_at: parsed.data.enabled ? null : nowIso,
    updated_at: nowIso,
  }

  const { data, error } = await admin
    .from("miapoyo_talent_profiles")
    .upsert(payload, { onConflict: "user_id" })
    .select("enabled, headline, region_slug, comuna, modality, years_experience, skills, updated_at")
    .single()

  if (error || !data) {
    return privateJson({ message: "No pudimos guardar tu preferencia de talento." }, 500)
  }

  await admin.from("miapoyo_talent_consent_log").insert({
    user_id: auth.user.id,
    action: parsed.data.enabled ? "granted" : "revoked",
    consent_version: "2026-12-v1",
    origin: "app_perfil",
  })

  return privateJson({
    ok: true,
    talent: {
      enabled: Boolean(data.enabled),
      headline: data.headline ?? null,
      regionSlug: data.region_slug ?? null,
      comuna: data.comuna ?? null,
      modality: data.modality ?? null,
      yearsExperience: data.years_experience ?? null,
      skills: Array.isArray(data.skills) ? data.skills : [],
      updatedAt: data.updated_at,
    },
  })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }

  const auth = await authenticatedAccount(request)
  if ("error" in auth) return auth.error

  const admin = getAdminClient()
  if (!admin || !UUID_RE.test(auth.user.id)) {
    return privateJson({ message: "Servicio no disponible." }, 503)
  }

  const nowIso = new Date().toISOString()
  await Promise.all([
    admin
      .from("miapoyo_talent_profiles")
      .update({ enabled: false, consent_revoked_at: nowIso, updated_at: nowIso })
      .eq("user_id", auth.user.id),
    admin.from("miapoyo_talent_consent_log").insert({
      user_id: auth.user.id,
      action: "revoked",
      consent_version: "2026-12-v1",
      origin: "app_perfil",
    }),
  ])

  return privateJson({ ok: true, revoked: true })
}

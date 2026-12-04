import { createHash, randomBytes } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { acceptsMutation, authenticatedAccount, privateJson } from "@/lib/account/server"
import { sendAlertConfirmationEmail } from "@/lib/alerts/email"
import { FREQUENCIES } from "@/lib/alerts/types"
import { locationModes, schedules } from "@/lib/jobs/catalog-model"

const MAX_ALERTS_PER_USER = 3
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const createAlertSchema = z.object({
  email: z.email().max(200).optional(),
  channel: z.enum(["correo", "push", "whatsapp"]).default("correo"),
  frequency: z.enum(FREQUENCIES).default("diaria"),
  mode: z.enum(["cv", "skills"]).default("skills"),
  minMatch: z.number().int().min(50).max(95).default(70),
  criteria: z
    .object({
      roles: z.array(z.string().trim().min(1).max(80)).max(5).default([]),
      skills: z.array(z.string().trim().min(1).max(70)).max(24).default([]),
      region: z.string().trim().max(80).default(""),
      comuna: z.string().trim().max(80).default(""),
      locationMode: z.enum(locationModes).default("ambas"),
      schedule: z.enum([...schedules, ""]).default(""),
      minSalary: z.number().int().positive().max(50_000_000).nullable().default(null),
      years: z.number().int().min(0).max(45).nullable().default(null),
    })
    .default({
      roles: [],
      skills: [],
      region: "",
      comuna: "",
      locationMode: "ambas",
      schedule: "",
      minSalary: null,
      years: null,
    }),
})

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function summarizeCriteria(mode: "cv" | "skills", criteria: z.infer<typeof createAlertSchema>["criteria"]): string {
  const parts: string[] = []
  if (mode === "cv") parts.push("Basada en tu CV y perfil")
  if (criteria.roles.length) parts.push(`Cargos: ${criteria.roles.join(", ")}`)
  if (criteria.skills.length) parts.push(`Habilidades: ${criteria.skills.slice(0, 5).join(", ")}`)
  if (criteria.region) parts.push(`Region: ${criteria.region}`)
  if (!parts.length) return "Ofertas compatibles con tu perfil en Chile"
  return parts.join(" · ")
}

export async function GET(request: Request) {
  const auth = await authenticatedAccount(request)
  if ("error" in auth) return auth.error

  const admin = getAdminClient()
  if (!admin) {
    return privateJson({ alerts: [], configured: false })
  }

  const userId = UUID_RE.test(auth.user.id) ? auth.user.id : null
  let query = admin
    .from("miapoyo_email_alerts")
    .select("id, email, channel, frequency, criteria, min_match, use_cv_match, confirmed_at, last_sent_at, created_at")
    .is("unsubscribed_at", null)
    .order("created_at", { ascending: false })
    .limit(10)

  if (userId) {
    query = query.eq("user_id", userId)
  } else if (auth.user.email) {
    query = query.eq("email", auth.user.email.toLowerCase())
  } else {
    return privateJson({ alerts: [] })
  }

  const { data, error } = await query
  if (error) {
    return privateJson({ message: "No pudimos cargar tus alertas." }, 500)
  }

  return privateJson({ alerts: data ?? [], maxAlerts: MAX_ALERTS_PER_USER })
}

export async function POST(request: Request) {
  if (!acceptsMutation(request)) {
    return privateJson({ message: "Origen no permitido." }, 403)
  }

  const parsed = createAlertSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return privateJson({ message: "Revisa los datos de la alerta.", issues: parsed.error.issues }, 400)
  }

  const auth = await authenticatedAccount(request)
  const authenticatedUser = "error" in auth ? null : auth.user
  const email = (parsed.data.email || authenticatedUser?.email || "").trim().toLowerCase()

  if (!email || !z.email().safeParse(email).success) {
    return privateJson({ message: "Ingresa un correo valido para confirmar la alerta." }, 400)
  }

  if (
    parsed.data.mode === "skills" &&
    parsed.data.criteria.roles.length === 0 &&
    parsed.data.criteria.skills.length === 0
  ) {
    return privateJson(
      { message: "Indica al menos un cargo o una habilidad para crear la alerta." },
      400,
    )
  }

  const admin = getAdminClient()
  if (!admin) {
    return privateJson({ message: "El servicio de alertas no esta disponible en este entorno." }, 503)
  }

  const userId = authenticatedUser && UUID_RE.test(authenticatedUser.id) ? authenticatedUser.id : null

  const countQuery = userId
    ? admin
        .from("miapoyo_email_alerts")
        .select("id", { count: "exact", head: true })
        .or(`user_id.eq.${userId},email.eq.${email}`)
        .is("unsubscribed_at", null)
    : admin
        .from("miapoyo_email_alerts")
        .select("id", { count: "exact", head: true })
        .eq("email", email)
        .is("unsubscribed_at", null)

  const countRes = await countQuery
  if (countRes.error) {
    return privateJson({ message: "No pudimos verificar tus alertas actuales." }, 500)
  }
  if ((countRes.count ?? 0) >= MAX_ALERTS_PER_USER) {
    return privateJson(
      { message: `Puedes tener hasta ${MAX_ALERTS_PER_USER} alertas activas a la vez. Da de baja una para crear otra.` },
      409,
    )
  }

  const verifyToken = randomBytes(32).toString("hex")
  const unsubscribeToken = randomBytes(32).toString("hex")

  const { data: inserted, error: insertError } = await admin
    .from("miapoyo_email_alerts")
    .insert({
      user_id: userId,
      email,
      channel: parsed.data.channel,
      frequency: parsed.data.frequency,
      criteria: parsed.data.criteria,
      min_match: parsed.data.minMatch,
      use_cv_match: parsed.data.mode === "cv",
      verify_token_hash: sha256Hex(verifyToken),
      unsubscribe_token_hash: sha256Hex(unsubscribeToken),
      confirmed_at: null,
    })
    .select("id, email, channel, frequency, min_match, use_cv_match, created_at")
    .single()

  if (insertError || !inserted) {
    return privateJson({ message: "No pudimos guardar tu alerta. Intenta de nuevo." }, 500)
  }

  const origin = new URL(request.url).origin
  const confirmUrl = `${origin}/api/alertas/confirmar?token=${encodeURIComponent(verifyToken)}`
  const unsubscribeUrl = `${origin}/api/alertas/baja?token=${encodeURIComponent(unsubscribeToken)}`

  const mailResult = await sendAlertConfirmationEmail({
    email,
    confirmUrl,
    unsubscribeUrl,
    summary: summarizeCriteria(parsed.data.mode, parsed.data.criteria),
  })

  return privateJson(
    {
      ok: true,
      alert: inserted,
      status: "pending_confirmation",
      emailSent: mailResult.sent,
      ...(mailResult.previewUrl ? { previewUrl: mailResult.previewUrl } : {}),
      message: mailResult.sent
        ? "Te enviamos un correo para confirmar tu alerta. Revisa tu bandeja."
        : "Alerta guardada. Confirma tu correo cuando el envio este habilitado.",
    },
    201,
  )
}

import { timingSafeEqual } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { connection } from "next/server"
import { privateJson } from "@/lib/account/server"
import { sendAlertDigestEmail, signAlertUnsubscribe, type AlertDigestOffer } from "@/lib/alerts/email"
import { buildAlertNotification, PUSH_ENABLED } from "@/lib/alerts/push"
import { listSubscriptions, sendPush } from "@/lib/alerts/push-server"
import { sendWhatsAppAlertMessage } from "@/lib/alerts/whatsapp"
import { runEmployerLifecycleJobs } from "@/lib/empresas/expiry-jobs"
import { syncAllActiveEmployerFeeds } from "@/lib/empresas/feed-sync"
import { runWeeklyEmployerDigests } from "@/lib/empresas/weekly-digest"
import { cargos, regionName } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { CatalogOffer } from "@/lib/jobs/catalog-model"
import { toSearchProfile } from "@/lib/jobs/radar"
import { rankJobs } from "@/lib/jobs/search-ranking"
import { radarPreferencesSchema, type RadarPreferences } from "@/lib/platform/types"

const FREQUENCY_MS: Record<string, number> = {
  inmediata: 6 * 60 * 60 * 1000,
  diaria: 24 * 60 * 60 * 1000,
  semanal: 7 * 24 * 60 * 60 * 1000,
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000

const formatClp = (amount: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(amount)

function formatOfferSalaryLabel(offer: CatalogOffer): string | undefined {
  const s = offer.salary
  if (s && s.currency === "CLP" && s.period === "mes") {
    const basis = s.basis === "bruto" ? "bruto" : "liquido"
    if (s.min && s.max && s.min !== s.max) {
      return `Sueldo publicado (${basis}): ${formatClp(s.min)} a ${formatClp(s.max)}`
    }
    const single = s.min ?? s.max
    if (single) return `Sueldo publicado (${basis}): ${formatClp(single)}`
  }
  if (offer.ciuoCode) {
    const cell =
      salaryCells(offer.ciuoCode, offer.regionSlug || "nacional") ??
      salaryCells(offer.ciuoCode, "nacional")
    if (cell?.p25 && cell?.p75) {
      return `Referencia oficial del grupo (INE): ${formatClp(cell.p25)} a ${formatClp(cell.p75)} (mediana ${formatClp(cell.p50 ?? cell.p25)})`
    }
  }
  return undefined
}

function isAuthorizedCron(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  const header = request.headers.get("authorization")?.trim()
  if (!secret || !header) return false
  const expected = `Bearer ${secret}`
  const a = Buffer.from(header)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

function isDueForSend(frequency: string, channel: string, lastSentAt: string | null, nowMs: number): boolean {
  if (!lastSentAt) return true
  const lastMs = Date.parse(lastSentAt)
  if (!Number.isFinite(lastMs)) return true
  const freqWindow = FREQUENCY_MS[frequency] ?? FREQUENCY_MS.diaria
  const minWindow = channel === "correo" ? Math.max(freqWindow, ONE_DAY_MS) : freqWindow
  return nowMs - lastMs >= minWindow
}

async function runAlertEvaluation(request: Request) {
  await connection()
  if (!isAuthorizedCron(request)) {
    return privateJson({ message: "No autorizado." }, 401)
  }

  const catalog = await getSearchCatalog()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  if (!supabaseUrl || !serviceRoleKey) {
    return privateJson({
      ok: true,
      offersChecked: catalog.offers.length,
    })
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const cargoOptions = cargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    synonyms: c.synonyms,
    ciuoCode: c.ciuo.code,
    groupCode: c.dataGroup.code,
    groupName: c.dataGroup.name,
    nationalP25: null,
    nationalP50: null,
    byRegion: {},
  }))

  const profilesRes = await admin
    .from("miapoyo_profiles")
    .select("user_id, details")
    .limit(500)

  const profileRadarByUser = new Map<string, RadarPreferences>()
  let profilesChecked = 0
  let notificationsCreated = 0

  if (!profilesRes.error && profilesRes.data) {
    for (const row of profilesRes.data) {
      const details = row.details as Record<string, unknown> | null
      const radar = radarPreferencesSchema.safeParse(details?.radar)
      if (!radar.success) continue
      profileRadarByUser.set(String(row.user_id), radar.data)

      if (!radar.data.alerts || radar.data.roles.length === 0) continue

      profilesChecked += 1
      const searchProfile = toSearchProfile(radar.data, cargoOptions)
      const matches = rankJobs(searchProfile, catalog.offers)
        .filter((job) => job.high)
        .slice(0, 20)
      if (!matches.length) continue

      const appsRes = await admin
        .from("miapoyo_applications")
        .select("offer_id")
        .eq("user_id", row.user_id)
        .limit(400)
      const appliedIds = new Set((appsRes.data ?? []).map((item) => String(item.offer_id)))

      const pending = matches
        .filter(({ offer }) => !appliedIds.has(offer.id))
        .map(({ offer, score }) => ({
          user_id: row.user_id,
          offer_id: offer.id,
          title: offer.title,
          company: offer.company,
          score,
          url: offer.url,
          read: false,
        }))

      if (!pending.length) continue

      const insertRes = await admin
        .from("miapoyo_notifications")
        .upsert(pending, { onConflict: "user_id,offer_id", ignoreDuplicates: true })
        .select("id")

      if (!insertRes.error && insertRes.data) {
        notificationsCreated += insertRes.data.length
      }
    }
  }

  let alertsChecked = 0
  let emailsSent = 0
  let pushSent = 0
  let whatsappSent = 0

  const origin = new URL(request.url).origin
  const nowMs = Date.now()
  const alertsRes = await admin
    .from("miapoyo_email_alerts")
    .select("id, user_id, email, channel, frequency, criteria, min_match, use_cv_match, last_sent_at")
    .not("confirmed_at", "is", null)
    .is("unsubscribed_at", null)
    .limit(500)

  if (!alertsRes.error && alertsRes.data) {
    for (const alert of alertsRes.data) {
      alertsChecked += 1
      if (!isDueForSend(String(alert.frequency), String(alert.channel), alert.last_sent_at ? String(alert.last_sent_at) : null, nowMs)) {
        continue
      }

      const rawCriteria = (alert.criteria ?? {}) as Record<string, unknown>
      const userRadar = alert.use_cv_match && alert.user_id ? profileRadarByUser.get(String(alert.user_id)) : undefined
      const parsedCriteria = radarPreferencesSchema.safeParse({
        roles: Array.isArray(rawCriteria.roles) ? rawCriteria.roles : userRadar?.roles ?? [],
        skills: Array.isArray(rawCriteria.skills) ? rawCriteria.skills : userRadar?.skills ?? [],
        region: typeof rawCriteria.region === "string" ? rawCriteria.region : userRadar?.region ?? "",
        comuna: typeof rawCriteria.comuna === "string" ? rawCriteria.comuna : userRadar?.comuna ?? "",
        locationMode: rawCriteria.locationMode ?? userRadar?.locationMode ?? "ambas",
        schedule: rawCriteria.schedule ?? userRadar?.schedule ?? "",
        minSalary: rawCriteria.minSalary ?? userRadar?.minSalary ?? null,
        years: rawCriteria.years ?? userRadar?.years ?? null,
        alerts: true,
      })

      if (!parsedCriteria.success) continue
      const radar = parsedCriteria.data
      if (radar.roles.length === 0 && radar.skills.length === 0) continue

      const searchProfile = toSearchProfile(radar, cargoOptions)
      const minScore = Math.max(70, Number(alert.min_match ?? 70))
      const topMatches = rankJobs(searchProfile, catalog.offers)
        .filter((job) => job.score >= minScore && (job.high || job.fitsRole))
        .slice(0, 5)

      if (!topMatches.length) continue

      let delivered = false

      if (alert.channel === "correo") {
        const digestOffers: AlertDigestOffer[] = topMatches.map(({ offer, score, reasons }) => ({
          id: offer.id,
          title: offer.title,
          company: offer.company || "Empresa publicada",
          locationLabel:
            offer.modality === "remoto"
              ? "Remoto"
              : offer.regionSlug
                ? regionName(offer.regionSlug)
                : "Chile",
          score,
          reasons,
          salaryLabel: formatOfferSalaryLabel(offer),
          url: offer.url,
        }))

        const sig = signAlertUnsubscribe(String(alert.id))
        const unsubscribeUrl = `${origin}/api/alertas/baja?id=${encodeURIComponent(String(alert.id))}&sig=${encodeURIComponent(sig)}`

        const mailRes = await sendAlertDigestEmail({
          email: String(alert.email),
          offers: digestOffers,
          unsubscribeUrl,
          manageUrl: `${origin}/alertas`,
        })
        if (mailRes.sent) {
          emailsSent += 1
          delivered = true
        }
      } else if (alert.channel === "push" && PUSH_ENABLED && alert.user_id) {
        const subs = await listSubscriptions(String(alert.user_id))
        const payload = buildAlertNotification({
          alertName: radar.roles[0] || "Tu alerta en MiApoyo",
          count: topMatches.length,
        })
        for (const sub of subs) {
          if (await sendPush(sub, payload)) {
            pushSent += 1
            delivered = true
          }
        }
      } else if (alert.channel === "whatsapp" && alert.email) {
        const top = topMatches[0]
        const waRes = await sendWhatsAppAlertMessage({
          to: String(alert.email),
          body: `MiApoyo: ${topMatches.length} ofertas nuevas (${top.offer.title}, calce ${top.score}%). Revisa en ${origin}/empleos`,
        })
        if (waRes.sent) {
          whatsappSent += 1
          delivered = true
        }
      }

      if (delivered) {
        await admin
          .from("miapoyo_email_alerts")
          .update({ last_sent_at: new Date(nowMs).toISOString() })
          .eq("id", alert.id)
      }
    }
  }

  const [employerDigest, employerLifecycle, employerFeeds] = await Promise.all([
    runWeeklyEmployerDigests(new Date(nowMs)).catch(() => ({ sent: 0, checked: 0 })),
    runEmployerLifecycleJobs(new Date(nowMs)).catch(() => ({
      expiredClosed: 0,
      reminders7d: 0,
      reminders2d: 0,
      dailyAppDigests: 0,
    })),
    syncAllActiveEmployerFeeds().catch(() => ({ feeds: 0, synced: 0 })),
  ])

  return privateJson({
    ok: true,
    offersChecked: catalog.offers.length,
    profilesChecked,
    notificationsCreated,
    alertsChecked,
    emailsSent,
    pushSent,
    whatsappSent,
    employerDigest,
    employerLifecycle,
    employerFeeds,
  })
}

export async function GET(request: Request) {
  return runAlertEvaluation(request)
}

export async function POST(request: Request) {
  return runAlertEvaluation(request)
}

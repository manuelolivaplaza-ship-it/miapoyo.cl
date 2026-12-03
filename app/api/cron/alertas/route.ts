import { timingSafeEqual } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { connection } from "next/server"
import { privateJson } from "@/lib/account/server"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import type { SearchProfile } from "@/lib/jobs/catalog-model"
import { rankJobs } from "@/lib/jobs/search-ranking"
import { radarPreferencesSchema } from "@/lib/platform/types"

function isAuthorizedCron(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  const header = request.headers.get("authorization")?.trim()
  if (!secret || !header) return false
  const expected = `Bearer ${secret}`
  const a = Buffer.from(header)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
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

  const profilesRes = await admin
    .from("miapoyo_profiles")
    .select("user_id, details")
    .limit(500)

  if (profilesRes.error || !profilesRes.data) {
    return privateJson({
      ok: true,
      offersChecked: catalog.offers.length,
      profilesChecked: 0,
      notificationsCreated: 0,
    })
  }

  let profilesChecked = 0
  let notificationsCreated = 0

  for (const row of profilesRes.data) {
    const details = row.details as Record<string, unknown> | null
    const radar = radarPreferencesSchema.safeParse(details?.radar)
    if (!radar.success || !radar.data.alerts || radar.data.roles.length === 0) continue

    profilesChecked += 1
    const searchProfile: SearchProfile = {
      roles: radar.data.roles,
      region: radar.data.region,
      comuna: radar.data.comuna,
      locationMode: radar.data.locationMode,
      schedule: radar.data.schedule,
      minSalary: radar.data.minSalary,
      years: radar.data.years,
      skills: radar.data.skills,
      alerts: radar.data.alerts,
    }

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

  return privateJson({
    ok: true,
    offersChecked: catalog.offers.length,
    profilesChecked,
    notificationsCreated,
  })
}

export async function GET(request: Request) {
  return runAlertEvaluation(request)
}

export async function POST(request: Request) {
  return runAlertEvaluation(request)
}

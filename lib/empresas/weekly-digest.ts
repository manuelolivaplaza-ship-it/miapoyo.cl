import "server-only"

import crypto from "node:crypto"
import { sendTransactionalEmail } from "@/lib/email/resend"
import { extractOfferFeatures } from "@/lib/encaje/extract"
import { encajeProfileInputSchema, toProfileFeatures } from "@/lib/encaje/profile"
import { buildRarity } from "@/lib/encaje/rank-core"
import { scoreFit } from "@/lib/encaje/score"
import { siteConfig } from "@/lib/site"

function unsubSecret(): string {
  return (
    process.env.EMPLOYER_SESSION_SECRET?.trim() ||
    process.env.GUEST_IDENTITY_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "miapoyo-dev-employer-unsub"
  )
}

export function signEmployerDigestUnsubscribe(memberId: string): string {
  const sig = crypto.createHmac("sha256", unsubSecret()).update(memberId).digest("base64url")
  return `${memberId}.${sig}`
}

export function verifyEmployerDigestUnsubscribe(token: string): string | null {
  if (!token || !token.includes(".")) return null
  const [memberId, sig] = token.split(".")
  if (!memberId || !sig) return null
  const expected = crypto.createHmac("sha256", unsubSecret()).update(memberId).digest("base64url")
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  return memberId
}

export async function runWeeklyEmployerDigests(now: Date = new Date()): Promise<{ sent: number; checked: number }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return { sent: 0, checked: 0 }

  const base = url.replace(/\/+$/, "")
  const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" }
  const sevenDaysAgoIso = new Date(now.getTime() - 7 * 86_400_000).toISOString()
  const todayIso = now.toISOString().slice(0, 10)
  const in7DaysIso = new Date(now.getTime() + 7 * 86_400_000).toISOString().slice(0, 10)

  try {
    const membersRes = await fetch(
      `${base}/rest/v1/miapoyo_employer_members?status=eq.active&weekly_digest_enabled=eq.true&select=id,email,employer_id,last_weekly_digest_at&limit=200`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
    )
    if (!membersRes.ok) return { sent: 0, checked: 0 }
    const members = (await membersRes.json()) as Array<{
      id: string
      email: string
      employer_id: string
      last_weekly_digest_at: string | null
    }>

    // Perfiles de talento con consentimiento vigente (solo conteo de calce >= 70 %, cero PII)
    const talentRes = await fetch(
      `${base}/rest/v1/miapoyo_talent_profiles?enabled=eq.true&consent_revoked_at=is.null&select=headline,region_slug,years_experience,skills&limit=500`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
    )
    const talentRows = talentRes.ok
      ? ((await talentRes.json()) as Array<{
          headline: string | null
          region_slug: string | null
          years_experience: number | null
          skills: string[]
        }>)
      : []

    let sent = 0
    let checked = 0

    for (const member of members) {
      if (member.last_weekly_digest_at && member.last_weekly_digest_at > sevenDaysAgoIso) continue
      checked++

      const offersRes = await fetch(
        `${base}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(member.employer_id)}&availability=eq.active&select=id,title,description,region_slug,comuna,modality,min_years,skills,valid_through&limit=50`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      )
      if (!offersRes.ok) continue
      const offers = (await offersRes.json()) as Array<{
        id: string
        title: string
        description: string
        region_slug: string | null
        comuna: string | null
        modality: string | null
        min_years: number | null
        skills: string[]
        valid_through: string | null
      }>
      if (offers.length === 0) continue

      const idsParam = offers.map((o) => `"${o.id}"`).join(",")
      const metricsRes = await fetch(
        `${base}/rest/v1/miapoyo_offer_metrics?offer_id=in.(${idsParam})&select=offer_id,views,apply_clicks`,
        { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
      )
      const metrics = metricsRes.ok
        ? ((await metricsRes.json()) as Array<{ offer_id: string; views: number; apply_clicks: number }>)
        : []
      const totalViews = metrics.reduce((s, m) => s + (m.views || 0), 0)
      const totalClicks = metrics.reduce((s, m) => s + (m.apply_clicks || 0), 0)
      const expiringSoon = offers.filter((o) => o.valid_through && o.valid_through >= todayIso && o.valid_through <= in7DaysIso)

      // Conteo anónimo de perfiles con calce >= 70 % (sin datos personales)
      let highFitTalentCount = 0
      if (talentRows.length > 0 && offers[0]) {
        const sampleOffer = offers[0]
        const offerFeat = extractOfferFeatures({
          id: sampleOffer.id,
          title: sampleOffer.title,
          text: sampleOffer.description,
          regionSlug: sampleOffer.region_slug ?? undefined,
          comuna: sampleOffer.comuna ?? undefined,
          modality: (sampleOffer.modality as "presencial" | "hibrido" | "remoto") ?? "presencial",
          minYears: sampleOffer.min_years ?? undefined,
          skills: sampleOffer.skills ?? [],
        })
        const rarity = buildRarity([offerFeat])
        for (const t of talentRows) {
          const prof = toProfileFeatures(
            encajeProfileInputSchema.parse({
              roles: t.headline ? [t.headline] : [],
              region: t.region_slug ?? "",
              years: t.years_experience ?? null,
              skills: Array.isArray(t.skills) ? t.skills : [],
            }),
          )
          const fit = scoreFit(prof, offerFeat, { rarity, offerTitle: sampleOffer.title })
          if (fit.score >= 70) highFitTalentCount++
        }
      }

      const unsubToken = signEmployerDigestUnsubscribe(member.id)
      const unsubUrl = `${siteConfig.url}/api/empresas/alertas/baja?token=${encodeURIComponent(unsubToken)}`

      const mail = await sendTransactionalEmail({
        to: member.email,
        subject: `Resumen semanal de tus avisos en MiApoyo.cl`,
        text: [
          `Resumen semanal de tu empresa en MiApoyo.cl:`,
          `- Avisos activos: ${offers.length}`,
          `- Vistas acumuladas: ${totalViews}`,
          `- Clics en postular: ${totalClicks}`,
          `- Avisos por vencer (<= 7 días): ${expiringSoon.length}`,
          `- Perfiles de talento con calce >= 70 % disponibles: ${highFitTalentCount} (sin datos personales)`,
          ``,
          `Gestiona tus avisos en ${siteConfig.url}/empresas/panel`,
          `Desactivar este resumen en un clic: ${unsubUrl}`,
        ].join("\n"),
        html: `
          <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#121210;">
            <h1 style="font-size:18px;margin:0 0 12px;">Resumen semanal · Panel de empresas</h1>
            <ul style="font-size:14px;line-height:1.7;padding-left:18px;">
              <li>Avisos activos: <strong>${offers.length}</strong></li>
              <li>Vistas acumuladas: <strong>${totalViews}</strong></li>
              <li>Clics en postular: <strong>${totalClicks}</strong></li>
              <li>Avisos por vencer en 7 días: <strong>${expiringSoon.length}</strong></li>
              <li>Perfiles con calce ≥ 70 %: <strong>${highFitTalentCount}</strong> (sin datos personales)</li>
            </ul>
            <p style="margin-top:20px;"><a href="${siteConfig.url}/empresas/panel" style="display:inline-block;background:#121210;color:#fff;padding:10px 18px;border-radius:9999px;text-decoration:none;font-size:13px;">Abrir panel de empresas</a></p>
            <p style="font-size:12px;color:#71717a;margin-top:20px;"><a href="${unsubUrl}">Desactivar resumen semanal en un clic</a></p>
          </div>
        `.trim(),
      })

      if (mail.sent) {
        sent++
        await fetch(`${base}/rest/v1/miapoyo_employer_members?id=eq.${encodeURIComponent(member.id)}`, {
          method: "PATCH",
          headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ last_weekly_digest_at: now.toISOString() }),
          cache: "no-store",
        }).catch(() => undefined)
      }
    }

    return { sent, checked }
  } catch {
    return { sent: 0, checked: 0 }
  }
}

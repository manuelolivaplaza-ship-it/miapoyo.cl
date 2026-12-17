import "server-only"

import { sendTransactionalEmail } from "@/lib/email/resend"
import { canonicalOfferUrl } from "@/lib/jobs/catalog-normalize"
import { notifyGoogleIndexing } from "@/lib/seo/google-indexing"
import { siteConfig } from "@/lib/site"
import { getSupabaseAdminConfig } from "./store"

export async function runEmployerLifecycleJobs(now: Date = new Date()): Promise<{
  expiredClosed: number
  reminders7d: number
  reminders2d: number
  dailyAppDigests: number
}> {
  const db = getSupabaseAdminConfig()
  if (!db) return { expiredClosed: 0, reminders7d: 0, reminders2d: 0, dailyAppDigests: 0 }

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  }

  const todayIso = now.toISOString().slice(0, 10)
  const in2DaysIso = new Date(now.getTime() + 2 * 86_400_000).toISOString().slice(0, 10)
  const in7DaysIso = new Date(now.getTime() + 7 * 86_400_000).toISOString().slice(0, 10)
  const yesterdayIso = new Date(now.getTime() - 86_400_000).toISOString()

  let expiredClosed = 0
  let reminders7d = 0
  let reminders2d = 0
  let dailyAppDigests = 0

  try {
    // 1) Cerrar avisos vencidos (valid_through < today)
    const expRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?availability=eq.active&valid_through=lt.${todayIso}&select=id,source_id,verified_employer`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
    )
    if (expRes.ok) {
      const rows = (await expRes.json()) as Array<{
        id: string
        source_id?: string | null
        verified_employer?: boolean | null
      }>
      if (Array.isArray(rows) && rows.length > 0) {
        expiredClosed = rows.length
        await fetch(
          `${db.url}/rest/v1/miapoyo_curated_offers?availability=eq.active&valid_through=lt.${todayIso}`,
          {
            method: "PATCH",
            headers: { ...headers, Prefer: "return=minimal" },
            body: JSON.stringify({
              availability: "closed",
              workflow_status: "expired",
              closed_reason: "vencimiento_automatico",
            }),
            cache: "no-store",
          },
        ).catch(() => undefined)

        for (const row of rows) {
          const isDirectVerified =
            row.verified_employer === true &&
            (row.source_id === "publicacion-directa" || row.source_id === "miapoyo")
          if (isDirectVerified) {
            await notifyGoogleIndexing(canonicalOfferUrl(row.id, siteConfig.url), "URL_DELETED").catch(() => undefined)
          }
        }
      }
    }

    // 2) Recordatorios a 7 y 2 días del vencimiento
    const soonRes = await fetch(
      `${db.url}/rest/v1/miapoyo_curated_offers?availability=eq.active&employer_id=not.is.null&valid_through=gte.${todayIso}&valid_through=lte.${in7DaysIso}&select=id,title,employer_id,valid_through,reminder_7d_sent_at,reminder_2d_sent_at&limit=200`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
    )
    if (soonRes.ok) {
      const soonOffers = (await soonRes.json()) as Array<{
        id: string
        title: string
        employer_id: string
        valid_through: string
        reminder_7d_sent_at: string | null
        reminder_2d_sent_at: string | null
      }>

      for (const offer of soonOffers) {
        const needs2d = offer.valid_through <= in2DaysIso && !offer.reminder_2d_sent_at
        const needs7d = !needs2d && !offer.reminder_7d_sent_at
        if (!needs2d && !needs7d) continue

        const membersRes = await fetch(
          `${db.url}/rest/v1/miapoyo_employer_members?employer_id=eq.${encodeURIComponent(offer.employer_id)}&status=eq.active&role=in.(propietario,administrador,reclutador)&select=email&limit=10`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
        )
        const members = membersRes.ok ? ((await membersRes.json()) as Array<{ email: string }>) : []
        const recipients = members.map((m) => m.email).filter(Boolean)
        if (recipients.length === 0) continue

        const daysLabel = needs2d ? "2 días" : "7 días"
        const mail = await sendTransactionalEmail({
          to: recipients,
          subject: `Tu aviso "${offer.title}" vence en ${daysLabel} · MiApoyo.cl`,
          text: `El aviso "${offer.title}" vence el ${offer.valid_through}. Puedes renovarlo en un clic desde ${siteConfig.url}/empresas/panel.`,
          html: `<p>Tu aviso <strong>${offer.title}</strong> vence el <strong>${offer.valid_through}</strong> (en menos de ${daysLabel}).</p><p><a href="${siteConfig.url}/empresas/panel">Renovar en un clic en el panel de empresas</a></p>`,
        })

        if (mail.sent) {
          if (needs2d) reminders2d++
          else reminders7d++
          await fetch(`${db.url}/rest/v1/miapoyo_curated_offers?id=eq.${encodeURIComponent(offer.id)}`, {
            method: "PATCH",
            headers: { ...headers, Prefer: "return=minimal" },
            body: JSON.stringify(
              needs2d ? { reminder_2d_sent_at: now.toISOString() } : { reminder_7d_sent_at: now.toISOString() },
            ),
            cache: "no-store",
          }).catch(() => undefined)
        }
      }
    }

    // 3) Resumen diario de nuevas postulaciones internas por empresa
    const appsRes = await fetch(
      `${db.url}/rest/v1/miapoyo_direct_applications?created_at=gte.${encodeURIComponent(yesterdayIso)}&select=company_slug,company_name,offer_id&limit=500`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    )
    if (appsRes.ok) {
      const recentApps = (await appsRes.json()) as Array<{ company_slug: string; company_name: string; offer_id: string }>
      const countBySlug = new Map<string, { name: string; count: number }>()
      for (const a of recentApps) {
        const prev = countBySlug.get(a.company_slug)
        countBySlug.set(a.company_slug, { name: prev?.name ?? a.company_name, count: (prev?.count ?? 0) + 1 })
      }
      for (const [slug, info] of countBySlug) {
        const empRes = await fetch(
          `${db.url}/rest/v1/miapoyo_employers?slug=eq.${encodeURIComponent(slug)}&select=id&limit=1`,
          { headers, cache: "no-store" },
        )
        const emps = empRes.ok ? ((await empRes.json()) as Array<{ id: string }>) : []
        const empId = emps[0]?.id
        if (!empId) continue
        const recRes = await fetch(
          `${db.url}/rest/v1/miapoyo_employer_members?employer_id=eq.${encodeURIComponent(empId)}&status=eq.active&daily_applications_digest=eq.true&role=in.(propietario,administrador,reclutador)&select=email&limit=15`,
          { headers, cache: "no-store" },
        )
        const recs = recRes.ok ? ((await recRes.json()) as Array<{ email: string }>) : []
        const to = recs.map((r) => r.email).filter(Boolean)
        if (to.length === 0) continue

        const sent = await sendTransactionalEmail({
          to,
          subject: `Resumen diario: ${info.count} nueva(s) postulación(es) en ${info.name}`,
          text: `Recibiste ${info.count} postulación(es) en las últimas 24 horas para ${info.name}. Revísalas en ${siteConfig.url}/empresas/panel.`,
          html: `<p>Recibiste <strong>${info.count}</strong> postulación(es) en las últimas 24 horas para <strong>${info.name}</strong>.</p><p><a href="${siteConfig.url}/empresas/panel">Ver postulaciones en el panel</a></p>`,
        })
        if (sent.sent) dailyAppDigests++
      }
    }
  } catch {
    // No abortar cron principal
  }

  return { expiredClosed, reminders7d, reminders2d, dailyAppDigests }
}

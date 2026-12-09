import { privateJson } from "@/lib/account/server"
import { toSafeCsv } from "@/lib/empresas/formula-safe"
import {
  getEmployerSession,
  getSupabaseAdminConfig,
  requireEmployerPermission,
  resolveEmployerContext,
} from "@/lib/empresas/store"

export async function GET(request: Request) {
  const session = await getEmployerSession()
  if (!session) {
    return privateJson({ message: "Inicia sesión para consultar estadísticas." }, 401)
  }

  const db = getSupabaseAdminConfig()
  if (!db) {
    return privateJson({ message: "Base de datos no configurada." }, 503)
  }

  const ctx = await resolveEmployerContext(session)
  const check = requireEmployerPermission(ctx, "view_stats")
  if (!check.ok) {
    return privateJson({ message: check.message }, check.status)
  }

  const url = new URL(request.url)
  const formato = url.searchParams.get("formato")
  const tipo = url.searchParams.get("tipo")

  const headers = {
    apikey: db.key,
    Authorization: `Bearer ${db.key}`,
    Accept: "application/json",
  }

  if (tipo === "postulaciones") {
    const appCheck = requireEmployerPermission(ctx, "view_applications")
    if (!appCheck.ok) {
      return privateJson({ message: appCheck.message }, appCheck.status)
    }

    const appsRes = await fetch(
      `${db.url}/rest/v1/miapoyo_direct_applications?company_slug=eq.${encodeURIComponent(check.employer.slug)}&select=id,offer_id,applicant_name,applicant_email,applicant_phone,status,match_score,created_at&order=created_at.desc&limit=500`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
    )
    const apps = appsRes.ok ? ((await appsRes.json()) as Array<Record<string, unknown>>) : []

    if (formato === "csv") {
      const csv = toSafeCsv(
        ["ID", "Oferta", "Postulante", "Correo", "Teléfono", "Estado", "Encaje (%)", "Fecha"],
        apps.map((a) => [
          a.id,
          a.offer_id,
          a.applicant_name,
          a.applicant_email,
          a.applicant_phone,
          a.status,
          a.match_score,
          a.created_at,
        ]),
      )
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="postulaciones-${check.employer.slug}.csv"`,
          "Cache-Control": "no-store",
        },
      })
    }

    return privateJson({ ok: true, applications: apps })
  }

  const offersRes = await fetch(
    `${db.url}/rest/v1/miapoyo_curated_offers?employer_id=eq.${encodeURIComponent(check.employer.id)}&select=id,title,comuna,modality,availability,workflow_status,date_posted,valid_through&order=date_posted.desc&limit=200`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
  )
  const offers = offersRes.ok ? ((await offersRes.json()) as Array<Record<string, unknown>>) : []
  const offerIds = offers.map((o) => String(o.id ?? "")).filter(Boolean)

  const metricsByOffer = new Map<
    string,
    { views: number; apply_clicks: number; impressions: number; saves: number }
  >()
  if (offerIds.length > 0) {
    const mRes = await fetch(
      `${db.url}/rest/v1/miapoyo_offer_metrics?offer_id=in.(${offerIds.map((id) => `"${id}"`).join(",")})&select=offer_id,views,apply_clicks,impressions,saves`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
    ).catch(() => null)
    if (mRes && mRes.ok) {
      const mRows = (await mRes.json()) as Array<{
        offer_id: string
        views: number
        apply_clicks: number
        impressions?: number
        saves?: number
      }>
      for (const m of mRows) {
        metricsByOffer.set(m.offer_id, {
          views: m.views ?? 0,
          apply_clicks: m.apply_clicks ?? 0,
          impressions: m.impressions ?? 0,
          saves: m.saves ?? 0,
        })
      }
    }
  }

  const appsCountRes = await fetch(
    `${db.url}/rest/v1/miapoyo_direct_applications?company_slug=eq.${encodeURIComponent(check.employer.slug)}&select=offer_id,status`,
    { headers, cache: "no-store", signal: AbortSignal.timeout(4000) },
  ).catch(() => null)
  const appRows = appsCountRes && appsCountRes.ok ? ((await appsCountRes.json()) as Array<{ offer_id: string; status: string }>) : []
  const appCountByOffer = new Map<string, number>()
  for (const a of appRows) {
    appCountByOffer.set(a.offer_id, (appCountByOffer.get(a.offer_id) ?? 0) + 1)
  }

  const perOffer = offers.map((o) => {
    const id = String(o.id ?? "")
    const m = metricsByOffer.get(id) ?? { views: 0, apply_clicks: 0, impressions: 0, saves: 0 }
    return {
      id,
      title: String(o.title ?? ""),
      comuna: o.comuna ? String(o.comuna) : null,
      modality: o.modality ? String(o.modality) : null,
      status: String(o.workflow_status ?? o.availability ?? ""),
      datePosted: String(o.date_posted ?? ""),
      validThrough: o.valid_through ? String(o.valid_through) : null,
      impressions: m.impressions,
      views: m.views,
      saves: m.saves,
      applyClicks: m.apply_clicks,
      applications: appCountByOffer.get(id) ?? 0,
    }
  })

  if (formato === "csv") {
    const csv = toSafeCsv(
      ["ID", "Cargo", "Comuna", "Modalidad", "Estado", "Publicada", "Vence", "Impresiones", "Vistas", "Guardados", "Clics postular", "Postulaciones"],
      perOffer.map((r) => [
        r.id,
        r.title,
        r.comuna ?? "",
        r.modality ?? "",
        r.status,
        r.datePosted,
        r.validThrough ?? "",
        r.impressions,
        r.views,
        r.saves,
        r.applyClicks,
        r.applications,
      ]),
    )
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="estadisticas-${check.employer.slug}.csv"`,
        "Cache-Control": "no-store",
      },
    })
  }

  const totals = perOffer.reduce(
    (acc, r) => ({
      impressions: acc.impressions + r.impressions,
      views: acc.views + r.views,
      saves: acc.saves + r.saves,
      applyClicks: acc.applyClicks + r.applyClicks,
      applications: acc.applications + r.applications,
    }),
    { impressions: 0, views: 0, saves: 0, applyClicks: 0, applications: 0 },
  )

  return privateJson({
    ok: true,
    employer: { id: check.employer.id, name: check.employer.name, slug: check.employer.slug },
    totals,
    offers: perOffer,
  })
}

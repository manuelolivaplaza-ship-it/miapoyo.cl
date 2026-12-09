import fs from "node:fs/promises"
import path from "node:path"
import type { Metadata } from "next"
import Link from "next/link"
import { ShieldAlertIcon } from "lucide-react"
import { Suspense } from "react"
import { PermissionDateInput, SourceReviewActions } from "@/components/jobs/panel-fuentes-actions"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/site/page-header"
import { getDefaultSeedSources, SEED_VERIFIED_AT } from "@/lib/jobs/seed-sources"
import { requireAdmin } from "@/lib/account/admin"
import { buildMetadata } from "@/lib/seo"
import type { IngestionRunResult, SourceRunSummary } from "../../../workers/ingesta/types"
import type { DiscoveryProposal } from "../../../workers/ingesta/discover"

export const metadata: Metadata = {
  ...buildMetadata({
    title: "Panel de fuentes de empleo",
    description: "Estado operativo de fuentes de vacantes, corridas de ingesta, robots.txt y términos en MiApoyo.cl.",
    path: "/panel/fuentes",
  }),
  robots: { index: false, follow: false },
}

interface JobSourceRow {
  id: string
  nombre: string
  tipo: string
  ats: string | null
  dominio_empresa: string | null
  robots_permite: boolean
  terminos_url: string | null
  estado: string
  motivo_estado: string | null
  full_description_allowed: boolean
  frecuencia_maxima: string
  ultima_corrida: string | null
  ultimo_resultado: string | null
  avisos_vigentes_chile: number
  consecutive_failures: number
}

interface JobRunRow {
  id: string
  source_id: string
  started_at: string
  finished_at: string | null
  duration_ms: number
  offers_new: number
  offers_updated: number
  offers_closed: number
  chile_active_count: number
  status: string
  error_message: string | null
}

function supabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

async function readJsonSafe<T>(fileName: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(path.join(process.cwd(), "data", "generated", fileName), "utf8")
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

async function fetchSourcesAndRuns(): Promise<{
  sources: JobSourceRow[]
  runs: JobRunRow[]
  fromDatabase: boolean
  metricsBySource: Map<string, SourceRunSummary>
  discoveryProposals: DiscoveryProposal[]
  discoveryDate: string | null
  hiddenByAgeTotal: number
  totalDropAlert: boolean
  totalDropPct: number
  porSemilla: Record<string, { propuestas: number; avisosChile: number; avisosRemoto: number }>
  v8cMetrics: {
    portalClicksMonth: Array<{ portal: string; clicks: number }>
    drafts: { draft: number; confirmed: number; rejected: number }
    claimedProfiles: number
  }
}> {
  const [latestReport, latestDiscovery] = await Promise.all([
    readJsonSafe<IngestionRunResult>("ingesta-report-latest.json"),
    readJsonSafe<{
      fecha?: string
      propuestas?: DiscoveryProposal[]
      porSemilla?: Record<string, { propuestas: number; avisosChile: number; avisosRemoto: number }>
    }>("descubrimiento-latest.json"),
  ])
  const metricsBySource = new Map<string, SourceRunSummary>(
    (latestReport?.sourceResults ?? []).map((r) => [r.sourceId, r]),
  )
  const discoveryProposals = (latestDiscovery?.propuestas ?? []).filter((p) => p.estado === "propuesta")
  const discoveryDate = latestDiscovery?.fecha ?? null
  const hiddenByAgeTotal = latestReport?.hiddenByAgeTotal ?? 0
  const totalDropAlert = Boolean(latestReport?.totalDropAlert)
  const totalDropPct = latestReport?.totalDropPct ?? 0
  const porSemilla = latestDiscovery?.porSemilla ?? {}
  const v8cMetrics = {
    portalClicksMonth: [] as Array<{ portal: string; clicks: number }>,
    drafts: { draft: 0, confirmed: 0, rejected: 0 },
    claimedProfiles: 0,
  }

  const config = supabaseAdminConfig()
  if (config) {
    try {
      const headers = {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      }
      const monthKey = new Date().toISOString().slice(0, 7)
      const [clicksRes, draftsRes, claimedRes, sourcesRes, runsRes] = await Promise.all([
        fetch(
          `${config.url}/rest/v1/miapoyo_portal_outbound_clicks?month_key=eq.${encodeURIComponent(monthKey)}&select=portal,clicks`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
        ),
        fetch(
          `${config.url}/rest/v1/miapoyo_inbound_drafts?select=status&limit=500`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
        ),
        fetch(
          `${config.url}/rest/v1/miapoyo_employers?claimed_at=not.is.null&select=id&limit=500`,
          { headers, cache: "no-store", signal: AbortSignal.timeout(3000) },
        ),
        fetch(`${config.url}/rest/v1/miapoyo_job_sources?order=avisos_vigentes_chile.desc,nombre.asc&limit=300`, {
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(4500),
        }),
        fetch(`${config.url}/rest/v1/miapoyo_job_runs?order=started_at.desc&limit=50`, {
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(4500),
        }),
      ])

      if (clicksRes.ok) {
        const rows = (await clicksRes.json()) as Array<{ portal: string; clicks: number }>
        if (Array.isArray(rows)) v8cMetrics.portalClicksMonth = rows
      }
      if (draftsRes.ok) {
        const rows = (await draftsRes.json()) as Array<{ status: string }>
        if (Array.isArray(rows)) {
          for (const d of rows) {
            if (d.status === "draft") v8cMetrics.drafts.draft++
            else if (d.status === "confirmed") v8cMetrics.drafts.confirmed++
            else if (d.status === "rejected") v8cMetrics.drafts.rejected++
          }
        }
      }
      if (claimedRes.ok) {
        const rows = (await claimedRes.json()) as Array<{ id: string }>
        if (Array.isArray(rows)) v8cMetrics.claimedProfiles = rows.length
      }

      const sources = sourcesRes.ok ? ((await sourcesRes.json()) as JobSourceRow[]) : []
      const runs = runsRes.ok ? ((await runsRes.json()) as JobRunRow[]) : []
      if (Array.isArray(sources) && sources.length > 0) {
        return {
          sources,
          runs: Array.isArray(runs) ? runs : [],
          fromDatabase: true,
          metricsBySource,
          discoveryProposals,
          discoveryDate,
          hiddenByAgeTotal,
          totalDropAlert,
          totalDropPct,
          porSemilla,
          v8cMetrics,
        }
      }
    } catch {
      // Fallback a seed local.
    }
  }

  const seedList = getDefaultSeedSources({ includePublicApis: true })
  const fallbackSources: JobSourceRow[] = seedList.map((s) => {
    const m = metricsBySource.get(s.id)
    return {
      id: s.id,
      nombre: s.nombre,
      tipo: s.tipo ?? "ats-publico",
      ats: s.ats ?? null,
      dominio_empresa: s.dominioEmpresa || null,
      robots_permite: s.estado !== "bloqueada",
      terminos_url: s.terminosUrl ?? null,
      estado: s.estado,
      motivo_estado: typeof s.motivoEstado === "string" ? s.motivoEstado : null,
      full_description_allowed: Boolean(s.fullDescriptionAllowed),
      frecuencia_maxima: "6h",
      ultima_corrida: m?.lastSuccessAt ?? SEED_VERIFIED_AT,
      ultimo_resultado: m?.status ?? (s.estado === "activa" ? "seed" : s.estado),
      avisos_vigentes_chile: m ? (m.chileCount ?? 0) : s.estado === "activa" ? (s.chileReportado ?? 0) : 0,
      consecutive_failures: m?.httpErrors ?? 0,
    }
  })

  return {
    sources: fallbackSources,
    runs: [],
    fromDatabase: false,
    metricsBySource,
    discoveryProposals,
    discoveryDate,
    hiddenByAgeTotal,
    totalDropAlert,
    totalDropPct,
    porSemilla,
    v8cMetrics,
  }
}

function formatDateTime(value: string | null): string {
  if (!value) return "sin corrida"
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return value
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Santiago",
  }).format(new Date(ms))
}

async function isAuthorizedAdmin(): Promise<boolean> {
  try {
    const res = await requireAdmin()
    return Boolean(res && res.ok)
  } catch {
    return false
  }
}

async function SourcesAdminGate() {
  const authorized = await isAuthorizedAdmin()
  if (!authorized) {
    return (
      <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldAlertIcon className="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden="true" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Acceso restringido</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Este panel está reservado para cuentas administradoras autorizadas de MiApoyo.cl.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/empleos"
                className="inline-flex min-h-11 items-center rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
              >
                Volver a empleos
              </Link>
              <Link
                href="/app"
                className="inline-flex min-h-11 items-center rounded-full border border-black/[0.14] bg-background px-5 text-sm font-medium text-foreground hover:border-foreground"
              >
                Ir a mi cuenta
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const [
    { sources, runs, fromDatabase, metricsBySource, discoveryProposals, discoveryDate, hiddenByAgeTotal, totalDropAlert, totalDropPct, porSemilla, v8cMetrics },
    seedSources,
  ] = await Promise.all([fetchSourcesAndRuns(), Promise.resolve(getDefaultSeedSources({ includePublicApis: true }))])
  const activeCount = sources.filter((s) => s.estado === "activa").length
  const blockedOrPendingCount = sources.filter(
    (s) =>
      s.estado === "bloqueada" ||
      s.estado === "pendiente" ||
      s.estado === "pausada" ||
      s.estado === "retirada" ||
      s.estado === "revisar",
  ).length
  const totalChileOffers = sources.reduce((sum, s) => sum + (s.avisos_vigentes_chile || 0), 0)
  const pendingReviewSources = sources.filter((s) => s.estado === "pendiente" || s.estado === "revisar")
  const waitingPermissionSources = seedSources.filter((s) => s.esperandoPermiso || Boolean(s.envSwitch))

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Fuentes totales</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{sources.length}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Activas</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{activeCount}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Bloqueadas / pendientes</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{blockedOrPendingCount}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Avisos vigentes Chile</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{totalChileOffers}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Ocultos por edad (&gt;90 d)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{hiddenByAgeTotal}</p>
        </div>
      </div>

      {totalDropAlert && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          Alerta de inventario: el total de avisos publicados cayó <strong>{totalDropPct} %</strong> respecto a la corrida anterior (&gt; 20 %).
        </div>
      )}

      {Object.keys(porSemilla).length > 0 && (
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span>Descubrimiento por semilla:</span>
          {Object.entries(porSemilla).map(([semilla, stats]) => (
            <span key={semilla} className="rounded-full border px-2.5 py-0.5 text-foreground">
              {semilla}: {stats.propuestas} prop. ({stats.avisosChile} Chile / {stats.avisosRemoto} rem.)
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Fichas reclamadas</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{v8cMetrics.claimedProfiles}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Borradores WhatsApp/Correo</p>
          <p className="mt-1 text-sm tabular-nums text-foreground">
            {v8cMetrics.drafts.draft} borradores · {v8cMetrics.drafts.confirmed} confirmados · {v8cMetrics.drafts.rejected} rechazados
          </p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Clics salientes a portales (mes)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {v8cMetrics.portalClicksMonth.length > 0
              ? v8cMetrics.portalClicksMonth.map((c) => `${c.portal}: ${c.clicks}`).join(" · ")
              : "Sin clics registrados este mes"}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Origen de datos:{" "}
        <strong className="text-foreground">
          {fromDatabase ? "Supabase (miapoyo_job_sources y miapoyo_job_runs)" : "Semilla local (fuentes-empresas.seed.json)"}
        </strong>
      </p>

      <section aria-labelledby="propuestas-t" className="space-y-4">
        <h2 id="propuestas-t" className="text-xl font-semibold">
          Propuestas de descubrimiento ({discoveryProposals.length})
          {discoveryDate ? ` · ${discoveryDate}` : ""}
        </h2>
        {discoveryProposals.length === 0 ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No hay propuestas pendientes de aprobación en el último informe de descubrimiento.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-[#FAFAFA] text-xs font-semibold text-muted-foreground uppercase">
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">ATS / Endpoint</th>
                  <th className="px-4 py-3">Total / Chile</th>
                  <th className="px-4 py-3">Muestra (3 avisos)</th>
                  <th className="px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {discoveryProposals.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{p.empresa}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.dominioEmpresa || "sin dominio"} · {p.robots} · {p.descubiertoEn}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium">{p.ats}</div>
                      <div className="max-w-xs truncate text-muted-foreground">{p.endpoint}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {p.avisosTotal} / <strong>{p.avisosChile}</strong>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      <ul className="space-y-0.5">
                        {p.muestra.slice(0, 3).map((m) => (
                          <li key={m.title}>
                            {m.title} ({m.location})
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3">
                      <SourceReviewActions
                        id={p.id}
                        nombre={p.empresa}
                        ats={p.ats}
                        endpoint={p.endpoint}
                        dominioEmpresa={p.dominioEmpresa}
                        mode="proposal"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingReviewSources.length > 0 && (
        <section aria-labelledby="revisar-t" className="space-y-4">
          <h2 id="revisar-t" className="text-xl font-semibold">
            Pendientes de revisión ({pendingReviewSources.length})
          </h2>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-[#FAFAFA] text-xs font-semibold text-muted-foreground uppercase">
                  <th className="px-4 py-3">Fuente</th>
                  <th className="px-4 py-3">ATS</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pendingReviewSources.slice(0, 60).map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3 font-medium">{s.nombre}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.ats}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{s.motivo_estado}</td>
                    <td className="px-4 py-3">
                      <SourceReviewActions id={s.id} nombre={s.nombre} ats={s.ats ?? undefined} mode="source" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {waitingPermissionSources.length > 0 && (
        <section aria-labelledby="permiso-t" className="space-y-4">
          <h2 id="permiso-t" className="text-xl font-semibold">
            Esperando permiso por escrito ({waitingPermissionSources.length})
          </h2>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-[#FAFAFA] text-xs font-semibold text-muted-foreground uppercase">
                  <th className="px-4 py-3">Fuente</th>
                  <th className="px-4 py-3">Interruptor</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Fecha de solicitud</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {waitingPermissionSources.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3 font-medium">{s.nombre}</td>
                    <td className="px-4 py-3 text-xs">
                      <Badge variant={s.estado === "activa" ? "default" : "outline"}>
                        {s.envSwitch ? `${s.envSwitch}=${process.env[s.envSwitch] === "on" ? "on" : "off"}` : s.estado}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{s.motivoEstado}</td>
                    <td className="px-4 py-3">
                      <PermissionDateInput id={s.id} initialDate={s.fechaSolicitudPermiso} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="fuentes-tabla-t" className="space-y-4">
        <h2 id="fuentes-tabla-t" className="text-xl font-semibold">
          Registro de fuentes ({sources.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b bg-[#FAFAFA] text-xs font-semibold text-muted-foreground uppercase">
                <th className="px-4 py-3">Fuente</th>
                <th className="px-4 py-3">ATS / Tipo</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Chile / Remoto</th>
                <th className="px-4 py-3">% Comuna / Sueldo</th>
                <th className="px-4 py-3">Nuevos / Venc / Dups</th>
                <th className="px-4 py-3">Duración / HTTP err</th>
                <th className="px-4 py-3">Último éxito</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sources.map((source) => {
                const m = metricsBySource.get(source.id)
                return (
                  <tr key={source.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{source.nombre}</div>
                      {source.dominio_empresa && (
                        <div className="text-xs text-muted-foreground">{source.dominio_empresa}</div>
                      )}
                      {source.motivo_estado && (
                        <div className="mt-0.5 text-xs text-muted-foreground">{source.motivo_estado}</div>
                      )}
                      {m?.dropAlert && (
                        <div className="mt-0.5 text-xs font-medium text-red-700">
                          Alerta: caída {m.dropPct} % respecto a corrida previa
                        </div>
                      )}
                      {m?.warning && (
                        <div className="mt-0.5 text-xs font-medium text-amber-800">{m.warning}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {source.ats ?? source.tipo}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={source.estado === "activa" ? "default" : "outline"}>{source.estado}</Badge>
                        {m?.staleOver72h && <Badge variant="outline">No fresca (&gt;72h)</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {m ? `${m.chileCount ?? 0} / ${m.remoteCount ?? 0}` : source.avisos_vigentes_chile}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                      {m ? `${m.pctWithComuna ?? 0} % / ${m.pctWithSalary ?? 0} %` : "-"}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                      {m ? `+${m.newCount ?? 0} / -${m.expiredCount ?? 0} / dup ${m.duplicatesDropped ?? 0}` : "-"}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                      {m ? `${m.durationMs} ms / ${m.httpErrors ?? 0}` : `err ${source.consecutive_failures}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDateTime(m?.lastSuccessAt ?? source.ultima_corrida)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="corridas-t" className="space-y-4">
        <h2 id="corridas-t" className="text-xl font-semibold">
          Últimas corridas de ingesta ({runs.length})
        </h2>
        {runs.length === 0 ? (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            Todavía no hay corridas registradas en <code className="text-foreground">miapoyo_job_runs</code>.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-[#FAFAFA] text-xs font-semibold text-muted-foreground uppercase">
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Fuente</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Nuevos / Act / Cerrados</th>
                  <th className="px-4 py-3">Chile</th>
                  <th className="px-4 py-3">Duración</th>
                  <th className="px-4 py-3">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(run.started_at)}</td>
                    <td className="px-4 py-3 font-medium text-foreground">{run.source_id}</td>
                    <td className="px-4 py-3">
                      <Badge variant={run.status === "ok" ? "default" : "outline"}>{run.status}</Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      +{run.offers_new} / ~{run.offers_updated} / -{run.offers_closed}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{run.chile_active_count}</td>
                    <td className="px-4 py-3 tabular-nums text-xs text-muted-foreground">{run.duration_ms} ms</td>
                    <td className="px-4 py-3 text-xs text-red-700">{run.error_message ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default function PanelFuentesPage() {
  return (
    <>
      <PageHeader
        title="Panel de fuentes de empleo"
        description="Monitoreo interno de conectores ATS, estado de robots.txt, términos de uso y corridas recientes."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/panel/moderacion", label: "Panel" },
        ]}
      />
      <div className="container-page max-w-6xl py-10">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border bg-[#FAFAFA]" />}>
          <SourcesAdminGate />
        </Suspense>
      </div>
    </>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { ShieldAlertIcon } from "lucide-react"
import { Suspense } from "react"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/site/page-header"
import { getDefaultSeedSources, SEED_VERIFIED_AT } from "@/lib/jobs/seed-sources"
import { requireAdmin } from "@/lib/account/admin"
import { buildMetadata } from "@/lib/seo"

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

async function fetchSourcesAndRuns(): Promise<{
  sources: JobSourceRow[]
  runs: JobRunRow[]
  fromDatabase: boolean
}> {
  const config = supabaseAdminConfig()
  if (config) {
    try {
      const headers = {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      }
      const [sourcesRes, runsRes] = await Promise.all([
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

      const sources = sourcesRes.ok ? ((await sourcesRes.json()) as JobSourceRow[]) : []
      const runs = runsRes.ok ? ((await runsRes.json()) as JobRunRow[]) : []
      if (Array.isArray(sources) && sources.length > 0) {
        return { sources, runs: Array.isArray(runs) ? runs : [], fromDatabase: true }
      }
    } catch {
      // Fallback a seed local.
    }
  }

  const seedList = getDefaultSeedSources({ includePublicApis: true })
  const fallbackSources: JobSourceRow[] = seedList.map((s) => ({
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
    ultima_corrida: SEED_VERIFIED_AT,
    ultimo_resultado: s.estado === "activa" ? "seed" : s.estado,
    avisos_vigentes_chile: s.estado === "activa" ? (s.chileReportado ?? 0) : 0,
    consecutive_failures: 0,
  }))

  return { sources: fallbackSources, runs: [], fromDatabase: false }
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

  const { sources, runs, fromDatabase } = await fetchSourcesAndRuns()
  const activeCount = sources.filter((s) => s.estado === "activa").length
  const blockedOrPendingCount = sources.filter(
    (s) => s.estado === "bloqueada" || s.estado === "pendiente" || s.estado === "pausada" || s.estado === "retirada",
  ).length
  const totalChileOffers = sources.reduce((sum, s) => sum + (s.avisos_vigentes_chile || 0), 0)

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
      </div>

      <p className="text-xs text-muted-foreground">
        Origen de datos:{" "}
        <strong className="text-foreground">
          {fromDatabase ? "Supabase (miapoyo_job_sources y miapoyo_job_runs)" : "Semilla local (fuentes-empresas.seed.json)"}
        </strong>
      </p>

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
                <th className="px-4 py-3">Chile</th>
                <th className="px-4 py-3">Robots</th>
                <th className="px-4 py-3">Términos</th>
                <th className="px-4 py-3">Errores</th>
                <th className="px-4 py-3">Última corrida</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sources.map((source) => (
                <tr key={source.id} className="hover:bg-[#FAFAFA]">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{source.nombre}</div>
                    {source.dominio_empresa && (
                      <div className="text-xs text-muted-foreground">{source.dominio_empresa}</div>
                    )}
                    {source.motivo_estado && (
                      <div className="mt-0.5 text-xs text-muted-foreground">{source.motivo_estado}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {source.ats ?? source.tipo}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={source.estado === "activa" ? "default" : "outline"}>{source.estado}</Badge>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{source.avisos_vigentes_chile}</td>
                  <td className="px-4 py-3">{source.robots_permite ? "Permite" : "Bloquea"}</td>
                  <td className="px-4 py-3">
                    {source.terminos_url ? (
                      <a
                        href={source.terminos_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-4 hover:no-underline"
                      >
                        Ver
                      </a>
                    ) : (
                      <span className="text-muted-foreground">sin enlace</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{source.consecutive_failures}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(source.ultima_corrida)}</td>
                </tr>
              ))}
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

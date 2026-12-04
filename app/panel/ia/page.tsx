import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { SiteChrome } from "@/components/site/site-chrome"
import { requireAdmin } from "@/lib/account/admin"
import { getAiConfig, santiagoDay } from "@/lib/ai/config"
import { buildMetadata } from "@/lib/seo"

export const metadata = {
  ...buildMetadata({
    title: "Panel de gasto IA",
    description: "Uso y presupuesto diario de asistencia con IA en MiApoyo.",
    path: "/panel/ia",
    noindex: true,
  }),
  robots: { index: false, follow: false },
}

interface DailyBudgetRow {
  budget_day: string
  scope: string
  limit_usd: number | string
  reserved_usd: number | string
  spent_usd: number | string
  requests_count: number
}

interface UsageLogRow {
  budget_day: string
  scope: string
  actor_type: string
  route: string
  prompt_tokens: number
  completion_tokens: number
  reasoning_tokens: number
  actual_usd: number | string
  cost_source?: string | null
  status: string
}

async function fetchServiceTable<T>(pathAndQuery: string): Promise<T[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "")
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return []

  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  }).catch(() => null)

  if (!res?.ok) return []
  const data = (await res.json().catch(() => [])) as unknown
  return Array.isArray(data) ? (data as T[]) : []
}

function formatUsd(value: number): string {
  return `$${value.toFixed(4)} USD`
}

function formatInt(value: number): string {
  return new Intl.NumberFormat("es-CL").format(Math.round(value))
}

function shiftDays(dayIso: string, deltaDays: number): string {
  const date = new Date(`${dayIso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}

async function AiSpendDashboardContent() {
  const admin = await requireAdmin()
  if (!admin.ok) {
    if (admin.status === 401) {
      redirect("/cuenta?seguir=/panel/ia")
    }
    return (
      <SiteChrome>
        <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h1 className="display text-3xl tracking-tight text-foreground">Acceso restringido</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Esta sección está disponible solo para cuentas administradoras de MiApoyo.
          </p>
          <Link
            href="/app"
            className="mt-6 inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Volver a mi espacio
          </Link>
        </main>
      </SiteChrome>
    )
  }

  const today = santiagoDay()
  const since30d = shiftDays(today, -29)
  const cfg = getAiConfig()

  const [budgets, logs] = await Promise.all([
    fetchServiceTable<DailyBudgetRow>(
      `miapoyo_ai_daily_budgets?budget_day=gte.${since30d}&scope=in.(guest,users_global)&order=budget_day.desc,scope.asc&limit=200`,
    ),
    fetchServiceTable<UsageLogRow>(
      `miapoyo_ai_usage_logs?budget_day=gte.${since30d}&select=budget_day,scope,actor_type,route,prompt_tokens,completion_tokens,reasoning_tokens,actual_usd,cost_source,status&order=created_at.desc&limit=5000`,
    ),
  ])

  const settledLogs = logs.filter((row) => row.status !== "released")
  const primaryLogs = settledLogs.filter((row) => row.scope !== "users_global")
  const todayLogs = primaryLogs.filter((row) => row.budget_day === today)
  const estimateLogsToday = todayLogs.filter((row) => row.cost_source === "estimate")
  const estimateLogs30d = primaryLogs.filter((row) => row.cost_source === "estimate")
  const usageLogsToday = todayLogs.filter((row) => row.cost_source !== "estimate")
  const activeCostSourceLabel =
    todayLogs.length === 0
      ? "Sin registros hoy"
      : estimateLogsToday.length > 0 && usageLogsToday.length === 0
        ? "estimate"
        : estimateLogsToday.length > 0
          ? "mixta (usage + estimate)"
          : "usage"

  const sumUsd = (rows: UsageLogRow[]) =>
    rows.reduce((acc, row) => acc + Number(row.actual_usd || 0), 0)
  const sumTokens = (rows: UsageLogRow[]) =>
    rows.reduce(
      (acc, row) => acc + Number(row.prompt_tokens || 0) + Number(row.completion_tokens || 0) + Number(row.reasoning_tokens || 0),
      0,
    )

  const todayGuestUsd = sumUsd(todayLogs.filter((r) => r.actor_type === "guest"))
  const todayUserUsd = sumUsd(todayLogs.filter((r) => r.actor_type === "user"))
  const todayTotalUsd = todayGuestUsd + todayUserUsd

  const monthGuestUsd = sumUsd(primaryLogs.filter((r) => r.actor_type === "guest"))
  const monthUserUsd = sumUsd(primaryLogs.filter((r) => r.actor_type === "user"))
  const monthTotalUsd = monthGuestUsd + monthUserUsd

  const routeMap = new Map<
    string,
    {
      route: string
      requests: number
      promptTokens: number
      completionTokens: number
      reasoningTokens: number
      usd: number
      estimateCount: number
    }
  >()
  for (const row of primaryLogs) {
    const current = routeMap.get(row.route) ?? {
      route: row.route,
      requests: 0,
      promptTokens: 0,
      completionTokens: 0,
      reasoningTokens: 0,
      usd: 0,
      estimateCount: 0,
    }
    current.requests += 1
    current.promptTokens += Number(row.prompt_tokens || 0)
    current.completionTokens += Number(row.completion_tokens || 0)
    current.reasoningTokens += Number(row.reasoning_tokens || 0)
    current.usd += Number(row.actual_usd || 0)
    if (row.cost_source === "estimate") current.estimateCount += 1
    routeMap.set(row.route, current)
  }
  const routeRows = [...routeMap.values()].sort((a, b) => b.usd - a.usd)

  const summaryBudgets = budgets.filter((b) => b.scope === "guest" || b.scope === "users_global")

  return (
    <SiteChrome>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Administración</p>
            <h1 className="display mt-1 text-3xl tracking-tight text-foreground sm:text-4xl">
              Gasto y uso de IA
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Día actual (America/Santiago): {today} · Modelo activo: {cfg.model || "No configurado"} ({cfg.provider})
            </p>
          </div>
          <Link
            href="/panel/moderacion"
            className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Ir a moderación
          </Link>
        </div>

        {estimateLogsToday.length > 0 && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <strong className="font-semibold">Alerta de contabilidad por estimación:</strong>{" "}
            {formatInt(estimateLogsToday.length)} solicitud(es) de hoy ({formatInt(estimateLogs30d.length)} en 30 días)
            se registraron con <code className="font-mono text-xs">cost_source = estimate</code> porque el proveedor no
            entregó conteo de tokens.
          </div>
        )}

        <section aria-label="Resumen de gasto" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-medium text-muted-foreground">Hoy total</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{formatUsd(todayTotalUsd)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Invitados: {formatUsd(todayGuestUsd)} · Cuentas: {formatUsd(todayUserUsd)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-medium text-muted-foreground">Últimos 30 días</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{formatUsd(monthTotalUsd)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Invitados: {formatUsd(monthGuestUsd)} · Cuentas: {formatUsd(monthUserUsd)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-medium text-muted-foreground">Tokens y fuente hoy</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{formatInt(sumTokens(todayLogs))}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatInt(todayLogs.length)} solicitudes · fuente: {activeCostSourceLabel}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-medium text-muted-foreground">Topes diarios configurados</p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              Invitados {formatUsd(cfg.budgets.guestDailyUsd)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Usuario: {formatUsd(cfg.budgets.userDailyUsd)} · Global cuentas: {formatUsd(cfg.budgets.usersGlobalDailyUsd)}
            </p>
          </div>
        </section>

        <section aria-label="Uso por ruta" className="mt-10">
          <h2 className="text-lg font-semibold text-foreground">Consumo por ruta (últimos 30 días)</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Ruta</th>
                  <th className="px-4 py-3 font-medium text-right">Solicitudes</th>
                  <th className="px-4 py-3 font-medium text-right">Fuente</th>
                  <th className="px-4 py-3 font-medium text-right">Prompt</th>
                  <th className="px-4 py-3 font-medium text-right">Completion</th>
                  <th className="px-4 py-3 font-medium text-right">Reasoning</th>
                  <th className="px-4 py-3 font-medium text-right">Gasto USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {routeRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                      Sin registros de consumo en los últimos 30 días.
                    </td>
                  </tr>
                ) : (
                  routeRows.map((row) => (
                    <tr key={row.route}>
                      <td className="px-4 py-3 font-mono text-xs text-foreground">{row.route}</td>
                      <td className="px-4 py-3 text-right">{formatInt(row.requests)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs">
                        {row.estimateCount > 0 ? (
                          <span className="text-red-700 dark:text-red-300">
                            {row.estimateCount === row.requests ? "estimate" : `estimate (${row.estimateCount})`}
                          </span>
                        ) : (
                          "usage"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">{formatInt(row.promptTokens)}</td>
                      <td className="px-4 py-3 text-right">{formatInt(row.completionTokens)}</td>
                      <td className="px-4 py-3 text-right">{formatInt(row.reasoningTokens)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatUsd(row.usd)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-label="Presupuestos diarios" className="mt-10">
          <h2 className="text-lg font-semibold text-foreground">Presupuestos diarios globales (últimos 30 días)</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Día</th>
                  <th className="px-4 py-3 font-medium">Alcance</th>
                  <th className="px-4 py-3 font-medium text-right">Solicitudes</th>
                  <th className="px-4 py-3 font-medium text-right">Gastado</th>
                  <th className="px-4 py-3 font-medium text-right">Reservado</th>
                  <th className="px-4 py-3 font-medium text-right">Tope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summaryBudgets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                      Sin presupuestos diarios registrados aún.
                    </td>
                  </tr>
                ) : (
                  summaryBudgets.map((row) => (
                    <tr key={`${row.budget_day}:${row.scope}`}>
                      <td className="px-4 py-3 font-mono text-xs text-foreground">{row.budget_day}</td>
                      <td className="px-4 py-3 text-foreground">
                        {row.scope === "guest" ? "Invitados (global)" : "Cuentas (global)"}
                      </td>
                      <td className="px-4 py-3 text-right">{formatInt(row.requests_count)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatUsd(Number(row.spent_usd || 0))}</td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {formatUsd(Number(row.reserved_usd || 0))}
                      </td>
                      <td className="px-4 py-3 text-right">{formatUsd(Number(row.limit_usd || 0))}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </SiteChrome>
  )
}

export default function AdminAiPanelPage() {
  return (
    <Suspense
      fallback={
        <SiteChrome>
          <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
            <p className="text-sm text-muted-foreground">Cargando panel de IA…</p>
          </main>
        </SiteChrome>
      }
    >
      <AiSpendDashboardContent />
    </Suspense>
  )
}

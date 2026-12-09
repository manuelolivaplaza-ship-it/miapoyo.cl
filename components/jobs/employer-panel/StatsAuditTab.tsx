"use client"

import { DownloadIcon } from "lucide-react"
import type { AuditLogItem } from "./types"

export function StatsAuditTab({
  offers,
  auditLogs,
  isOwner,
}: {
  offers: Array<{ id: string; title: string; views: number; apply_clicks: number; direct_applications_count: number }>
  auditLogs: AuditLogItem[]
  isOwner: boolean
}) {
  const totalViews = offers.reduce((s, o) => s + (o.views || 0), 0)
  const totalClicks = offers.reduce((s, o) => s + (o.apply_clicks || 0), 0)
  const totalApps = offers.reduce((s, o) => s + (o.direct_applications_count || 0), 0)

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-black/[0.09] bg-background p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-medium text-foreground">Estadísticas y descargas</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Exportaciones CSV neutralizadas contra inyección de fórmulas y compatibles con Excel en español.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/empresas/panel/estadisticas?formato=csv"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-foreground"
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              Exportar estadísticas CSV
            </a>
            <a
              href="/api/empresas/panel/estadisticas?tipo=postulaciones&formato=csv"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/[0.12] px-4 text-xs font-medium hover:border-foreground"
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              Exportar postulaciones CSV
            </a>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
            <p className="text-xs text-muted-foreground">Vistas totales</p>
            <p className="mt-1 text-2xl font-medium text-foreground">{totalViews}</p>
          </div>
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
            <p className="text-xs text-muted-foreground">Clics en postular</p>
            <p className="mt-1 text-2xl font-medium text-foreground">{totalClicks}</p>
          </div>
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4">
            <p className="text-xs text-muted-foreground">Postulaciones recibidas</p>
            <p className="mt-1 text-2xl font-medium text-foreground">{totalApps}</p>
          </div>
        </div>
      </div>

      {isOwner && auditLogs.length > 0 && (
        <div className="rounded-2xl border border-black/[0.09] bg-background p-5 space-y-3">
          <h4 className="text-sm font-medium text-foreground">Registro de auditoría inmutable (Propietario)</h4>
          <div className="max-h-72 overflow-auto rounded-xl border border-black/[0.08]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAFA] text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Acción</th>
                  <th className="px-3 py-2">Objetivo</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} className="border-t border-black/[0.05]">
                    <td className="px-3 py-1.5 text-muted-foreground">{log.created_at.slice(0, 16).replace("T", " ")}</td>
                    <td className="px-3 py-1.5">{log.actor_email}</td>
                    <td className="px-3 py-1.5 font-medium">{log.action}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{log.target_id || log.target_type || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

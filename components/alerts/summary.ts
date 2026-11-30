import { frequencyLabels, type JobAlert } from "@/lib/alerts/types"
import { modalityLabels, scheduleLabels } from "@/lib/jobs/types"
import { formatCLP } from "@/lib/format"
import type { CargoOption, RegionOption } from "./types"

export function alertTitle(alert: JobAlert, cargos: CargoOption[]): string {
  const names = alert.cargos.map((slug) => cargos.find((c) => c.slug === slug)?.name ?? slug)
  return names.length > 0 ? names.join(", ") : "Cualquier cargo"
}

export function alertDetails(alert: JobAlert, regions: RegionOption[]): string {
  const regionText =
    alert.regions.length === 0
      ? "Todo Chile"
      : alert.regions.map((slug) => regions.find((r) => r.slug === slug)?.name ?? slug).join(", ")
  const parts = [regionText]
  if (alert.modalities.length > 0) parts.push(alert.modalities.map((m) => modalityLabels[m]).join(" o "))
  if (alert.schedules.length > 0) parts.push(alert.schedules.map((s) => scheduleLabels[s]).join(" o "))
  if (alert.minSalary) parts.push(`desde ${formatCLP(alert.minSalary)}`)
  parts.push(frequencyLabels[alert.frequency].toLowerCase())
  return parts.join(" · ")
}

/** Valores sin datos personales para los eventos de analítica. */
export function alertEventParams(alert: Pick<JobAlert, "cargos" | "regions" | "frequency">) {
  return {
    cargo: alert.cargos.join(",") || "todos",
    region: alert.regions.join(",") || "todas",
    frequency: alert.frequency,
  }
}

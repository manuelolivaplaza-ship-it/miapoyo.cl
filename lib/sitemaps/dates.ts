import competidoresJson from "@/data/config/competidores-empleador.json"
import snapshotJson from "@/data/generated/jobs-snapshot.json"
import parametros from "@/data/official/parametros-laborales.json"
import { publishedGuides } from "@/content/guias"
import { lastUpdated } from "@/lib/data/official"

export function getParamsRevisedDate(): string {
  return parametros.revisadoEl
}

export function getSnapshotGeneratedDate(): string {
  const raw = (snapshotJson as { generatedAt?: string }).generatedAt
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10)
  }
  return parametros.revisadoEl
}

export function getLatestGuideDate(): string {
  const dates = publishedGuides().map((g) => g.dateModified).sort()
  return dates.at(-1) ?? parametros.revisadoEl
}

export function getCompetitorsDate(): string {
  let latest = parametros.revisadoEl
  const portales = (competidoresJson as { portales?: Array<{ hechos?: Array<{ verificadoEl?: string }> }> }).portales ?? []
  for (const p of portales) {
    for (const h of p.hechos ?? []) {
      if (h.verificadoEl && h.verificadoEl > latest) latest = h.verificadoEl
    }
  }
  return latest
}

export function getOfficialDataDate(routes: string[]): string {
  return lastUpdated(routes) ?? parametros.revisadoEl
}

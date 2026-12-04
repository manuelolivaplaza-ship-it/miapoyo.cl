import { edicionPath, latestEdicion } from "@/content/indice/ediciones"

// Gráficos insertables. Seguro para cliente: solo identificadores y medidas.
export const EMBED_CHARTS = {
  "desempleo-region": { title: "Desempleo por región", rows: 16 },
  "sueldos-grupos": { title: "Sueldo mediano por gran grupo ocupacional", rows: 9 },
  "sueldos-region": { title: "Sueldo mediano por región", rows: 16 },
  "indice-ocupados-grupos": { title: "Personas ocupadas por gran grupo ocupacional", rows: 9 },
} as const

export type EmbedChartId = keyof typeof EMBED_CHARTS

export const embedChartIds = Object.keys(EMBED_CHARTS) as EmbedChartId[]
export const isEmbedChart = (id: string): id is EmbedChartId => id in EMBED_CHARTS

/** Alto sugerido del iframe: cada fila ocupa 40 px más el encabezado y el pie. */
export const embedHeight = (id: EmbedChartId) => EMBED_CHARTS[id].rows * 40 + 260

/** Página de origen (canonical y enlace de crédito) de los gráficos insertables. */
export const embedOriginPath = edicionPath(latestEdicion.slug)

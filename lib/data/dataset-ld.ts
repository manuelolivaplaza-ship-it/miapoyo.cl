import "server-only"
import { getSource } from "@/lib/data/official"
import type { DatasetFile } from "@/lib/data/schema"
import { datasetSchema } from "@/lib/schema"

const VARIABLES: Record<string, string[]> = {
  sueldos: [
    "Ingreso líquido mensual de la ocupación principal (percentiles 10, 25, 50, 75 y 90 y promedio), en pesos reales",
    "Error estándar y coeficiente de variación",
    "Número de casos y grados de libertad",
  ],
  desempleo: [
    "Tasa de desocupación (%)",
    "Error estándar (puntos porcentuales)",
    "Variación en doce meses (puntos porcentuales)",
  ],
  ocupados: ["Personas ocupadas", "Tasa de ocupación informal (%)", "Variación en doce meses"],
}

/** Dataset de schema.org para un CSV de /public/datos. */
export function datasetLd(d: DatasetFile) {
  return datasetSchema({
    name: d.title,
    description: d.description,
    path: "/datos/descargas",
    file: d.file,
    temporalCoverage: d.temporalCoverage,
    variableMeasured: VARIABLES[d.methodAnchor] ?? [],
    basedOn: d.sourceIds.map((id) => getSource(id).url),
    dateModified: d.updatedAt,
    citation: d.attribution,
  })
}

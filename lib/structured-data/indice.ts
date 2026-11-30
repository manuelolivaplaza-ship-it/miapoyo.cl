import { edicionCsvParts, edicionCsvPath, edicionPath, LICENSE, type Edicion } from "@/content/indice/ediciones"
import { getSource } from "@/lib/data/official"
import { siteConfig } from "@/lib/site"

type Schema = Record<string, unknown>

const org = { "@id": `${siteConfig.url}/#organization` }

/** Dataset de una edición del índice: tres CSV, licencia CC BY-SA 4.0 y fuentes del INE. */
export function indiceDatasetLd(edicion: Edicion, temporalCoverage: string): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Índice MiApoyo, ${edicion.mes}`,
    description:
      "Sueldo mediano por región, desempleo por región con variación en 12 meses y personas ocupadas por gran grupo ocupacional, con datos del INE (ESI 2025, ENE, IPC).",
    url: `${siteConfig.url}${edicionPath(edicion.slug)}`,
    inLanguage: "es-CL",
    creator: org,
    publisher: org,
    license: LICENSE.url,
    isAccessibleForFree: true,
    temporalCoverage,
    spatialCoverage: { "@type": "Place", name: "Chile" },
    variableMeasured: [
      "Sueldo líquido mensual mediano de las personas ocupadas, por región (pesos de octubre de 2026)",
      "Tasa de desocupación (%) por región",
      "Variación en doce meses de la tasa de desocupación (puntos porcentuales)",
      "Personas ocupadas por gran grupo CIUO-08.CL",
      "Variación en doce meses de las personas ocupadas",
    ],
    isBasedOn: ["ine-esi", "ine-ene", "ine-ipc"].map((id) => getSource(id as "ine-esi").url),
    datePublished: edicion.publishedAt,
    dateModified: edicion.publishedAt,
    distribution: edicionCsvParts.map(({ part, label }) => ({
      "@type": "DataDownload",
      name: label,
      encodingFormat: "text/csv",
      contentUrl: `${siteConfig.url}${edicionCsvPath(edicion.slug, part)}`,
    })),
    citation: `Fuente: MiApoyo.cl (${siteConfig.url}${edicionPath(edicion.slug)}), a partir de INE, ESI 2025, ENE e IPC.`,
  }
}

/** Article de la nota de la edición. */
export function indiceArticleLd(edicion: Edicion, headline: string, description: string): Schema {
  const url = `${siteConfig.url}${edicionPath(edicion.slug)}`
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description,
    inLanguage: "es-CL",
    datePublished: edicion.publishedAt,
    dateModified: edicion.publishedAt,
    author: org,
    publisher: org,
    mainEntityOfPage: url,
    url,
    license: LICENSE.url,
  }
}

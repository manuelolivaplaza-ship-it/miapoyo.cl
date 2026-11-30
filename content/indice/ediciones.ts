// Registro de ediciones del Índice MiApoyo. Cada edición conserva su URL (/indice/AAAA-MM)
// y enlaza a la anterior. Para publicar una nueva: agrégala aquí (la más reciente primero),
// corre `npm run data:indice` para generar sus CSV y revisa content/indice/datos.ts.

export interface Edicion {
  /** AAAA-MM, también es el segmento de la URL. */
  slug: string
  /** Mes en texto, por ejemplo "noviembre de 2026". */
  mes: string
  /** Fecha de publicación AAAA-MM-DD. */
  publishedAt: string
  /** Slug de la edición anterior, o null si es la primera. */
  previous: string | null
}

export const ediciones: Edicion[] = [
  { slug: "2026-11", mes: "noviembre de 2026", publishedAt: "2026-11-29", previous: null },
]

export const latestEdicion = ediciones[0]

export const getEdicion = (slug: string) => ediciones.find((e) => e.slug === slug)
export const edicionPath = (slug: string) => `/indice/${slug}`

/** Regla fija de publicación, visible en /indice y en /prensa. */
export const PUBLICATION_RULE =
  "Publicamos cada edición el día hábil siguiente al boletín mensual de la Encuesta Nacional de Empleo (ENE) del INE. Cada edición mantiene su dirección y no se reemplaza."

export const LICENSE = {
  name: "CC BY-SA 4.0",
  url: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
}

/** CSV de cada edición: /datos/indice/miapoyo-indice-{slug}-{parte}.csv */
export const edicionCsvParts = [
  { part: "sueldos-region", label: "Sueldo mediano por región" },
  { part: "desempleo-region", label: "Desempleo por región y variación en 12 meses" },
  { part: "ocupados-grupo", label: "Personas ocupadas por gran grupo y variación en 12 meses" },
] as const

export const edicionCsvFile = (slug: string, part: string) => `miapoyo-indice-${slug}-${part}.csv`
export const edicionCsvPath = (slug: string, part: string) => `/datos/indice/${edicionCsvFile(slug, part)}`

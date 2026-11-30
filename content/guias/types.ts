// Modelo de contenido de las guías (Prompt 4). Cada guía es un archivo en content/guias/<slug>.ts
// que exporta `default` con este tipo. El render, el schema Article y el sitemap salen de aquí.

export type ClusterId =
  | "curriculum"
  | "carta-y-postulacion"
  | "entrevista"
  | "primer-empleo"
  | "trabajo-remoto"
  | "termino-de-contrato"
  | "formacion"

/**
 * «borrador»: solo brief, no se renderiza como guía.
 * «revision»: escrita completa, visible pero noindex y fuera del sitemap hasta que una persona la revise.
 * «publicada»: revisada, con autor real; indexable.
 */
export type GuideStatus = "borrador" | "revision" | "publicada"

export interface GuideSource {
  /** Nombre de la fuente oficial, por ejemplo «Dirección del Trabajo: ¿Qué es el finiquito?». */
  label: string
  url: string
  /** Fecha de consulta AAAA-MM-DD. */
  consultedAt: string
}

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; caption: string; headers: string[]; rows: string[][] }
  /** Ejemplo propio de MiApoyo (CV, carta, respuesta modelo). Se muestra en un recuadro rotulado. */
  | { type: "example"; title: string; lines: string[] }
  | { type: "note"; text: string }

export interface GuideSection {
  /** Ancla estable, por ejemplo "que-es-un-cv-ats". */
  id: string
  /** H2 que responde una subpregunta real. */
  heading: string
  blocks: GuideBlock[]
}

export interface GuideFaq {
  question: string
  answer: string
}

export interface GuideChange {
  date: string
  summary: string
}

export interface Guide {
  slug: string
  cluster: ClusterId
  /** true si es la página pilar del clúster. */
  pillar: boolean
  status: GuideStatus
  /** Title SEO sin sufijo; con « · MiApoyo» debe quedar ≤ 60 caracteres. */
  title: string
  /** H1 alineado a la intención. */
  h1: string
  /** Meta description ≤ 155 caracteres. */
  description: string
  /** Respuesta directa de 40 a 60 palabras al inicio. */
  answer: string
  /** Palabras clave objetivo (una URL por intención; ver content/seo/keyword-map.md). */
  keywords: string[]
  readingMinutes: number
  /** Slug del autor en content/autores.ts. null = sin autor real asignado (no se publica). */
  authorSlug: string | null
  /** Slug del revisor especialista real, si existe. */
  reviewerSlug: string | null
  datePublished: string | null
  dateModified: string
  /** Aviso «Información referencial; no reemplaza asesoría legal». */
  ymyl: boolean
  sections: GuideSection[]
  faq: GuideFaq[]
  sources: GuideSource[]
  /** Slugs de guías hermanas o del pilar a enlazar. */
  related: string[]
  /** Fichas o herramientas de MiApoyo a enlazar (rutas). */
  internalLinks: { href: string; label: string }[]
  /** Cursos reales de ProgramBI con relación real; vacío si no aplica. */
  courses: ("power-bi" | "excel" | "sql" | "python" | "analisis-de-datos")[]
  /** Plantillas descargables propias (rutas bajo /plantillas/). */
  downloads: { href: string; label: string; format: "DOCX" | "PDF" }[]
  changelog: GuideChange[]
}

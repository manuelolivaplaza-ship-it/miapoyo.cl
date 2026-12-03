// Autores y revisores reales de MiApoyo (Prompt 4). No se inventan personas.
// TODO (Manu): agregar autores reales con nombre, rol, experiencia comprobable y perfiles.
//
// Cómo agregar uno:
// 1. Agrega un objeto a `authors` con slug en minúsculas y guiones, name, jobTitle, bio, experience,
//    sameAs (perfiles reales), role ("autor" o "revisor") y worksFor.
// 2. En la guía (content/guias/<slug>.ts) pon authorSlug (y reviewerSlug si hay revisor real),
//    datePublished con la fecha real y status "publicada".
// 3. Crea la ruta /autores/[slug] con el código de docs/autores.md (no existe aún: con cero autores
//    generateStaticParams quedaría vacío y cacheComponents rompe el build).
// Una guía solo es indexable si está "publicada" y su authorSlug existe aquí.

export interface Author {
  slug: string
  name: string
  jobTitle: string
  bio: string
  /** Experiencia comprobable, en frases cortas. */
  experience: string[]
  /** Perfiles reales (LinkedIn, sitio personal). */
  sameAs: string[]
  /** "autor" escribe; "revisor" es especialista (abogado laboral, contador, psicólogo laboral). */
  role: "autor" | "revisor"
  worksFor: string
}

export const authors: Author[] = [
  {
    slug: "manuel-oliva-plaza",
    name: "Manuel Oliva Plaza",
    jobTitle: "Fundador de ProgramBI y responsable editorial de MiApoyo.cl",
    bio: "Fundador de ProgramBI y responsable editorial de MiApoyo.cl. Coordina la publicación y verificación de las guías laborales y herramientas gratuitas usando fuentes oficiales de Chile.",
    experience: [
      "Fundador de ProgramBI, plataforma de formación en herramientas de datos y análisis para el mercado laboral chileno.",
      "Responsable editorial de MiApoyo.cl: revisión de guías laborales contra fuentes oficiales (DT, SII, AFC, SENCE, INE y BCN).",
    ],
    sameAs: ["https://www.programbi.com"],
    role: "autor",
    worksFor: "ProgramBI",
  },
]

export const getAuthor = (slug: string | null) => (slug ? authors.find((a) => a.slug === slug) : undefined)

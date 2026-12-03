// Carreras y su correspondencia con cargos CIUO. La correspondencia es propia de
// MiApoyo (no existe una tabla oficial carrera → ocupación) y se documenta en
// /metodologia#carreras. Los indicadores de mifuturo/SIES quedan vacíos hasta tener
// permiso de reutilización (ver data/official/fuentes.json).

interface CareerSource {
  slug: string
  name: string
  cargoSlugs: string[]
  /** Slug de la ficha en programbi.com/datos/carreras/{slug}; null si no existe. */
  programbiSlug: string | null
}

export const careerSources: CareerSource[] = [
  { slug: "medicina", name: "Medicina", cargoSlugs: ["medico", "jefe-de-servicio-clinico"], programbiSlug: "medicina" },
  { slug: "enfermeria", name: "Enfermería", cargoSlugs: ["enfermero", "jefe-de-servicio-clinico"], programbiSlug: "enfermeria" },
  { slug: "psicologia", name: "Psicología", cargoSlugs: ["psicologo", "analista-de-recursos-humanos"], programbiSlug: "psicologia" },
  { slug: "derecho", name: "Derecho", cargoSlugs: ["abogado", "procurador-juridico"], programbiSlug: "derecho" },
  {
    slug: "ingenieria-comercial",
    name: "Ingeniería comercial",
    cargoSlugs: ["analista-financiero", "analista-de-control-de-gestion", "ejecutivo-comercial", "jefe-de-ventas", "analista-de-compras", "analista-de-datos"],
    programbiSlug: "ingenieria-comercial",
  },
  {
    slug: "contador-auditor",
    name: "Contador auditor",
    cargoSlugs: ["analista-contable", "asistente-contable", "analista-financiero"],
    programbiSlug: "contador-auditor",
  },
  {
    slug: "ingenieria-civil-industrial",
    name: "Ingeniería civil industrial",
    cargoSlugs: ["analista-de-control-de-gestion", "analista-de-datos", "supervisor-de-operaciones"],
    programbiSlug: "ingenieria-civil-industrial",
  },
  {
    slug: "ingenieria-en-computacion-e-informatica",
    name: "Ingeniería en computación e informática",
    cargoSlugs: ["desarrollador-de-software", "analista-de-datos", "soporte-informatico"],
    programbiSlug: "ingenieria-en-computacion-e-informatica",
  },
  { slug: "tecnico-en-enfermeria", name: "Técnico en enfermería", cargoSlugs: ["tecnico-en-enfermeria", "asistente-de-cuidado-clinico"], programbiSlug: null },
]

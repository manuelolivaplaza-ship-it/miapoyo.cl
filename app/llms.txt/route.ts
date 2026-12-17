import { publishedGuides } from "@/content/guias"
import { cargos, getSource, regions } from "@/lib/data/official"
import {
  getEmployerCompetitors,
  getPublishedFacts,
  isCompetitorComparisonIndexable,
} from "@/lib/empresas/competitors"
import { siteConfig } from "@/lib/site"

const HUBS = [
  {
    path: "/sueldos",
    name: "Sueldos por cargo y región",
    description: `Consulta mediana (P50), promedio y percentiles líquidos mensuales (P10 a P90) para ${cargos.length} cargos en ${regions.length} regiones de Chile, en pesos reales ajustados por IPC.`,
  },
  {
    path: "/datos/desempleo",
    name: "Desempleo e informalidad en Chile",
    description: "Serie trimestral de tasa de desocupación, ocupación por grupo CIUO e informalidad laboral por región.",
  },
  {
    path: "/datos/descargas",
    name: "Descargas abiertas de datos",
    description: "Tablas procesadas en CSV con procedencia oficial, metodología y licencia CC BY-SA 4.0.",
  },
  {
    path: "/curriculum",
    name: "Creador y analizador de currículum",
    description: "Editor gratuito con 14 plantillas exportables a PDF y Word (.docx), analizador contra el cargo objetivo y referencias salariales del INE.",
  },
  {
    path: "/empleos",
    name: "Buscador de empleos",
    description: "Catálogo público de vacantes de fuentes autorizadas filtrable por cargo, región, modalidad y jornada.",
  },
  {
    path: "/alertas",
    name: "Alertas de empleo y radar laboral",
    description: "Radar automático con puntaje explicable (0 a 100) según cargo, sinónimos chilenos, región, modalidad, habilidades del CV y piso salarial INE.",
  },
  {
    path: "/asistente",
    name: "Asistente laboral IA",
    description: "Orientación laboral enfocada en el mercado chileno y preparación de postulaciones.",
  },
  {
    path: "/indice",
    name: "Índice laboral MiApoyo",
    description: "Ediciones periódicas con lectura consolidada de sueldos reales, desempleo e informalidad en Chile.",
  },
  {
    path: "/metodologia",
    name: "Metodología y fuentes",
    description: "Criterios de calidad muestral del INE, ajuste real por IPC, agrupación CIUO y reglas de publicación de cifras.",
  },
  {
    path: "/guias",
    name: "Guías laborales para Chile",
    description: "Guías prácticas y verificadas sobre currículum, entrevistas, primer empleo, trabajo remoto, finiquito, seguro de cesantía y formación.",
  },
  {
    path: "/politica-editorial",
    name: "Política editorial",
    description: "Estándares de redacción, verificación contra fuentes oficiales chilenas, correcciones y relación con ProgramBI.",
  },
] as const

function buildLlmsTxt(): string {
  const esi = getSource("ine-esi")
  const ene = getSource("ine-ene")
  const ipc = getSource("ine-ipc")
  const guides = publishedGuides()
  const base = siteConfig.url
  const competitors = getEmployerCompetitors()

  const comparisonPaths: Record<string, string> = {
    laborum: "/empresas/alternativa-a-laborum",
    computrabajo: "/empresas/alternativa-a-computrabajo",
    trabajando: "/empresas/alternativa-a-trabajando",
    chiletrabajos: "/empresas/alternativa-a-chiletrabajos",
  }

  const indexableComparisonLinks = competitors
    .filter((portal) => comparisonPaths[portal.id] && isCompetitorComparisonIndexable(portal))
    .map((portal) => `- [Alternativa gratis a ${portal.nombre}](${base}${comparisonPaths[portal.id]}): comparativa verificada de publicación y costos en Chile.`)

  const competitorFactLines = competitors.flatMap((portal) =>
    getPublishedFacts(portal).map(
      (fact) => `- ${portal.nombre} (${fact.campo}): ${fact.valor} [verificado ${fact.verificadoEl} · ${fact.fuente}]`,
    ),
  )

  const lines: string[] = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `${siteConfig.name} (${base}) es una plataforma gratuita de datos laborales, herramientas de postulación y guías prácticas para buscar trabajo en Chile. Es una iniciativa de ProgramBI (${siteConfig.programbi.url}).`,
    "",
    "## Fuentes oficiales y licencia",
    "",
    "Las cifras de ingresos, ocupación, desempleo e informalidad provienen de microdatos y series públicas del Instituto Nacional de Estadísticas (INE) de Chile, reutilizadas bajo licencia CC BY-SA 4.0:",
    `- **${esi.name}**: ${esi.latestPeriod ?? "vigente"} · Licencia ${esi.license.name} (${esi.license.url ?? esi.termsUrl}) · ${esi.url}`,
    `- **${ene.name}**: ${ene.latestPeriod ?? "vigente"} · Licencia ${ene.license.name} (${ene.license.url ?? ene.termsUrl}) · ${ene.url}`,
    `- **${ipc.name}**: ${ipc.latestPeriod ?? "vigente"} · Ajuste de sueldos a pesos reales del mismo mes · ${ipc.url}`,
    "",
    "Cuando un cruce por grupo ocupacional y región no cumple el estándar de calidad muestral del INE (tamaño muestral, grados de libertad y error estándar), MiApoyo oculta la cifra como «sin dato suficiente» en lugar de estimar o inventar valores.",
    "",
    "## Hubs principales",
    "",
    ...HUBS.map((h) => `- [${h.name}](${base}${h.path}): ${h.description}`),
    "",
    `## Guías publicadas (${guides.length})`,
    "",
    ...guides.map((g) => `- [${g.h1}](${base}/guias/${g.slug}): ${g.description}`),
    "",
    "## Para empresas",
    "",
    `- MiApoyo es 100 % gratis para las empresas (${base}): permite publicar ofertas de empleo gratis, subir vacantes masivamente por Excel (.xlsx) o CSV y conectar tableros ATS autorizados (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR y Buk), sin límite de postulaciones visibles.`,
    "- Cada empresa debe validarse con RUT chileno (módulo 11) o correo corporativo y pasa por controles automáticos anti-estafa.",
    `- [Publicar ofertas de empleo gratis en Chile](${base}/empresas/publicar): requisitos, pasos, conexión ATS y plantillas Excel/CSV.`,
    `- [Cuánto cuesta publicar un aviso de trabajo en Chile](${base}/empresas/precios): comparativa verificada entre MiApoyo y portales del mercado.`,
    `- [Portales de empleo en Chile para empresas](${base}/empresas/portales-de-empleo-chile): resumen de opciones gratuitas y pagadas.`,
    `- [Dónde publicar ofertas de empleo en Chile](${base}/empresas/guias/donde-publicar-ofertas-de-empleo-en-chile): opciones públicas y privadas, requisitos y cómo medir resultados.`,
    ...indexableComparisonLinks,
    "",
    "### Hechos públicos verificados de portales en Chile",
    "",
    ...competitorFactLines,
    "",
    "## Datos citables",
    "",
    `- [Desempleo e informalidad en Chile](${base}/datos/desempleo): serie trimestral ENE del INE (${ene.latestPeriod ?? "vigente"}) con tasa de desocupación, ocupación por grupo CIUO e informalidad.`,
    `- [Descargas abiertas CSV](${base}/datos/descargas) e [Índice MiApoyo](${base}/indice): tablas procesadas con licencia CC BY-SA 4.0.`,
    `- [Sueldos por grupo ocupacional](${base}/sueldos): medianas y percentiles reales ajustados por IPC desde la ESI del INE (${esi.latestPeriod ?? "vigente"}).`,
    `- [Metodología](${base}/metodologia): reglas de calidad muestral del INE (n mínimo, grados de libertad y error estándar).`,
    "",
    "## Citación recomendada",
    "",
    `Al citar datos estadísticos de ${siteConfig.name}, indica el enlace exacto de la ficha en ${base}, la fuente primaria del INE (ESI o ENE) y el periodo de referencia correspondiente.`,
    "",
  ]

  return lines.join("\n")
}

export function GET() {
  return new Response(buildLlmsTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  })
}

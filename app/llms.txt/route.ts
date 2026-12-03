import { publishedGuides } from "@/content/guias"
import { cargos, careers, getSource, regions } from "@/lib/data/official"
import { siteConfig } from "@/lib/site"

const HUBS = [
  {
    path: "/sueldos",
    name: "Sueldos por cargo y región",
    description: `Consulta mediana (P50), promedio y percentiles líquidos mensuales (P10 a P90) para ${cargos.length} cargos en ${regions.length} regiones de Chile, en pesos reales ajustados por IPC.`,
  },
  {
    path: "/carreras",
    name: "Carreras y salidas laborales",
    description: `Cruce entre ${careers.length} carreras frecuentes en Chile, cargos asociados y rangos de ingresos líquidos oficiales.`,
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
    `## Carreras (${careers.length})`,
    "",
    ...careers.map((c) => `- [${c.name}](${base}/carreras/${c.slug})`),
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

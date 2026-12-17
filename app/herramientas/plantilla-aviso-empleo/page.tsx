import {
  JobTemplateTool,
  type TemplateCargoOption,
  type TemplateRegionOption,
} from "@/components/calculators/job-template-tool"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { CARGO_PROFILES } from "@/content/cargos-perfiles"
import { cargos, regions } from "@/lib/data/official"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Plantilla de aviso de empleo gratis (.txt y .docx) Chile 2026"
const DESCRIPTION =
  "Genera y descarga plantillas de avisos de empleo listas para publicar en MiApoyo.cl u otros portales en formato texto (.txt) y Word (.docx)."
const PATH = "/herramientas/plantilla-aviso-empleo"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const FAQS: FaqItem[] = [
  {
    question: "¿Qué diferencia hay entre una descripción de cargo y una plantilla de aviso?",
    answer:
      "La descripción de cargo detalla responsabilidades y perfil interno; la plantilla de aviso suma ubicación, tipo de contrato, renta referencial, cumplimiento legal y llamado a postular listo para portales de empleo.",
  },
  {
    question: "¿En qué formatos puedo descargar la plantilla?",
    answer:
      "Puedes copiar el aviso directamente, descargarlo en texto plano (.txt) o exportarlo como documento Word (.docx) con encabezados y viñetas formateadas.",
  },
  {
    question: "¿La plantilla sirve para publicar en MiApoyo.cl y otros portales?",
    answer:
      "Sí. Puedes alternar entre el formato optimizado para MiApoyo.cl y un formato general compatible con cualquier bolsa de trabajo o portal corporativo.",
  },
  {
    question: "¿Cómo sé qué rango de sueldo poner en el aviso?",
    answer:
      "Puedes consultar los percentiles oficiales de la Encuesta Suplementaria de Ingresos (INE ESI) en nuestra herramienta ¿Cuánto ofrecer? antes de completar el campo de renta.",
  },
]

export default function PlantillaAvisoEmpleoPage() {
  const serializedCargos: TemplateCargoOption[] = cargos.map((cargo) => {
    const profile = CARGO_PROFILES[cargo.slug]
    return {
      slug: cargo.slug,
      name: cargo.name,
      overview:
        profile?.overview ??
        `Desempeña funciones operativas y de gestión propias de ${cargo.name} dentro de organizaciones en Chile.`,
      dailyTasks: profile?.dailyTasks ?? [
        `Ejecutar tareas principales asociadas a ${cargo.name} según planificación semanal.`,
        "Coordinar entregas y reportes operativos con jefaturas y equipos relacionados.",
        "Mantener registros actualizados y velar por el cumplimiento de estándares de calidad.",
      ],
      salaryDrivers:
        profile?.salaryDrivers ??
        "Experiencia comprobable en el rubro, autonomía operativa y manejo de herramientas propias del área.",
    }
  })

  const serializedRegions: TemplateRegionOption[] = regions.map((r) => ({
    slug: r.slug,
    name: r.name,
  }))

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Plantilla de aviso de empleo por cargo"
      description="Genera un aviso de trabajo completo para MiApoyo.cl u otros portales y descárgalo en .txt o Word (.docx) con un clic."
      crumbLabel="Plantilla de aviso"
      paramsNote="Descarga gratuita en .txt y .docx · Cumple Ley 21.015 y Art. 2 CT"
      tableSection={{
        title: "Estructura recomendada de un aviso de empleo efectivo",
        subtitle: "Elementos clave que mejoran la calidad de las postulaciones en Chile.",
        headers: ["Bloque del aviso", "Qué incluir", "Impacto en postulantes"],
        rows: [
          ["Título claro", "Cargo + modalidad + región", "Evita postulaciones fuera de zona"],
          ["Funciones", "3 tareas concretas del día a día", "Alinea expectativas reales"],
          ["Condiciones", "Contrato, jornada y rango referencial", "Aumenta postulaciones calificadas"],
          ["Postulación", "Canal único e instrucciones simples", "Reduce abandono del proceso"],
        ],
      }}
      examples={[
        {
          title: "Ejemplo 1: Aviso para MiApoyo.cl en Región Metropolitana",
          description:
            "Selecciona el cargo, indica modalidad híbrida, contrato indefinido y descarga el archivo .docx para revisión interna antes de publicar.",
          resultLabel: "Exportación inmediata en .docx y .txt",
        },
        {
          title: "Ejemplo 2: Aviso remoto para todo Chile",
          description:
            "Elige ubicación Todo Chile y modalidad 100% remota para abrir la convocatoria a postulantes de todas las regiones.",
          resultLabel: "Texto listo para copiar en cualquier portal",
        },
      ]}
      commonErrors={[
        {
          title: "Omitir la modalidad o comuna de trabajo",
          description:
            "Publicar sin aclarar si el puesto es presencial, híbrido o remoto genera postulaciones incompatibles y retrasa el filtrado.",
        },
        {
          title: "No especificar el tipo de contrato",
          description:
            "Aclarar si es indefinido, plazo fijo o reemplazo ayuda a atraer candidatos cuya disponibilidad coincide con la vacante.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Ley N° 21.015 (Inclusión laboral)",
          detail: "Promueve procesos de selección accesibles y sin barreras arbitrarias para personas con discapacidad.",
          url: "https://www.dt.gob.cl",
          linkLabel: "Ver Dirección del Trabajo",
        },
        {
          title: "Art. 2 del Código del Trabajo",
          detail: "Prohíbe ofertas laborales con requisitos discriminatorios ajenos a la capacidad e idoneidad personal.",
          url: "https://www.bcn.cl/leychile",
          linkLabel: "Ver LeyChile",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/generador-descripcion-cargo",
          title: "Generador de descripción de cargo",
          description: "Personaliza responsabilidades, seniority y beneficios por puesto.",
        },
        {
          href: "/herramientas/cuanto-ofrecer-sueldo",
          title: "¿Cuánto ofrecer?",
          description: "Consulta el rango líquido oficial del INE antes de definir la renta.",
        },
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Calcula el presupuesto mensual real incluyendo cotizaciones patronales.",
        },
      ]}
      programbiCampaign="plantilla-aviso-empleo"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <JobTemplateTool cargos={serializedCargos} regions={serializedRegions} />
    </ToolPageShell>
  )
}

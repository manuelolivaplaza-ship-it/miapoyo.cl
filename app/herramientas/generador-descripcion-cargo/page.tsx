import { JdGeneratorTool, type JdCargoOption } from "@/components/calculators/jd-generator-tool"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { CARGO_PROFILES } from "@/content/cargos-perfiles"
import { cargos } from "@/lib/data/official"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Generador de descripción de cargo gratis Chile 2026"
const DESCRIPTION =
  "Crea descripciones de cargo estructuradas para empresas en Chile: responsabilidades, requisitos, habilidades y beneficios por modalidad y seniority."
const PATH = "/herramientas/generador-descripcion-cargo"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const FAQS: FaqItem[] = [
  {
    question: "¿Qué debe incluir una buena descripción de cargo en Chile?",
    answer:
      "Debe definir con claridad el objetivo del puesto, entre 3 y 5 responsabilidades cotidianas, los requisitos excluyentes y deseables, la modalidad de trabajo y las condiciones o beneficios clave.",
  },
  {
    question: "¿Cómo evitar discriminación en una oferta laboral según el Código del Trabajo?",
    answer:
      "El artículo 2 del Código del Trabajo prohíbe exigir requisitos de edad, sexo, estado civil, apariencia física o situación socioeconómica. Enfoca el texto en competencias, experiencia y funciones reales del puesto.",
  },
  {
    question: "¿Conviene publicar la descripción con rango de renta?",
    answer:
      "Sí. Indicar un rango líquido referencial reduce postulaciones desalineadas y mejora la tasa de respuesta de candidatos adecuados. Puedes verificar rangos oficiales en nuestra herramienta ¿Cuánto ofrecer?.",
  },
  {
    question: "¿Puedo editar y descargar la descripción generada?",
    answer:
      "Sí. Puedes copiar el texto completo al portapapeles, descargarlo en formato .txt o llevar el título directamente al formulario de publicación de empleos de MiApoyo.cl.",
  },
]

export default function GeneradorDescripcionCargoPage() {
  const serializedCargos: JdCargoOption[] = cargos.map((cargo) => {
    const profile = CARGO_PROFILES[cargo.slug]
    return {
      slug: cargo.slug,
      name: cargo.name,
      ciuoName: cargo.ciuo.name,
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

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Generador de descripción de cargo"
      description="Arma descripciones de cargo claras y listas para publicar en Chile según ocupación, modalidad y nivel de experiencia."
      crumbLabel="Descripción de cargo"
      paramsNote="Alineado a Ley 21.561 (42h) y Art. 2 Código del Trabajo"
      tableSection={{
        title: "Guía rápida de seniority para descripciones de cargo",
        subtitle: "Referencia práctica para calibrar responsabilidades y experiencia solicitada.",
        headers: ["Nivel", "Experiencia sugerida", "Foco principal", "Autonomía esperada"],
        rows: [
          ["Júnior", "0 a 2 años", "Ejecución guiada y aprendizaje", "Supervisión directa"],
          ["Semi-Sénior", "2 a 5 años", "Ejecución autónoma y coordinación", "Alta en su ámbito"],
          ["Sénior", "5+ años", "Definición técnica, liderazgo y criterio", "Completa / estratégica"],
        ],
      }}
      examples={[
        {
          title: "Ejemplo 1: Analista de Datos Semi-Sénior (Híbrido)",
          description:
            "Combina consultas SQL, tableros en Power BI y automatización en Python con 2 a 5 años de experiencia y jornada híbrida bajo Ley 21.561.",
          resultLabel: "4 secciones listas para copiar o descargar en .txt",
        },
        {
          title: "Ejemplo 2: Enfermero/a Presencial con requisitos clínicos",
          description:
            "Agrega requisitos específicos como inscripción en Superintendencia de Salud y turnos clínicos, manteniendo lenguaje neutral y sin sesgos.",
          resultLabel: "Publicación directa en /empresas/publicar",
        },
      ]}
      commonErrors={[
        {
          title: "Copiar listas interminables de requisitos excluyentes",
          description:
            "Pedir más herramientas de las que realmente se usan en el día a día encarece el proceso y descarta buenos perfiles.",
        },
        {
          title: "Incluir filtros prohibidos por el Art. 2 del Código del Trabajo",
          description:
            "Evita menciones a edad, género, estado civil o fotografía. Describe únicamente habilidades, certificaciones legales y funciones.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Art. 2 del Código del Trabajo",
          detail: "Principio de no discriminación en ofertas de empleo y procesos de selección en Chile.",
          url: "https://www.dt.gob.cl",
          linkLabel: "Consultar Dirección del Trabajo",
        },
        {
          title: "Ley N° 21.561 (Jornada 40 horas)",
          detail: "Reducción gradual de la jornada ordinaria semanal (42 horas vigentes desde abril de 2026).",
          url: "https://www.bcn.cl/leychile",
          linkLabel: "Ver LeyChile",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/plantilla-aviso-empleo",
          title: "Plantilla de aviso por cargo",
          description: "Descarga el aviso completo en .txt o Word (.docx) listo para publicar.",
        },
        {
          href: "/herramientas/cuanto-ofrecer-sueldo",
          title: "¿Cuánto ofrecer?",
          description: "Consulta la mediana y rangos oficiales INE ESI por cargo y región.",
        },
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Estima el costo empresa total sumando SIS, AFC, Mutual y Reforma.",
        },
      ]}
      programbiCampaign="generador-descripcion-cargo"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <JdGeneratorTool cargos={serializedCargos} />
    </ToolPageShell>
  )
}

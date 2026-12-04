import { Jornada40hCalc } from "@/components/calculators/jornada-40h-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { calcularJornada40Horas, LABOR_PARAMS } from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora Ley 40 Horas Chile 2026"
const DESCRIPTION =
  "Revisa el calendario de la Ley 21.561 (40 horas) en Chile 2026: jornada máxima de 42 horas desde abril 2026 y reducción diaria."
const PATH = "/herramientas/calculadora-jornada-ley-40-horas"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const FAQS: FaqItem[] = [
  {
    question: "¿Cuántas horas semanales rigen en Chile desde abril de 2026?",
    answer:
      "Desde el 26 de abril de 2026 rige la segunda etapa de la Ley 21.561, con un máximo legal de 42 horas semanales ordinarias (baja desde 44 horas). El 26 de abril de 2028 bajará a 40 horas.",
  },
  {
    question: "¿La reducción de jornada implica rebaja de sueldo?",
    answer:
      "No. La Ley 21.561 prohíbe expresamente disminuir la remuneración de los trabajadores por efecto de la reducción de la jornada ordinaria.",
  },
  {
    question: "¿Cómo se aplica la reducción de horas si no hay acuerdo entre partes?",
    answer:
      "Si no existe acuerdo, el empleador debe efectuar la reducción proporcionalmente entre los distintos días de trabajo (por ejemplo, 24 minutos diarios menos en una semana de 5 días al bajar 2 horas).",
  },
  {
    question: "¿Se puede pactar jornada de 4 días de trabajo por 3 de descanso (4x3)?",
    answer:
      "Sí, cuando la empresa aplica las 40 horas semanales (incluso de manera anticipada), la ley permite pactar la distribución en 4 días laborales y 3 de descanso.",
  },
  {
    question: "¿Quiénes quedan excluidos del límite de jornada (Art. 22 inc. 2)?",
    answer:
      "La Ley 21.561 restringió el artículo 22 inciso 2 solo a gerentes, administradores, apoderados con facultades de administración y quienes trabajen sin fiscalización superior inmediata según la naturaleza de sus funciones.",
  },
  {
    question: "¿La hora de colación está incluida dentro de las 42 o 40 horas?",
    answer:
      "No, salvo pacto en contrario. El tiempo de colación (mínimo 30 minutos según Art. 34) no se imputa a la jornada ordinaria semanal.",
  },
]

export default function CalculadoraJornada40HorasPage() {
  const ej1 = calcularJornada40Horas({
    fechaReferencia: "2026-12-03",
    jornadaActual: 44,
  })

  const ej2 = calcularJornada40Horas({
    fechaReferencia: "2028-04-26",
    jornadaActual: 42,
  })

  const tableRows = LABOR_PARAMS.jornadaLey21561.map((t, idx) => [
    `Etapa ${idx + 1}`,
    t.desde,
    t.hasta ?? "Indefinido",
    `${t.horasSemanales} horas/semana`,
  ])

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora jornada Ley 40 horas"
      description="Verifica la jornada semanal máxima legal vigente en Chile en 2026 (Ley 21.561) y calcula cuántas horas o minutos diarios debes reducir."
      crumbLabel="Ley 40 Horas"
      paramsNote="42 horas vigentes desde el 26-04-2026"
      tableSection={{
        title: "Calendario oficial Ley 21.561 (40 Horas)",
        subtitle: "Implementación gradual de la jornada ordinaria máxima en Chile.",
        headers: ["Etapa", "Vigente desde", "Vigente hasta", "Jornada máxima"],
        rows: tableRows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Contrato de 44 horas en diciembre de 2026",
          description: `La jornada legal vigente es de ${ej1.jornadaLegalVigente} horas semanales. Debes reducir ${ej1.horasAReducir} horas semanales.`,
          resultLabel: `Reducción equivalente: ${ej1.reduccionDiariaMinutos} min/día (en 5 días)`,
        },
        {
          title: "Ejemplo 2: Transición final de 42 a 40 horas en abril de 2028",
          description: `A partir del 26 de abril de 2028 el máximo baja a ${ej2.jornadaLegalVigente} horas semanales.`,
          resultLabel: `Reducción adicional: ${ej2.horasAReducir} horas/semana (${ej2.reduccionDiariaMinutos} min/día)`,
        },
      ]}
      commonErrors={[
        {
          title: "Reducir el tiempo de colación para cumplir las 42 horas",
          description:
            "La reducción debe aplicarse sobre las horas efectivas de trabajo, no recortando el tiempo de descanso para colación.",
        },
        {
          title: "Seguir calculando horas extra con divisor 45 o 44 después de abril 2026",
          description:
            "Al bajar la jornada ordinaria a 42 horas, también debe actualizarse el divisor en la fórmula del valor de hora ordinaria y hora extra.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Ley N° 21.561 (Ley de 40 Horas)",
          detail: "Modifica el Código del Trabajo reduciendo gradualmente la jornada ordinaria de 45 a 44 (2024), 42 (2026) y 40 horas (2028).",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=1191554",
          linkLabel: "Ver Ley 21.561 en BCN",
        },
        {
          title: "Dirección del Trabajo (dt.gob.cl)",
          detail: "Dictámenes sobre aplicación proporcional de la reducción, bandas horarias para padres/madres y compensación de horas extra.",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Consultar DT",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-horas-extra",
          title: "Calculadora de horas extra",
          description: "Calcula el nuevo valor de tu hora extra con jornada de 42 o 40 horas.",
        },
        {
          href: "/herramientas/calculadora-sueldo-minimo",
          title: "Calculadora de sueldo mínimo",
          description: "Calcula el mínimo proporcional para jornadas parciales.",
        },
        {
          href: "/herramientas/comparador-ofertas-de-trabajo",
          title: "Comparador de ofertas de trabajo",
          description: "Compara ofertas de 40h vs 42h considerando valor hora real.",
        },
      ]}
      programbiCampaign="calculadora-ley-40-horas"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <Jornada40hCalc />
    </ToolPageShell>
  )
}

import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { VacacionesCalc } from "@/components/calculators/vacaciones-calc"
import {
  calcularVacacionesProporcionales,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Vacaciones proporcionales Chile 2026"
const DESCRIPTION =
  "Calcula tus días de vacaciones proporcionales y su monto en dinero en Chile 2026 según los artículos 67 y 73 del Código del Trabajo."
const PATH = "/herramientas/calculadora-vacaciones-proporcionales"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const REFERENCE_DAYS = [90, 180, 270, 365]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuántos días de vacaciones se acumulan por mes en Chile?",
    answer: `Con ${LABOR_PARAMS.diasVacacionesAnuales} días hábiles anuales (Art. 67 del Código del Trabajo), se acumulan 1,25 días hábiles por cada mes trabajado.`,
  },
  {
    question: "¿Por qué se suman sábados y domingos al pagar vacaciones en el finiquito?",
    answer:
      "La Dirección del Trabajo establece que el feriado proporcional debe pagarse considerando los días hábiles pendientes más los días inhábiles (sábados, domingos y festivos) que habría abarcado el descanso si se hubiera tomado desde el día siguiente al término.",
  },
  {
    question: "¿Se pueden compensar las vacaciones en dinero mientras sigue vigente el contrato?",
    answer:
      "No. El artículo 73 prohíbe compensar en dinero el feriado legal mientras la relación laboral esté vigente; solo se indemniza al terminar el contrato.",
  },
  {
    question: "¿Qué pasa si tengo más de dos períodos de vacaciones acumulados?",
    answer:
      "El artículo 70 establece que el feriado no puede acumularse por más de dos períodos consecutivos, pero al terminar la relación laboral el empleador igual debe pagar todos los días pendientes devengados.",
  },
  {
    question: "¿El día sábado se cuenta como hábil o inhábil para vacaciones?",
    answer:
      "Para efectos de feriado legal (Art. 69), el día sábado se considera siempre inhábil, incluso si la jornada laboral ordinaria se distribuye de lunes a sábado.",
  },
  {
    question: "¿Qué son los días de feriado progresivo?",
    answer:
      "Tras 10 años de trabajo (con uno o más empleadores), todo trabajador tiene derecho a 1 día hábil adicional de feriado por cada 3 nuevos años trabajados con el mismo empleador.",
  },
]

export default function CalculadoraVacacionesPage() {
  const rows = REFERENCE_DAYS.map((diasTrabajados) => {
    const result = calcularVacacionesProporcionales({
      sueldoBase: 1_000_000,
      diasTrabajados,
      diasTomados: 0,
    })
    return [
      `${diasTrabajados} días`,
      `${result.diasHabilesNetos} hábiles`,
      `${result.diasInhabilesEstimados} inhábiles`,
      `${result.diasTotalesIndemnizables} días`,
      formatClp(result.montoTotal),
    ]
  })

  const ej1 = calcularVacacionesProporcionales({
    sueldoBase: 1_200_000,
    diasTrabajados: 240,
    diasTomados: 3,
  })

  const ej2 = calcularVacacionesProporcionales({
    sueldoBase: 850_000,
    diasTrabajados: 150,
    diasTomados: 0,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de vacaciones proporcionales"
      description="Estima los días hábiles devengados, los días inhábiles asociados y el monto indemnizable de feriado proporcional en caso de término."
      crumbLabel="Vacaciones proporcionales"
      paramsNote="15 días hábiles anuales (Arts. 67 y 73)"
      tableSection={{
        title: "Tabla de referencia 2026 (sueldo $1.000.000, sin días tomados)",
        subtitle: "Incluye fines de semana inhábiles proyectados sobre los días hábiles devengados.",
        headers: ["Días trabajados", "Hábiles netos", "Inhábiles est.", "Totales a pagar", "Monto estimado"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: 240 días trabajados con 3 días ya tomados",
          description: `Sueldo ${formatClp(1_200_000)}. Quedan ${ej1.diasHabilesNetos} días hábiles netos más ${ej1.diasInhabilesEstimados} inhábiles (${ej1.diasTotalesIndemnizables} días totales).`,
          resultLabel: `Monto estimado: ${formatClp(ej1.montoTotal)}`,
        },
        {
          title: "Ejemplo 2: 150 días trabajados sin vacaciones tomadas",
          description: `Sueldo ${formatClp(850_000)}. Devenga ${ej2.diasHabilesNetos} días hábiles netos y ${ej2.diasInhabilesEstimados} inhábiles.`,
          resultLabel: `Monto estimado: ${formatClp(ej2.montoTotal)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Contar el sábado como día hábil de vacaciones",
          description:
            "Por disposición expresa del artículo 69 del Código del Trabajo, el sábado es inhábil para el cómputo del feriado.",
        },
        {
          title: "Dividir el sueldo por 22 en vez de 30 para calcular el valor diario",
          description:
            "Como el feriado indemnizable incluye días hábiles e inhábiles (corridos), cada día se valoriza dividiendo la remuneración mensual por 30.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Código del Trabajo, Arts. 67, 68, 69 y 73",
          detail: "Regula el feriado anual de 15 días hábiles, feriado progresivo, sábado inhábil e indemnización proporcional.",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
          linkLabel: "Ver Código del Trabajo en BCN",
        },
        {
          title: "Dirección del Trabajo (dt.gob.cl)",
          detail: "Doctrina vigente sobre proyección de días hábiles e inhábiles desde el día siguiente al término.",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Consultar DT",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-finiquito",
          title: "Calculadora de finiquito",
          description: "Calcula tu finiquito completo con años de servicio y feriado.",
        },
        {
          href: "/herramientas/calculadora-indemnizacion-anos-de-servicio",
          title: "Indemnización años de servicio",
          description: "Estima indemnización con topes de 11 años y 90 UF.",
        },
        {
          href: "/herramientas/calculadora-horas-extra",
          title: "Calculadora de horas extra",
          description: "Calcula el valor de tus horas extraordinarias al 50% y 100%.",
        },
      ]}
      programbiCampaign="calculadora-vacaciones"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <VacacionesCalc />
    </ToolPageShell>
  )
}

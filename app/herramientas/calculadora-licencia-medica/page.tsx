import { LicenciaMedicaCalc } from "@/components/calculators/licencia-medica-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { calcularLicenciaMedica, formatClp } from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora licencia médica Chile 2026"
const DESCRIPTION =
  "Estima el pago de tu licencia médica (Subsidio por Incapacidad Laboral SIL) en Chile 2026 según días de reposo, carencia de 3 días y rentas previas."
const PATH = "/herramientas/calculadora-licencia-medica"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const DIAS_REF = [3, 5, 10, 11, 15, 30]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuándo se descuentan los primeros 3 días de licencia médica?",
    answer:
      "En licencias médicas de enfermedad o accidente común de 10 días o menos, los primeros 3 días son de carencia y no se pagan (salvo que la empresa tenga un convenio colectivo distinto). Si la licencia es de 11 días o más, se pagan todos los días desde el día 1.",
  },
  {
    question: "¿Qué ocurre si me dan dos licencias seguidas que suman 11 días?",
    answer:
      "Si son continuas (sin interrupción entre ellas) y por el mismo diagnóstico médico, SUSESO establece que deben sumarse como una sola licencia; si el total alcanza 11 días o más, se pagan también los 3 días iniciales.",
  },
  {
    question: "¿Cómo se calcula la base del Subsidio por Incapacidad Laboral (SIL)?",
    answer:
      "Se promedian las remuneraciones netas (imponible menos cotizaciones e impuestos) de los 3 meses calendario anteriores más próximos al inicio de la licencia, y se divide por 90 para obtener el valor diario.",
  },
  {
    question: "¿Qué requisitos de cotizaciones exige la ley para recibir el subsidio?",
    answer:
      "Para trabajadores dependientes se exige tener al menos 6 meses de afiliación previsional y 3 meses (90 días) de cotizaciones dentro de los 6 meses anteriores a la licencia.",
  },
  {
    question: "¿Las licencias maternales o de accidente laboral tienen 3 días de carencia?",
    answer:
      "No. Las licencias maternales (pre y postnatal) y las cubiertas por la Ley 16.744 de accidentes del trabajo o enfermedades profesionales se pagan desde el primer día sin carencia.",
  },
  {
    question: "¿Quién paga mis cotizaciones de AFP y salud mientras estoy con licencia?",
    answer:
      "La entidad pagadora del subsidio (Fonasa/Caja de Compensación o Isapre) entera las cotizaciones previsionales y de salud sobre la base imponible del subsidio durante los días de reposo.",
  },
]

export default function CalculadoraLicenciaMedicaPage() {
  const rows = DIAS_REF.map((dias) => {
    const r = calcularLicenciaMedica({
      diasLicencia: dias,
      sueldoLiquidoMes1: 900_000,
      sueldoLiquidoMes2: 900_000,
      sueldoLiquidoMes3: 900_000,
    })
    return [
      `${dias} días`,
      `${r.diasCarencia} días`,
      `${r.diasPagados} días`,
      formatClp(r.baseDiariaSubsidio),
      formatClp(r.subsidioEstimado),
    ]
  })

  const ej1 = calcularLicenciaMedica({
    diasLicencia: 7,
    sueldoLiquidoMes1: 960_000,
    sueldoLiquidoMes2: 960_000,
    sueldoLiquidoMes3: 960_000,
  })

  const ej2 = calcularLicenciaMedica({
    diasLicencia: 14,
    sueldoLiquidoMes1: 960_000,
    sueldoLiquidoMes2: 960_000,
    sueldoLiquidoMes3: 960_000,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de licencia médica (SIL)"
      description="Estima el monto referencial del Subsidio por Incapacidad Laboral en Chile 2026 según días de reposo, regla de carencia y promedio de 3 meses."
      crumbLabel="Licencia médica"
      paramsNote="Reglas generales SUSESO / ChileAtiende"
      tableSection={{
        title: "Tabla referencial SIL 2026 (promedio líquido previo de $900.000)",
        subtitle: "Compara el impacto de los 3 días de carencia entre licencias de 10 días o menos y de 11 días o más.",
        headers: ["Días licencia", "Carencia", "Días pagados", "Valor diario", "Subsidio estimado"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Licencia de 7 días con promedio líquido $960.000",
          description: `Por durar 10 días o menos, aplica carencia de 3 días y se pagan ${ej1.diasPagados} días a ${formatClp(ej1.baseDiariaSubsidio)}/día.`,
          resultLabel: `Subsidio estimado: ${formatClp(ej1.subsidioEstimado)}`,
        },
        {
          title: "Ejemplo 2: Licencia de 14 días con el mismo promedio ($960.000)",
          description: `Al superar los 10 días, no hay carencia y se pagan los ${ej2.diasPagados} días completos.`,
          resultLabel: `Subsidio estimado: ${formatClp(ej2.subsidioEstimado)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Incluir bonos esporádicos o asignaciones no imponibles en la base",
          description:
            "Para el SIL solo se consideran las remuneraciones netas imponibles regulares (se excluyen gratificaciones anuales esporádicas, aguinaldos y colación/movilización).",
        },
        {
          title: "Asumir que una licencia de 10 días paga los 10 días",
          description:
            "El salto ocurre recién a partir del día 11: las licencias de 1 a 10 días siempre descuentan 3 días de carencia en el régimen común.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "D.F.L. N° 44 de 1978 (Subsidios por Incapacidad Laboral)",
          detail: "Establece el cálculo del subsidio diario sobre los 3 meses anteriores y la regla de 3 días de carencia.",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=4641",
          linkLabel: "Ver D.F.L. 44 en BCN",
        },
        {
          title: "SUSESO / ChileAtiende",
          detail: "Criterios de continuidad de licencias, requisitos de cotización y cálculo de SIL.",
          url: "https://www.suseso.cl/606/w3-propertyvalue-725.html",
          linkLabel: "Consultar SUSESO",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Verifica tu renta líquida mensual habitual antes de la licencia.",
        },
        {
          href: "/herramientas/calculadora-sueldo-minimo",
          title: "Calculadora de sueldo mínimo",
          description: "Revisa el Ingreso Mínimo Mensual vigente en 2026.",
        },
        {
          href: "/herramientas/calculadora-vacaciones-proporcionales",
          title: "Vacaciones proporcionales",
          description: "Calcula los días hábiles de feriado devengados.",
        },
      ]}
      programbiCampaign="calculadora-licencia-medica"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <LicenciaMedicaCalc />
    </ToolPageShell>
  )
}

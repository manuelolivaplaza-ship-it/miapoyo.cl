import { SueldoMinimoCalc } from "@/components/calculators/sueldo-minimo-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularSueldoMinimo,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { getCurrentJornadaHours } from "@/lib/calculators/params"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora sueldo mínimo Chile 2026"
const DESCRIPTION =
  "Calcula el sueldo mínimo proporcional 2026 en Chile por horas semanales (jornada parcial o 42h) y su monto líquido aproximado tras descuentos."
const PATH = "/herramientas/calculadora-sueldo-minimo"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const JORNADA_COMPLETA = getCurrentJornadaHours("2026-12-03")
const HORAS_REF = [15, 20, 30, 36, JORNADA_COMPLETA]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuál es el Ingreso Mínimo Mensual vigente en Chile en 2026?",
    answer: `Para trabajadores mayores de 18 y menores de 65 años, el Ingreso Mínimo Mensual vigente es de ${formatClp(LABOR_PARAMS.imm)} brutos. Para menores de 18 y mayores de 65 años es de ${formatClp(LABOR_PARAMS.ingresoMinimoMenor18Mayor65Clp)}.`,
  },
  {
    question: "¿Cómo se calcula el sueldo mínimo para jornada parcial (part-time)?",
    answer: `Se calcula de forma proporcional a la jornada ordinaria máxima vigente (${JORNADA_COMPLETA} horas semanales en 2026). Por ejemplo, 20 horas equivalen a 20/${JORNADA_COMPLETA} del Ingreso Mínimo Mensual.`,
  },
  {
    question: "¿Cuánto queda líquido del sueldo mínimo en 2026?",
    answer:
      "Depende de tu AFP y tipo de contrato. Sin gratificación adicional, en AFP Uno y Fonasa 7% con contrato indefinido, los descuentos suman cerca de 18,06%.",
  },
  {
    question: "¿La gratificación legal Art. 50 puede incluirse dentro del sueldo mínimo?",
    answer:
      "No. El sueldo base por jornada ordinaria completa no puede ser inferior al Ingreso Mínimo Mensual; la gratificación legal, colación y movilización se pagan aparte o sobre el mínimo.",
  },
  {
    question: "¿El sueldo mínimo paga Impuesto Único?",
    answer:
      "No. El Ingreso Mínimo Mensual está muy por debajo del tramo exento de 13,5 UTM del Impuesto Único de Segunda Categoría.",
  },
  {
    question: "¿Qué pasa con el valor de la hora mínima cuando baja la jornada a 42 o 40 horas?",
    answer:
      "Al mantenerse el sueldo mínimo mensual y reducirse las horas semanales de la jornada ordinaria máxima, el valor mínimo por hora trabajada aumenta proporcionalmente.",
  },
]

export default function CalculadoraSueldoMinimoPage() {
  const rows = HORAS_REF.map((horas) => {
    const r = calcularSueldoMinimo({
      jornadaHoras: horas,
      jornadaCompletaHoras: JORNADA_COMPLETA,
      tramoEdad: "general",
      afpId: "uno",
      healthSystem: "fonasa",
      contractType: "indefinido",
    })
    return [
      `${horas} h/semana`,
      `${(r.proporcion * 100).toFixed(1).replace(".", ",")}%`,
      formatClp(r.brutoMinimoProporcional),
      formatClp(r.liquidacion.totalDescuentos),
      formatClp(r.liquidacion.sueldoLiquido),
    ]
  })

  const ej1 = calcularSueldoMinimo({
    jornadaHoras: JORNADA_COMPLETA,
    jornadaCompletaHoras: JORNADA_COMPLETA,
    tramoEdad: "general",
    afpId: "uno",
    healthSystem: "fonasa",
    contractType: "indefinido",
  })

  const ej2 = calcularSueldoMinimo({
    jornadaHoras: 30,
    jornadaCompletaHoras: JORNADA_COMPLETA,
    tramoEdad: "general",
    afpId: "modelo",
    healthSystem: "fonasa",
    contractType: "indefinido",
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de sueldo mínimo 2026"
      description="Calcula el sueldo mínimo proporcional según horas semanales pactadas, tramo etario y líquido aproximado tras AFP, Fonasa y AFC."
      crumbLabel="Sueldo mínimo"
      paramsNote={`IMM ${formatClp(LABOR_PARAMS.imm)} / ${JORNADA_COMPLETA}h`}
      tableSection={{
        title: `Tabla de sueldo mínimo proporcional 2026 (jornada completa ${JORNADA_COMPLETA}h, AFP Uno, Fonasa)`,
        subtitle: "Incluye descuentos legales estimados para contrato indefinido.",
        headers: ["Jornada", "Proporción", "Bruto mínimo", "Descuentos", "Líquido aprox."],
        rows,
      }}
      examples={[
        {
          title: `Ejemplo 1: Jornada completa (${JORNADA_COMPLETA}h) en AFP Uno`,
          description: `Sueldo base bruto de ${formatClp(ej1.brutoMinimoProporcional)} menos ${formatClp(ej1.liquidacion.totalDescuentos)} en cotizaciones.`,
          resultLabel: `Líquido aproximado: ${formatClp(ej1.liquidacion.sueldoLiquido)}`,
        },
        {
          title: "Ejemplo 2: Jornada parcial de 30 horas semanales",
          description: `Proporción de 30/${JORNADA_COMPLETA} equivale a ${formatClp(ej2.brutoMinimoProporcional)} brutos en AFP Modelo.`,
          resultLabel: `Líquido aproximado: ${formatClp(ej2.liquidacion.sueldoLiquido)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Calcular la jornada parcial dividiendo por 45 horas",
          description: `Con la Ley 21.561, la jornada ordinaria máxima vigente es de ${JORNADA_COMPLETA} horas semanales en 2026, no 45 horas.`,
        },
        {
          title: "Rellenar el sueldo mínimo con bonos de colación o movilización",
          description:
            "Las asignaciones no imponibles no forman parte del sueldo base; el mínimo legal debe cubrirse con remuneración imponible.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Ley N° 21.751 (Ingreso Mínimo Mensual)",
          detail: `Fija el Ingreso Mínimo Mensual en ${formatClp(LABOR_PARAMS.imm)} para trabajadores entre 18 y 65 años.`,
          url: "https://www.bcn.cl/leychile",
          linkLabel: "Buscar en Ley Chile (BCN)",
        },
        {
          title: "Código del Trabajo, Art. 44 y Art. 40 bis A",
          detail: "Establece la proporcionalidad de la remuneración mínima en contratos a tiempo parcial.",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Dirección del Trabajo",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Calcula descuentos exactos con Isapre, AFP o gratificación.",
        },
        {
          href: "/herramientas/calculadora-jornada-ley-40-horas",
          title: "Calculadora Ley 40 horas",
          description: "Revisa la jornada máxima vigente y su reducción progresiva.",
        },
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Calcula cuánto cuesta contratar un sueldo mínimo para la empresa.",
        },
      ]}
      programbiCampaign="calculadora-sueldo-minimo"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <SueldoMinimoCalc />
    </ToolPageShell>
  )
}

import { GratificacionCalc } from "@/components/calculators/gratificacion-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularGratificacion,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora de gratificación Chile 2026"
const DESCRIPTION =
  "Calcula tu gratificación legal en Chile 2026 bajo Art. 50 (25% con tope 4,75 IMM) o Art. 47 (30% de utilidades líquidas)."
const PATH = "/herramientas/calculadora-gratificacion"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const REFERENCE_SUELDOS = [539_000, 700_000, 853_417, 1_200_000, 1_800_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuál es el tope mensual de la gratificación Art. 50 en 2026?",
    answer: `Con un Ingreso Mínimo Mensual de ${formatClp(LABOR_PARAMS.imm)}, el tope anual de ${LABOR_PARAMS.gratificacionTopeImmFactor} IMM equivale a ${formatClp(Math.round(LABOR_PARAMS.imm * LABOR_PARAMS.gratificacionTopeImmFactor))}, es decir, ${formatClp(Math.round((LABOR_PARAMS.imm * LABOR_PARAMS.gratificacionTopeImmFactor) / 12))} mensuales.`,
  },
  {
    question: "¿Cuál es la diferencia entre Art. 47 y Art. 50?",
    answer:
      "Bajo el Art. 47, la empresa reparte el 30% de sus utilidades líquidas en proporción a lo devengado por cada trabajador. Bajo el Art. 50, el empleador paga el 25% de lo devengado con tope de 4,75 IMM anuales, sin importar el monto exacto de utilidades.",
  },
  {
    question: "¿La gratificación legal es imponible?",
    answer:
      "Sí. La gratificación legal forma parte de la remuneración imponible y está afecta a cotizaciones previsionales y de salud e Impuesto Único.",
  },
  {
    question: "¿Quién elige si pagar bajo el Art. 47 o el Art. 50?",
    answer:
      "La elección corresponde al empleador, salvo que el contrato individual o colectivo pacte expresamente una modalidad garantizada (habitualmente el Art. 50 mensualizado).",
  },
  {
    question: "¿Si trabajé menos de un año igual recibo gratificación?",
    answer:
      "Sí. Si la empresa tuvo utilidades o pactó gratificación garantizada, corresponde el pago proporcional a los meses trabajados en el ejercicio.",
  },
  {
    question: "¿El tope de 4,75 IMM cambia cuando sube el sueldo mínimo?",
    answer:
      "Sí. Como el tope está fijado en Ingresos Mínimos Mensuales, cada alza del IMM reajusta automáticamente el tope máximo mensual y anual de la gratificación Art. 50.",
  },
]

export default function CalculadoraGratificacionPage() {
  const rows = REFERENCE_SUELDOS.map((sueldoBaseMensual) => {
    const result = calcularGratificacion({
      sueldoBaseMensual,
      mesesTrabajados: 12,
      modalidad: "art50",
    })
    return [
      formatClp(sueldoBaseMensual),
      result.topeAplicado ? "Tope 4,75 IMM" : "25% directo",
      formatClp(result.montoMensual),
      formatClp(result.totalPeriodo),
    ]
  })

  const ej1 = calcularGratificacion({
    sueldoBaseMensual: 1_000_000,
    mesesTrabajados: 12,
    modalidad: "art50",
  })

  const ej2 = calcularGratificacion({
    sueldoBaseMensual: 650_000,
    mesesTrabajados: 12,
    modalidad: "art50",
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de gratificación legal"
      description="Compara y calcula la gratificación legal garantizada del Art. 50 (25% con tope 4,75 IMM) y el reparto del 30% de utilidades del Art. 47."
      crumbLabel="Calculadora de gratificación"
      paramsNote={`Tope ${LABOR_PARAMS.gratificacionTopeImmFactor} IMM = ${formatClp(ej1.topeMensualArt50)}/mes`}
      tableSection={{
        title: `Tabla de referencia Art. 50 en 2026 (IMM ${formatClp(LABOR_PARAMS.imm)})`,
        subtitle: `Tope mensual de ${formatClp(ej1.topeMensualArt50)} (${formatClp(ej1.topeAnualArt50)} anuales).`,
        headers: ["Sueldo base", "Regla aplicada", "Gratificación mensual", "Total anual (12m)"],
        rows,
      }}
      examples={[
        {
          title: `Ejemplo 1: Sueldo base ${formatClp(1_000_000)} (aplica tope)`,
          description: `El 25% sería ${formatClp(250_000)}, pero aplica el tope legal de 4,75 IMM dividido en 12 meses.`,
          resultLabel: `Gratificación mensual: ${formatClp(ej1.montoMensual)}`,
        },
        {
          title: `Ejemplo 2: Sueldo base ${formatClp(650_000)} (25% directo)`,
          description: `El 25% no alcanza el tope mensual de ${formatClp(ej2.topeMensualArt50)}, por lo que recibe el 25% íntegro.`,
          resultLabel: `Gratificación mensual: ${formatClp(ej2.montoMensual)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Usar el sueldo mínimo antiguo para calcular el tope de 4,75 IMM",
          description: `El tope se recalcula con el IMM vigente (${formatClp(LABOR_PARAMS.imm)} en 2026), no con valores de años anteriores.`,
        },
        {
          title: "Sumar la gratificación dos veces cuando el contrato ya es bruto total",
          description:
            "Si tu contrato pacta una remuneración bruta única con gratificación incluida, no debes sumar otro 25% adicional.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Código del Trabajo, Arts. 47, 48, 49 y 50",
          detail: "Establece las dos modalidades de gratificación legal (30% de utilidades líquidas o 25% con tope de 4,75 IMM).",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
          linkLabel: "Ver Código del Trabajo en BCN",
        },
        {
          title: "Dirección del Trabajo (dt.gob.cl)",
          detail: "Dictámenes sobre gratificación mensual garantizada, proporcionalidad y actualización por alza del IMM.",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Consultar DT",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Incluye gratificación Art. 50 para ver tu líquido final.",
        },
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Calcula el costo total de sueldo base + gratificación + aportes.",
        },
        {
          href: "/herramientas/calculadora-finiquito",
          title: "Calculadora de finiquito",
          description: "Incluye gratificación proporcional pendiente al término.",
        },
      ]}
      programbiCampaign="calculadora-gratificacion"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <GratificacionCalc />
    </ToolPageShell>
  )
}

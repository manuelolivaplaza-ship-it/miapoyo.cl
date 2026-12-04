import { CostoEmpleadorCalc } from "@/components/calculators/costo-empleador-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularCostoEmpleador,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora costo empleador Chile 2026"
const DESCRIPTION =
  "Calcula el costo total empresa por trabajador en Chile 2026: sueldo bruto, SIS, AFC empleador, Mutual base y adicional y Reforma Previsional."
const PATH = "/herramientas/calculadora-costo-empleador"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const SUELDOS_REF = [539_000, 800_000, 1_200_000, 1_800_000, 2_500_000, 3_500_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Qué aportes legales paga el empleador sobre el sueldo bruto en 2026?",
    answer: `El empleador paga el Seguro de Invalidez y Sobrevivencia (SIS ${LABOR_PARAMS.sisEmpleadorPct}%), Seguro de Cesantía (${LABOR_PARAMS.afcEmpleadorIndefinidoPct}% en indefinido o ${LABOR_PARAMS.afcEmpleadorPlazoFijoPct}% en plazo fijo), Mutual de Seguridad (base ${LABOR_PARAMS.mutualBasePct}% más tasa adicional según riesgo) y la cotización patronal de la Reforma Previsional (${LABOR_PARAMS.cotizacionEmpleadorReformaPct}%).`,
  },
  {
    question: "¿Cuál es la diferencia de costo empleador entre contrato indefinido y plazo fijo?",
    answer: `En contrato indefinido el empleador aporta ${LABOR_PARAMS.afcEmpleadorIndefinidoPct}% de AFC (y el trabajador 0,6%), mientras que en plazo fijo el empleador asume el ${LABOR_PARAMS.afcEmpleadorPlazoFijoPct}% completo.`,
  },
  {
    question: "¿Los aportes del empleador también tienen tope imponible?",
    answer: `Sí. SIS, Mutual y Reforma Previsional tienen tope de ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF, mientras que la AFC patronal tiene tope de ${LABOR_PARAMS.topeImponibleAfcUf} UF.`,
  },
  {
    question: "¿Cómo influye la cotización adicional de la Mutual (Ley 16.744)?",
    answer:
      "Todas las empresas pagan la tasa básica de 0,93%, pero según la actividad económica y siniestralidad pueden pagar una tasa adicional diferenciada (entre 0% y 3,4% o más).",
  },
  {
    question: "¿Las asignaciones de colación y movilización pagan aportes patronales?",
    answer:
      "No. Cuando son razonables y no imponibles, se suman directamente al costo total mensual sin generar SIS, AFC ni Mutual.",
  },
  {
    question: "¿Debe considerarse la provisión de vacaciones o indemnización en el presupuesto?",
    answer:
      "Para flujos mensuales directos se consideran las imposiciones patronales; para presupuesto contable anual muchas empresas provisionan además 1/12 por feriado y eventual finiquito.",
  },
]

export default function CalculadoraCostoEmpleadorPage() {
  const rows = SUELDOS_REF.map((sueldoBase) => {
    const r = calcularCostoEmpleador({
      sueldoBase,
      incluirGratificacionArt50: true,
      contractType: "indefinido",
      mutualAdicionalPct: 0,
    })
    return [
      formatClp(sueldoBase),
      formatClp(r.sueldoBruto),
      formatClp(r.totalAportesEmpleador),
      `${r.sobrecostoPct}%`,
      formatClp(r.costoTotalMensual),
    ]
  })

  const ej1 = calcularCostoEmpleador({
    sueldoBase: 1_200_000,
    incluirGratificacionArt50: true,
    contractType: "indefinido",
    mutualAdicionalPct: 0,
  })

  const ej2 = calcularCostoEmpleador({
    sueldoBase: 900_000,
    incluirGratificacionArt50: false,
    contractType: "plazo-fijo",
    mutualAdicionalPct: 0.85,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de costo empleador"
      description="Estima cuánto le cuesta mensualmente a una empresa contratar a un trabajador en Chile 2026 incluyendo SIS, AFC, Mutual y Reforma Previsional."
      crumbLabel="Costo empleador"
      paramsNote={`SIS ${LABOR_PARAMS.sisEmpleadorPct}% · Mutual base ${LABOR_PARAMS.mutualBasePct}% · Reforma ${LABOR_PARAMS.cotizacionEmpleadorReformaPct}%`}
      tableSection={{
        title: "Tabla de costo empresa 2026 (indefinido, con gratificación Art. 50, Mutual base)",
        subtitle: `Topes imponibles ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF y ${LABOR_PARAMS.topeImponibleAfcUf} UF.`,
        headers: ["Sueldo base", "Bruto con grat.", "Aportes empleador", "Sobrecosto", "Costo total mes"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Sueldo base $1.200.000 + Art. 50 (indefinido)",
          description: `Con gratificación topada (${formatClp(ej1.gratificacionArt50)}), el bruto es ${formatClp(ej1.sueldoBruto)} y los aportes patronales suman ${formatClp(ej1.totalAportesEmpleador)}.`,
          resultLabel: `Costo total empresa: ${formatClp(ej1.costoTotalMensual)}/mes`,
        },
        {
          title: "Ejemplo 2: Plazo fijo $900.000 con Mutual adicional 0,85%",
          description: `Aporta 3,0% de AFC patronal y 1,78% de Mutual total. Aportes patronales de ${formatClp(ej2.totalAportesEmpleador)}.`,
          resultLabel: `Costo total empresa: ${formatClp(ej2.costoTotalMensual)}/mes`,
        },
      ]}
      commonErrors={[
        {
          title: "Confundir costo empleador con sueldo bruto",
          description:
            "El sueldo bruto es la base contractual antes de descuentos del trabajador; encima de ese bruto la empresa debe sumar SIS, AFC, Mutual y Reforma.",
        },
        {
          title: "Olvidar la tasa adicional de Mutual por actividad económica",
          description:
            "Sectores como construcción, transporte o manufactura suelen tener cotización adicional sobre el 0,93% básico.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Superintendencia de Pensiones (SP)",
          detail: `Tasa SIS empleador (${LABOR_PARAMS.sisEmpleadorPct}%), cotización patronal Reforma Previsional (${LABOR_PARAMS.cotizacionEmpleadorReformaPct}%) y topes imponibles.`,
          url: "https://www.spensiones.cl",
          linkLabel: "Ver spensiones.cl",
        },
        {
          title: "Ley N° 16.744 (Mutualidades)",
          detail: `Seguro social contra accidentes del trabajo y enfermedades profesionales (cotización básica ${LABOR_PARAMS.mutualBasePct}%).`,
          url: "https://www.suseso.cl",
          linkLabel: "Consultar SUSESO",
        },
        {
          title: "AFC Chile",
          detail: `Aporte empleador de ${LABOR_PARAMS.afcEmpleadorIndefinidoPct}% (indefinido) y ${LABOR_PARAMS.afcEmpleadorPlazoFijoPct}% (plazo fijo).`,
          url: "https://www.afc.cl",
          linkLabel: "Ver afc.cl",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Revisa cuánto recibe líquido el trabajador por ese mismo bruto.",
        },
        {
          href: "/herramientas/calculadora-gratificacion",
          title: "Calculadora de gratificación legal",
          description: "Compara Art. 50 vs reparto de utilidades del Art. 47.",
        },
        {
          href: "/herramientas/calculadora-sueldo-minimo",
          title: "Calculadora de sueldo mínimo",
          description: "Revisa el mínimo legal vigente y jornadas parciales.",
        },
      ]}
      programbiCampaign="calculadora-costo-empleador"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <CostoEmpleadorCalc />
    </ToolPageShell>
  )
}

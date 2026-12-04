import { IndemnizacionCalc } from "@/components/calculators/indemnizacion-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularIndemnizacionAnosServicio,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Indemnización años de servicio Chile 2026"
const DESCRIPTION =
  "Calcula tu indemnización por años de servicio en Chile 2026: tope de 11 años y 90 UF, aviso previo y recargos del Art. 168."
const PATH = "/herramientas/calculadora-indemnizacion-anos-de-servicio"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const SCENARIOS = [2, 4, 6, 9, 11, 14]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuándo corresponde indemnización por años de servicio?",
    answer:
      "Corresponde cuando el contrato termina por necesidades de la empresa (Art. 161 inc. 1) o desahucio del empleador (Art. 161 inc. 2 / Art. 163), siempre que el contrato haya durado un año o más.",
  },
  {
    question: "¿Cómo se aplica la regla de los 6 meses adicionales?",
    answer:
      "Si llevas al menos 1 año de servicio y tienes una fracción superior a 6 meses (por ejemplo, 3 años y 7 meses), se aproxima al año siguiente (4 años), respetando siempre el tope de 11 años.",
  },
  {
    question: "¿Qué contratos no tienen el tope de 11 años?",
    answer:
      "Los trabajadores contratados antes del 14 de agosto de 1981 no están afectos al límite máximo de 11 años del artículo 163 del Código del Trabajo.",
  },
  {
    question: "¿Qué incluye la última remuneración mensual del Art. 172?",
    answer:
      "Incluye el sueldo base, gratificación mensual, comisiones y bonos regulares imponibles, con exclusión de horas extra, asignaciones de colación/movilización y beneficios esporádicos, con tope de 90 UF.",
  },
  {
    question: "¿Qué son los recargos del artículo 168?",
    answer:
      "Si un tribunal declara que el despido fue injustificado, indebido o improcedente, puede ordenar un recargo sobre la indemnización por años de servicio: 30% (Art. 161 improcedente), 50% (Art. 159 o sin causal) u 80% (Art. 160 carente de motivo plausible).",
  },
  {
    question: "¿La indemnización por años de servicio paga impuestos o AFP?",
    answer:
      "No. La indemnización legal por años de servicio y la sustitutiva de aviso previo hasta los topes legales no son imponibles ni tributables.",
  },
]

export default function CalculadoraIndemnizacionPage() {
  const rows = SCENARIOS.map((anios) => {
    const r = calcularIndemnizacionAnosServicio({
      sueldoBase: 1_400_000,
      aniosServicio: anios,
      mesesAdicionales: 0,
      causal: "art_161_necesidades",
      avisoPrevioDado: false,
    })
    return [
      `${anios} años`,
      `${r.aniosComputables} años`,
      formatClp(r.montoAnosServicio),
      formatClp(r.montoAvisoPrevio),
      formatClp(r.totalSinRecargo),
    ]
  })

  const ej1 = calcularIndemnizacionAnosServicio({
    sueldoBase: 1_300_000,
    aniosServicio: 4,
    mesesAdicionales: 8,
    causal: "art_161_necesidades",
    avisoPrevioDado: false,
  })

  const ej2 = calcularIndemnizacionAnosServicio({
    sueldoBase: 4_200_000,
    aniosServicio: 13,
    mesesAdicionales: 0,
    causal: "art_161_necesidades",
    avisoPrevioDado: true,
    recargoArt168Pct: 30,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Indemnización por años de servicio"
      description="Estima tu indemnización legal en Chile 2026 aplicando el tope de 11 años, el límite de 90 UF (Art. 172), aviso previo y recargos del Art. 168."
      crumbLabel="Indemnización años de servicio"
      paramsNote={`Tope ${LABOR_PARAMS.topeAniosServicio} años y ${LABOR_PARAMS.topeIndemnizacionUf} UF`}
      tableSection={{
        title: "Tabla de referencia 2026 (sueldo Art. 172 de $1.400.000 sin aviso previo)",
        subtitle: `Tope mensual de ${LABOR_PARAMS.topeIndemnizacionUf} UF equivalente a ${formatClp(Math.round(LABOR_PARAMS.topeIndemnizacionUf * LABOR_PARAMS.defaultUf))}.`,
        headers: ["Antigüedad", "Años computables", "Años de servicio", "Aviso previo", "Total indemnización"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: 4 años y 8 meses con Art. 161 sin aviso previo",
          description: `Por superar 6 meses adicionales, computa ${ej1.aniosComputables} años sobre ${formatClp(ej1.sueldoBaseCalculo)} más 1 mes de aviso previo.`,
          resultLabel: `Total sin recargo: ${formatClp(ej1.totalSinRecargo)}`,
        },
        {
          title: "Ejemplo 2: 13 años y sueldo $4.200.000 (aplica doble tope)",
          description: `Aplica tope de ${LABOR_PARAMS.topeAniosServicio} años y tope de ${formatClp(ej2.topeSueldoClp)} (90 UF). Con eventual recargo 30% suma ${formatClp(ej2.montoRecargoArt168)}.`,
          resultLabel: `Base: ${formatClp(ej2.totalSinRecargo)} (con 30%: ${formatClp(ej2.totalConRecargo)})`,
        },
      ]}
      commonErrors={[
        {
          title: "Olvidar el tope de 90 UF en sueldos altos",
          description:
            "Aunque tu sueldo supere los $3.600.000, la indemnización legal por años de servicio y aviso previo se calcula con tope en 90 UF mensuales.",
        },
        {
          title: "Aplicar la regla de 6 meses antes de cumplir 1 año",
          description:
            "Si trabajaste 8 meses y te despiden por Art. 161, no corresponde indemnización por años de servicio (requiere mínimo 1 año), aunque sí aviso previo y vacaciones.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Código del Trabajo, Art. 163",
          detail: `Indemnización de 30 días de la última remuneración por cada año de servicio y fracción superior a 6 meses, con tope de ${LABOR_PARAMS.topeAniosServicio} años.`,
          url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
          linkLabel: "Ver Código del Trabajo en BCN",
        },
        {
          title: "Código del Trabajo, Art. 172",
          detail: `Tope de ${LABOR_PARAMS.topeIndemnizacionUf} UF para la base de cálculo de indemnizaciones.`,
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Dirección del Trabajo",
        },
        {
          title: "Código del Trabajo, Art. 168",
          detail: "Recargos legales del 30%, 50% y 80% cuando el despido es declarado injustificado o indebido por un tribunal.",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-finiquito",
          title: "Calculadora de finiquito completo",
          description: "Incluye además vacaciones proporcionales y gratificación pendiente.",
        },
        {
          href: "/herramientas/calculadora-seguro-de-cesantia",
          title: "Simulador de Seguro de Cesantía",
          description: "Revisa tus giros mensuales de AFC tras el término del contrato.",
        },
        {
          href: "/herramientas/calculadora-vacaciones-proporcionales",
          title: "Vacaciones proporcionales",
          description: "Calcula los días hábiles e inhábiles de feriado pendiente.",
        },
      ]}
      programbiCampaign="calculadora-indemnizacion"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <IndemnizacionCalc />
    </ToolPageShell>
  )
}

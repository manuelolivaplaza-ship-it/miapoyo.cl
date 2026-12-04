import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { SueldoLiquidoCalculator } from "@/components/tools/sueldo-liquido-calculator"
import {
  calculateSueldoLiquido,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora de sueldo líquido Chile 2026"
const DESCRIPTION =
  "Calcula tu sueldo líquido o bruto en Chile 2026: descuentos de AFP, Fonasa o Isapre, AFC (135,2 UF) e Impuesto Único SII."
const PATH = "/herramientas/calculadora-sueldo-liquido"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const REFERENCE_BRUTOS = [539_000, 800_000, 1_200_000, 1_800_000, 2_500_000, 3_500_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuáles son los topes imponibles vigentes en Chile en 2026?",
    answer: `Para AFP y Salud (Fonasa o Isapre), el tope imponible es de ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF. Para el Seguro de Cesantía (AFC), el tope imponible es de ${LABOR_PARAMS.topeImponibleAfcUf} UF.`,
  },
  {
    question: "¿Cómo paso de sueldo líquido deseado a sueldo bruto?",
    answer:
      "Usa la pestaña Líquido a bruto en la calculadora o la herramienta dedicada de sueldo bruto. El cálculo invierte AFP, salud, AFC e Impuesto Único SII.",
  },
  {
    question: "¿La gratificación legal Art. 50 se suma al sueldo base?",
    answer:
      "Si tu contrato pacta sueldo base más gratificación legal bajo el artículo 50, el empleador paga un 25% adicional con un tope anual de 4,75 Ingresos Mínimos Mensuales (dividido en 12 cuotas). Si tu oferta ya indica bruto total, déjala desactivada.",
  },
  {
    question: "¿Las asignaciones de colación y movilización pagan impuestos o AFP?",
    answer:
      "No, cuando se mantienen dentro de montos razonables para los gastos efectivos del trabajador, la colación y movilización son haberes no imponibles ni tributables.",
  },
  {
    question: "¿Por qué en Isapre me descuentan más del 7%?",
    answer:
      "Si el valor de tu plan pactado en UF supera el 7% legal de tu renta imponible, se descuenta el monto total del plan pactado. Para el cálculo del Impuesto Único, la rebaja tributaria tiene tope en el 7% del tope imponible.",
  },
  {
    question: "¿Qué diferencia hay entre contrato indefinido y plazo fijo en los descuentos?",
    answer:
      "En contrato indefinido el trabajador aporta 0,6% al Seguro de Cesantía (AFC); en contrato a plazo fijo o por obra el trabajador aporta 0% y el empleador asume el 3,0% completo.",
  },
]

export default function CalculadoraSueldoLiquidoPage() {
  const referenceRows = REFERENCE_BRUTOS.map((bruto) => {
    const row = calculateSueldoLiquido({
      bruto,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    })
    return [
      formatClp(row.bruto),
      `-${formatClp(row.afpTotal)}`,
      `-${formatClp(row.saludTotal)}`,
      `-${formatClp(row.afc)}`,
      `-${formatClp(row.impuestoUnico)}`,
      formatClp(row.sueldoLiquido),
    ]
  })

  const ejemplo1 = calculateSueldoLiquido({
    bruto: 1_000_000,
    afpId: "uno",
    healthSystem: "fonasa",
    contractType: "indefinido",
    incluirGratificacionArt50: true,
  })

  const ejemplo2 = calculateSueldoLiquido({
    bruto: 2_800_000,
    afpId: "habitat",
    healthSystem: "isapre",
    isapreUf: 4.5,
    contractType: "indefinido",
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de sueldo líquido"
      description="Calcula tu sueldo líquido desde el bruto o estima cuánto bruto pedir para alcanzar tu líquido objetivo en Chile 2026."
      crumbLabel="Calculadora de sueldo líquido"
      paramsNote={`Topes ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF y ${LABOR_PARAMS.topeImponibleAfcUf} UF`}
      tableSection={{
        title: "Tabla de referencia rápida 2026 (AFP Modelo, Fonasa 7%, contrato indefinido)",
        subtitle: `Valores referenciales con UF ${formatClp(LABOR_PARAMS.defaultUf)} y UTM ${formatClp(LABOR_PARAMS.defaultUtm)}.`,
        headers: ["Sueldo bruto", "AFP (10,58%)", "Salud (7%)", "AFC (0,6%)", "Impuesto Único", "Líquido estimado"],
        rows: referenceRows,
      }}
      examples={[
        {
          title: `Ejemplo 1: Sueldo base ${formatClp(1_000_000)} + gratificación Art. 50`,
          description: `Trabajador indefinido en AFP Uno y Fonasa. Con gratificación topada (${formatClp(ejemplo1.gratificacionArt50)}), su bruto sube a ${formatClp(ejemplo1.bruto)}.`,
          resultLabel: `Líquido final estimado: ${formatClp(ejemplo1.sueldoLiquido)}`,
        },
        {
          title: `Ejemplo 2: Bruto ${formatClp(2_800_000)} con Isapre (4,5 UF)`,
          description: `Trabajador en AFP Habitat, contrato indefinido y plan de 4,5 UF (${formatClp(ejemplo2.saludTotal)}). Descuenta ${formatClp(ejemplo2.impuestoUnico)} de Impuesto Único.`,
          resultLabel: `Líquido final estimado: ${formatClp(ejemplo2.sueldoLiquido)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Calcular el Impuesto Único sobre el sueldo bruto total",
          description:
            "El Impuesto Único SII se calcula sobre la base tributable después de restar AFP, salud (tope 7% legal) y AFC.",
        },
        {
          title: "Aplicar el 7% de salud sobre el plan Isapre adicional en la rebaja tributaria",
          description:
            "La cotización voluntaria o adicional sobre el 7% legal en Isapre no rebaja la base tributable del Impuesto Único.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Superintendencia de Pensiones (spensiones.cl)",
          detail: `Cotización obligatoria del 10%, comisiones AFP vigentes y tope imponible de ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF.`,
          url: "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9910.html",
          linkLabel: "Ver topes en spensiones.cl",
        },
        {
          title: "Servicio de Impuestos Internos (sii.cl)",
          detail: "Tabla mensual de Impuesto Único de Segunda Categoría expresada en UTM.",
          url: "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm",
          linkLabel: "Ver tabla SII 2026",
        },
        {
          title: "AFC Chile (afc.cl)",
          detail: `Cotización del trabajador de 0,6% para contrato indefinido y 0% para plazo fijo, con tope de ${LABOR_PARAMS.topeImponibleAfcUf} UF.`,
          url: "https://www.afc.cl/seguro-de-cesantia/",
          linkLabel: "Ver afc.cl",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-bruto",
          title: "Calculadora de sueldo bruto",
          description: "Convierte directamente tu sueldo líquido objetivo en bruto.",
        },
        {
          href: "/herramientas/calculadora-impuesto-aguinaldo-bonos",
          title: "Impuesto a aguinaldo y bonos",
          description: "Calcula cuánto queda líquido de un bono o aguinaldo imponible.",
        },
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Revisa los aportes patronales adicionales sobre tu sueldo bruto.",
        },
      ]}
      programbiCampaign="calculadora-sueldo-liquido"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <SueldoLiquidoCalculator />
    </ToolPageShell>
  )
}

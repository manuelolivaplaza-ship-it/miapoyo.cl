import { AguinaldoBonosCalc } from "@/components/calculators/aguinaldo-bonos-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularImpuestoAguinaldoBonos,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Impuesto aguinaldo y bonos Chile 2026"
const DESCRIPTION =
  "Calcula cuánto descuento de AFP, salud, AFC e Impuesto Único SII paga tu aguinaldo o bono imponible en Chile 2026 y cuánto recibes líquido."
const PATH = "/herramientas/calculadora-impuesto-aguinaldo-bonos"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const BONOS_REF = [100_000, 250_000, 500_000, 1_000_000, 2_000_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Los aguinaldos y bonos pagan Impuesto Único en Chile?",
    answer:
      "Sí. En el sector privado los aguinaldos y bonos pactados o voluntarios son remuneración imponible y tributable, por lo que se suman a tu renta del mes para calcular cotizaciones e Impuesto Único.",
  },
  {
    question: "¿Por qué siento que me descontaron más porcentaje por un bono?",
    answer:
      "Al sumarse al sueldo del mes, el bono puede hacer que tu base tributable suba temporalmente de tramo en la tabla progresiva del SII (por ejemplo de 4% a 8% o 13,5%).",
  },
  {
    question: "¿Qué pasa si el bono supera el tope imponible de 90 UF?",
    answer: `Si tu sueldo habitual más el bono supera las ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF, el exceso ya no paga AFP ni salud (y sobre ${LABOR_PARAMS.topeImponibleAfcUf} UF tampoco AFC), pero sí sigue pagando Impuesto Único.`,
  },
  {
    question: "¿El aguinaldo del sector público también paga impuestos?",
    answer:
      "En el sector público existen aguinaldos legales de Fiestas Patrias y Navidad fijados por ley de reajuste que tienen reglas específicas de imponibilidad y tributación según cada cuerpo legal.",
  },
  {
    question: "¿Se puede reliquidar el Impuesto Único si un bono anual me subió de tramo?",
    answer:
      "Sí. La Ley sobre Impuesto a la Renta permite solicitar reliquidación anual en la Operación Renta (Formulario 22 del SII) o en ciertos casos promediar rentas accesorias devengadas en más de un período.",
  },
  {
    question: "¿Cómo sé si un bono es imponible o no imponible?",
    answer:
      "Por regla general del Art. 41 del Código del Trabajo, todo pago en dinero que recibe el trabajador por sus servicios es imponible, salvo las excepciones taxativas (colación, movilización, viáticos, desgaste de herramientas).",
  },
]

export default function CalculadoraImpuestoAguinaldoBonosPage() {
  const rows = BONOS_REF.map((bono) => {
    const r = calcularImpuestoAguinaldoBonos({
      sueldoBrutoHabitual: 1_400_000,
      montoBonoAguinaldo: bono,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    })
    return [
      formatClp(bono),
      formatClp(r.descuentosPrevisionalesBono),
      formatClp(r.impuestoAdicionalBono),
      `${r.tasaRetencionTotalBonoPct}%`,
      formatClp(r.liquidoAdicionalRecibido),
    ]
  })

  const ej1 = calcularImpuestoAguinaldoBonos({
    sueldoBrutoHabitual: 1_200_000,
    montoBonoAguinaldo: 300_000,
    afpId: "modelo",
    healthSystem: "fonasa",
    contractType: "indefinido",
  })

  const ej2 = calcularImpuestoAguinaldoBonos({
    sueldoBrutoHabitual: 2_500_000,
    montoBonoAguinaldo: 1_500_000,
    afpId: "habitat",
    healthSystem: "fonasa",
    contractType: "indefinido",
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Impuesto a aguinaldo y bonos"
      description="Calcula el impacto marginal de un aguinaldo o bono imponible sobre tus cotizaciones y tu Impuesto Único SII en Chile 2026."
      crumbLabel="Impuesto aguinaldo y bonos"
      paramsNote={`Tabla SII UTM ${formatClp(LABOR_PARAMS.defaultUtm)}`}
      tableSection={{
        title: "Tabla referencial 2026 (sobre sueldo bruto habitual de $1.400.000, AFP Modelo, Fonasa)",
        subtitle: "Muestra el descuento marginal exacto que absorbe cada bono adicional en el mes.",
        headers: ["Bono bruto", "Cotizaciones", "Impuesto marginal", "Retención total", "Líquido adicional"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Sueldo $1.200.000 + aguinaldo de $300.000",
          description: `Descuenta ${formatClp(ej1.descuentosPrevisionalesBono)} en cotizaciones y ${formatClp(ej1.impuestoAdicionalBono)} en Impuesto Único adicional.`,
          resultLabel: `Bono líquido recibido: ${formatClp(ej1.liquidoAdicionalRecibido)}`,
        },
        {
          title: "Ejemplo 2: Sueldo $2.500.000 + bono de $1.500.000",
          description: `Parte del bono supera el tope de 90 UF, por lo que paga menos cotización porcentual pero ${formatClp(ej2.impuestoAdicionalBono)} de impuesto marginal.`,
          resultLabel: `Bono líquido recibido: ${formatClp(ej2.liquidoAdicionalRecibido)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Calcular el bono con la misma tasa de descuento del sueldo normal",
          description:
            "Las cotizaciones se calculan con la tasa fija (hasta el tope), pero el Impuesto Único se calcula sobre el tramo marginal superior que alcanza la suma total del mes.",
        },
        {
          title: "Creer que el aguinaldo en dinero está exento por costumbre",
          description:
            "En el sector privado todo aguinaldo en dinero tributa y cotiza como remuneración del mes, salvo beneficios específicos no imponibles o en especie según criterio SII.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Código del Trabajo, Art. 41 y 42",
          detail: "Define qué asignaciones constituyen remuneración imponible y qué asignaciones están excluidas.",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
          linkLabel: "Ver Código del Trabajo en BCN",
        },
        {
          title: "Servicio de Impuestos Internos (SII)",
          detail: "Tabla de Impuesto Único de Segunda Categoría (Art. 43 N° 1 de la Ley sobre Impuesto a la Renta).",
          url: "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm",
          linkLabel: "Ver tabla SII 2026",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Simula tu liquidación mensual completa con AFP e Isapre.",
        },
        {
          href: "/herramientas/calculadora-gratificacion",
          title: "Calculadora de gratificación legal",
          description: "Calcula tu gratificación mensual o anual Art. 47 y Art. 50.",
        },
        {
          href: "/herramientas/comparador-ofertas-de-trabajo",
          title: "Comparador de ofertas de trabajo",
          description: "Evalúa ofertas que incluyen bonos anuales o variables.",
        },
      ]}
      programbiCampaign="calculadora-aguinaldo-bonos"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <AguinaldoBonosCalc />
    </ToolPageShell>
  )
}

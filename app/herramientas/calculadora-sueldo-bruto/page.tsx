import { SueldoBrutoCalc } from "@/components/calculators/sueldo-bruto-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularSueldoBrutoDesdeLiquido,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora de sueldo bruto Chile 2026"
const DESCRIPTION =
  "Calcula qué sueldo bruto pedir en Chile 2026 para recibir tu sueldo líquido objetivo tras AFP, Fonasa o Isapre, AFC e Impuesto Único SII."
const PATH = "/herramientas/calculadora-sueldo-bruto"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const LIQUIDOS_REF = [600_000, 900_000, 1_200_000, 1_800_000, 2_500_000, 3_500_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Cómo pasar de sueldo líquido a sueldo bruto en Chile?",
    answer:
      "Se invierte el cálculo de las cotizaciones obligatorias (AFP 10% más comisión, salud 7% o plan Isapre, AFC 0,6% en contrato indefinido) y el Impuesto Único de Segunda Categoría según los tramos en UTM del SII.",
  },
  {
    question: "¿Qué cambia si tengo contrato a plazo fijo?",
    answer:
      "En contrato a plazo fijo el trabajador no paga el 0,6% de Seguro de Cesantía (lo asume íntegramente el empleador con un 3,0%), por lo que necesitas un bruto levemente menor para el mismo líquido.",
  },
  {
    question: "¿Cómo influye el tope imponible de 90 UF en el cálculo?",
    answer: `Sobre ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF no se descuentan cotizaciones de AFP ni salud, y sobre ${LABOR_PARAMS.topeImponibleAfcUf} UF no se descuenta AFC, pero el tramo marginal del Impuesto Único sigue aplicándose sobre toda la base tributable.`,
  },
  {
    question: "¿Debo incluir la colación y movilización como parte del bruto?",
    answer:
      "No. Si te ofrecen asignaciones no imponibles de colación o movilización, ingrésalas en el campo correspondiente para que se resten del monto sobre el cual se calculan cotizaciones e impuesto.",
  },
  {
    question: "¿Qué AFP tiene menor descuento mensual en 2026?",
    answer:
      "Las comisiones varían según cada AFP. En nuestra calculadora puedes comparar AFP Uno (0,46%), Modelo (0,58%), PlanVital (1,16%), Habitat (1,27%), Capital (1,44%), Cuprum (1,44%) y ProVida (1,45%).",
  },
  {
    question: "¿Por qué el porcentaje de descuento sube con sueldos altos?",
    answer:
      "Porque el Impuesto Único de Segunda Categoría del SII es progresivo por tramos en UTM (desde exento hasta 13,5 UTM y hasta 40% sobre 310 UTM), lo que eleva la retención marginal.",
  },
]

export default function CalculadoraSueldoBrutoPage() {
  const rows = LIQUIDOS_REF.map((liquidoObjetivo) => {
    const r = calcularSueldoBrutoDesdeLiquido({
      liquidoObjetivo,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    })
    return [
      formatClp(liquidoObjetivo),
      formatClp(r.afpTotal),
      formatClp(r.saludTotal + r.afc),
      formatClp(r.impuestoUnico),
      formatClp(r.bruto),
    ]
  })

  const ej1 = calcularSueldoBrutoDesdeLiquido({
    liquidoObjetivo: 1_000_000,
    afpId: "modelo",
    healthSystem: "fonasa",
    contractType: "indefinido",
  })

  const ej2 = calcularSueldoBrutoDesdeLiquido({
    liquidoObjetivo: 2_200_000,
    afpId: "habitat",
    healthSystem: "isapre",
    isapreUf: 4.0,
    contractType: "indefinido",
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de sueldo bruto"
      description="Descubre qué sueldo bruto negociar o pedir en tu entrevista para obtener exactamente el sueldo líquido que buscas en Chile 2026."
      crumbLabel="Sueldo bruto"
      paramsNote="AFP, Fonasa/Isapre, AFC e Impuesto Único SII"
      tableSection={{
        title: "Tabla de conversión líquido a bruto 2026 (AFP Modelo, Fonasa 7%, indefinido)",
        subtitle: `Calculada con UF ${formatClp(LABOR_PARAMS.defaultUf)} y UTM ${formatClp(LABOR_PARAMS.defaultUtm)}.`,
        headers: ["Líquido deseado", "AFP (10,58%)", "Salud + AFC", "Impuesto Único", "Bruto necesario"],
        rows,
      }}
      examples={[
        {
          title: `Ejemplo 1: Meta de ${formatClp(1_000_000)} líquidos`,
          description: `En AFP Modelo, Fonasa y contrato indefinido, los descuentos suman ${formatClp(ej1.totalDescuentos)}.`,
          resultLabel: `Bruto necesario: ${formatClp(ej1.bruto)}`,
        },
        {
          title: `Ejemplo 2: Meta de ${formatClp(2_200_000)} líquidos con Isapre (4 UF)`,
          description: `En AFP Habitat e Isapre 4 UF (${formatClp(ej2.saludTotal)}), el Impuesto Único asciende a ${formatClp(ej2.impuestoUnico)}.`,
          resultLabel: `Bruto necesario: ${formatClp(ej2.bruto)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Dividir el líquido por 0,80 para todo nivel de renta",
          description:
            "Esa regla rápida falla en sueldos sobre $1.100.000 porque no considera el Impuesto Único progresivo ni los topes imponibles de 90 UF y 135,2 UF.",
        },
        {
          title: "Confundir sueldo base más gratificación con bruto total",
          description:
            "Si la empresa paga gratificación Art. 50 aparte del sueldo base, confirma si el bruto negociado la incluye o se suma encima.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Superintendencia de Pensiones (SP)",
          detail: `Cotización obligatoria del 10%, comisiones AFP y tope imponible de ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF.`,
          url: "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9910.html",
          linkLabel: "Ver topes en spensiones.cl",
        },
        {
          title: "Servicio de Impuestos Internos (SII)",
          detail: "Tabla mensual de Impuesto Único de Segunda Categoría expresada en UTM.",
          url: "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm",
          linkLabel: "Ver tabla SII 2026",
        },
        {
          title: "AFC Chile",
          detail: `Cotización del trabajador de 0,6% en contrato indefinido con tope de ${LABOR_PARAMS.topeImponibleAfcUf} UF.`,
          url: "https://www.afc.cl/seguro-de-cesantia/",
          linkLabel: "Ver afc.cl",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Calcula tu sueldo líquido exacto a partir de un bruto ofrecido.",
        },
        {
          href: "/herramientas/comparador-ofertas-de-trabajo",
          title: "Comparador de ofertas de trabajo",
          description: "Compara dos ofertas considerando bonos, beneficios y traslado.",
        },
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Estima cuánto le cuesta a la empresa contratar ese sueldo bruto.",
        },
      ]}
      programbiCampaign="calculadora-sueldo-bruto"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <SueldoBrutoCalc />
    </ToolPageShell>
  )
}

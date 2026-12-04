import { SeguroCesantiaCalc } from "@/components/calculators/seguro-cesantia-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularSeguroCesantia,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora seguro de cesantía Chile 2026"
const DESCRIPTION =
  "Simula tus pagos mensuales del Seguro de Cesantía AFC en Chile 2026: Cuenta Individual (CIC) y Fondo Solidario (FCS) con porcentajes vigentes."
const PATH = "/herramientas/calculadora-seguro-de-cesantia"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const SUELDOS_REF = [600_000, 900_000, 1_200_000, 1_800_000, 2_500_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Cuántas cotizaciones necesito para cobrar el Seguro de Cesantía?",
    answer:
      "Para retirar desde tu Cuenta Individual (CIC) necesitas al menos 10 cotizaciones continuas o discontinuas en contrato indefinido, o 5 en contrato a plazo fijo. Para el Fondo Solidario (FCS) aplican los mismos mínimos dentro de los últimos 24 meses, siendo las 3 últimas continuas con el mismo empleador.",
  },
  {
    question: "¿Qué porcentajes paga la Cuenta Individual mes a mes?",
    answer: `En contrato indefinido paga ${LABOR_PARAMS.afcPorcentajesIndefinido.join("%, ")}% del sueldo promedio de los últimos 12 meses mientras exista saldo. En plazo fijo paga ${LABOR_PARAMS.afcPorcentajesPlazoFijo.join("%, ")}%.`,
  },
  {
    question: "¿Cuándo se activa el Fondo Solidario de Cesantía (FCS)?",
    answer:
      "Cuando el saldo de tu Cuenta Individual se agota o no alcanza el mínimo, y tu término fue por causal involuntaria (por ejemplo Art. 161, vencimiento de plazo o quiebra), además de certificar búsqueda activa en la BNE.",
  },
  {
    question: "¿Puedo cobrar el Seguro de Cesantía si renuncié voluntariamente?",
    answer:
      "Sí, puedes girar únicamente desde tu Cuenta Individual de Cesantía (CIC) si cumples las cotizaciones mínimas, pero la renuncia voluntaria no da acceso al Fondo Solidario.",
  },
  {
    question: "¿El empleador puede descontar su aporte AFC de mi finiquito?",
    answer:
      "Sí, en despido por necesidades de la empresa (Art. 161), el artículo 13 de la Ley 19.728 permite al empleador imputar a la indemnización por años de servicio la parte del saldo aportada por él (1,6% de tu CIC) más su rentabilidad.",
  },
  {
    question: "¿Cómo solicito el pago en AFC Chile?",
    answer:
      "Con tu finiquito o documento de término ratificado ante ministro de fe y tu ClaveÚnica en la Sucursal Virtual de afc.cl.",
  },
]

export default function CalculadoraSeguroCesantiaPage() {
  const rows = SUELDOS_REF.map((sueldo) => {
    const r = calcularSeguroCesantia({
      sueldoPromedio12Meses: sueldo,
      contractType: "indefinido",
      saldoCuentaIndividual: sueldo * 1.5,
      accedeFondoSolidario: true,
      mesesCotizados: 24,
    })
    return [
      formatClp(sueldo),
      formatClp(r.cronograma[0]?.montoTotalMes ?? 0),
      formatClp(r.cronograma[1]?.montoTotalMes ?? 0),
      formatClp(r.cronograma[2]?.montoTotalMes ?? 0),
      formatClp(r.totalEstimado),
    ]
  })

  const ej1 = calcularSeguroCesantia({
    sueldoPromedio12Meses: 1_100_000,
    contractType: "indefinido",
    saldoCuentaIndividual: 1_800_000,
    accedeFondoSolidario: true,
    mesesCotizados: 24,
  })

  const ej2 = calcularSeguroCesantia({
    sueldoPromedio12Meses: 900_000,
    contractType: "plazo-fijo",
    saldoCuentaIndividual: 450_000,
    accedeFondoSolidario: true,
    mesesCotizados: 8,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de Seguro de Cesantía (AFC)"
      description="Proyecta tus giros mensuales de Seguro de Cesantía en Chile 2026 combinando tu Cuenta Individual (CIC) y el Fondo Solidario (FCS)."
      crumbLabel="Seguro de cesantía"
      paramsNote={`Topes FCS ${formatClp(LABOR_PARAMS.afcFondoSolidarioTopes[0].minClp)} a ${formatClp(LABOR_PARAMS.afcFondoSolidarioTopes[0].maxClp)} mes 1`}
      tableSection={{
        title: "Tabla referencial de giros AFC 2026 (indefinido con complemento FCS)",
        subtitle: "Simulación con saldo CIC equivalente a 1,5 sueldos y 24 meses cotizados.",
        headers: ["Sueldo promedio", "Mes 1 (70%)", "Mes 2", "Mes 3", "Total estimado"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Contrato indefinido con $1.800.000 en CIC",
          description: `Sueldo promedio ${formatClp(1_100_000)}. Recibe ${formatClp(ej1.totalCuentaIndividual)} desde CIC y ${formatClp(ej1.totalFondoSolidario)} desde FCS.`,
          resultLabel: `Total en ${ej1.mesesCobertura} giros: ${formatClp(ej1.totalEstimado)}`,
        },
        {
          title: "Ejemplo 2: Plazo fijo con 8 meses cotizados y $450.000 en CIC",
          description: `Cumple el mínimo de 5 cotizaciones para FCS. Primer giro de ${formatClp(ej2.cronograma[0]?.montoTotalMes ?? 0)}.`,
          resultLabel: `Total en ${ej2.mesesCobertura} giros: ${formatClp(ej2.totalEstimado)}`,
        },
      ]}
      commonErrors={[
        {
          title: "No inscribirse en la Bolsa Nacional de Empleo (BNE)",
          description:
            "Si optas al Fondo Solidario de Cesantía, debes inscribirte en bne.cl dentro de las 96 horas hábiles siguientes a la solicitud para no perder los giros.",
        },
        {
          title: "Usar el último sueldo en vez del promedio de 12 meses",
          description:
            "AFC calcula los porcentajes sobre el promedio de las últimas 12 remuneraciones imponibles anteriores al término del contrato.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Ley N° 19.728 sobre Seguro de Desempleo",
          detail: "Regula la Cuenta Individual por Cesantía (CIC), el Fondo Solidario (FCS) y los porcentajes de giro mensual.",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=184979",
          linkLabel: "Ver Ley 19.728 en BCN",
        },
        {
          title: "AFC Chile",
          detail: "Porcentajes de pago, requisitos de cotizaciones y topes del Fondo Solidario vigentes.",
          url: "https://www.afc.cl/seguro-de-cesantia/",
          linkLabel: "Consultar afc.cl",
        },
        {
          title: "Superintendencia de Pensiones",
          detail: `Tope imponible AFC de ${LABOR_PARAMS.topeImponibleAfcUf} UF.`,
          url: "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9910.html",
          linkLabel: "Ver spensiones.cl",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-finiquito",
          title: "Calculadora de finiquito",
          description: "Estima tu finiquito completo según causal y antigüedad.",
        },
        {
          href: "/herramientas/calculadora-indemnizacion-anos-de-servicio",
          title: "Indemnización años de servicio",
          description: "Calcula tu indemnización con tope de 11 años y 90 UF.",
        },
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Revisa tu próximo sueldo líquido al reintegrarte al mercado.",
        },
      ]}
      programbiCampaign="calculadora-seguro-cesantia"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <SeguroCesantiaCalc />
    </ToolPageShell>
  )
}

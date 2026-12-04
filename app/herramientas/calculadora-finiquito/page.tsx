import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { FiniquitoCalculator } from "@/components/tools/finiquito-calculator"
import {
  calculateFiniquito,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora de finiquito Chile 2026"
const DESCRIPTION =
  "Estima tu finiquito en Chile 2026 según causal (art. 159, 160, 161 o 163), tope 11 años y 90 UF, aviso previo y feriado proporcional."
const PATH = "/herramientas/calculadora-finiquito"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const REFERENCE_SCENARIOS = [
  { label: "1 año y 3 meses", start: "2025-09-01", end: "2026-12-01" },
  { label: "3 años y 8 meses", start: "2023-04-01", end: "2026-12-01" },
  { label: "6 años y 2 meses", start: "2020-10-01", end: "2026-12-01" },
  { label: "12 años (tope 11)", start: "2014-12-01", end: "2026-12-01" },
]

const FAQS: FaqItem[] = [
  {
    question: "¿Qué causales dan derecho a indemnización por años de servicio?",
    answer:
      "Principalmente el término por necesidades de la empresa (Art. 161 inc. 1) y el desahucio del empleador (Art. 161 inc. 2 / Art. 163), siempre que tengas al menos 1 año de servicio. Renuncia (Art. 159 N° 2), mutuo acuerdo, término de plazo o despido disciplinario (Art. 160) no obligan al pago de años de servicio.",
  },
  {
    question: "¿Cómo funciona el tope de 11 años y 90 UF?",
    answer: `El artículo 163 fija un máximo de ${LABOR_PARAMS.topeAniosServicio} años de indemnización para contratos celebrados desde el 14 de agosto de 1981, y el artículo 172 fija un tope de ${LABOR_PARAMS.topeIndemnizacionUf} UF en la base mensual de cálculo. Además, una fracción superior a 6 meses desde el primer año cumplido suma 1 año adicional.`,
  },
  {
    question: "¿Cómo se calculan las vacaciones proporcionales en el finiquito?",
    answer:
      "Se devengan 1,25 días hábiles por cada mes trabajado desde el último período anual, más los días hábiles pendientes de años anteriores. A esos días hábiles se suman los días inhábiles (sábados, domingos y festivos) que correspondan desde el día siguiente al término.",
  },
  {
    question: "¿Cuál es el plazo legal para pagar el finiquito?",
    answer:
      "Según el artículo 177 del Código del Trabajo, el empleador debe poner el finiquito a disposición del trabajador y pagar dentro de los 10 días hábiles siguientes a la separación.",
  },
  {
    question: "¿Qué es la reserva de derechos en el finiquito?",
    answer:
      "Es una anotación escrita que puedes dejar antes de firmar el finiquito ante ministro de fe para recibir los montos no disputados y reservar el derecho a reclamar judicialmente diferencias o causal de despido.",
  },
  {
    question: "¿El empleador puede descontar su aporte AFC de mi finiquito?",
    answer:
      "Sí, cuando el término es por Art. 161 (necesidades de la empresa), la ley permite imputar a la indemnización por años de servicio la parte financiada por el empleador en tu Cuenta Individual AFC.",
  },
]

export default function CalculadoraFiniquitoPage() {
  const referenceRows = REFERENCE_SCENARIOS.map((s) => {
    const result = calculateFiniquito({
      startDate: s.start,
      endDate: s.end,
      causal: "art_161_necesidades",
      baseSalary: 1_200_000,
      avisoPrevioDado: false,
    })
    return [
      s.label,
      `${result.indemnizacionYears} años`,
      formatClp(result.indemnizacionAniosServicio),
      formatClp(result.avisoPrevio),
      formatClp(result.feriadoMonto),
      formatClp(result.totalFiniquito),
    ]
  })

  const ejemplo1 = calculateFiniquito({
    startDate: "2022-02-01",
    endDate: "2026-10-15",
    causal: "art_161_necesidades",
    baseSalary: 1_200_000,
    avisoPrevioDado: false,
  })

  const ejemplo2 = calculateFiniquito({
    startDate: "2024-06-01",
    endDate: "2026-12-01",
    causal: "art_159_renuncia",
    baseSalary: 950_000,
    avisoPrevioDado: true,
    pendingVacationDays: 5,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de finiquito"
      description="Estima tu finiquito en Chile 2026 según causal de término, años de servicio (tope 11 años y 90 UF), aviso previo y vacaciones proporcionales."
      crumbLabel="Calculadora de finiquito"
      paramsNote={`Tope ${LABOR_PARAMS.topeAniosServicio} años y ${LABOR_PARAMS.topeIndemnizacionUf} UF`}
      tableSection={{
        title: "Tabla de referencia 2026 (causal Art. 161, sueldo $1.200.000, sin aviso previo)",
        subtitle: `Tope legal Art. 172 de ${LABOR_PARAMS.topeIndemnizacionUf} UF equivalente a ${formatClp(Math.round(LABOR_PARAMS.topeIndemnizacionUf * LABOR_PARAMS.defaultUf))}.`,
        headers: ["Antigüedad", "Años comp.", "Años de servicio", "Aviso previo", "Feriado prop.", "Total estimado"],
        rows: referenceRows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Despido Art. 161 con 4 años y 8 meses",
          description: `Sueldo de ${formatClp(1_200_000)} sin aviso previo. Computa ${ejemplo1.indemnizacionYears} años (${formatClp(ejemplo1.indemnizacionAniosServicio)}), aviso previo (${formatClp(ejemplo1.avisoPrevio)}) y feriado (${formatClp(ejemplo1.feriadoMonto)}).`,
          resultLabel: `Finiquito estimado: ${formatClp(ejemplo1.totalFiniquito)}`,
        },
        {
          title: "Ejemplo 2: Renuncia voluntaria con 5 días pendientes",
          description: `Sueldo de ${formatClp(950_000)}. No hay indemnización por años de servicio ni aviso previo, pero sí ${ejemplo2.feriadoDiasTotales} días totales de feriado.`,
          resultLabel: `Finiquito estimado: ${formatClp(ejemplo2.totalFiniquito)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Pagar solo los días hábiles de vacaciones sin sumar sábados y domingos",
          description:
            "El feriado proporcional debe contar los días inhábiles (sábados, domingos y festivos) proyectados desde el día siguiente al término.",
        },
        {
          title: "Olvidar que el tope de 90 UF también aplica al aviso previo",
          description:
            "Tanto los años de servicio como la indemnización sustitutiva de aviso previo tienen tope mensual en 90 UF.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Código del Trabajo, Arts. 159, 160, 161, 163, 172 y 177",
          detail: "Regula las causales de término, topes de 11 años y 90 UF, aviso previo y plazo de 10 días hábiles de pago.",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
          linkLabel: "Ver Código del Trabajo en BCN",
        },
        {
          title: "Dirección del Trabajo (dt.gob.cl)",
          detail: "Criterios de cálculo de feriado proporcional e indemnizaciones.",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Consultar DT",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-indemnizacion-anos-de-servicio",
          title: "Indemnización años de servicio",
          description: "Simula solo años de servicio, aviso previo y recargos Art. 168.",
        },
        {
          href: "/herramientas/calculadora-vacaciones-proporcionales",
          title: "Vacaciones proporcionales",
          description: "Detalla días hábiles devengados, inhábiles y valor día.",
        },
        {
          href: "/herramientas/calculadora-seguro-de-cesantia",
          title: "Simulador de Seguro de Cesantía",
          description: "Proyecta tus giros mensuales de AFC tras el finiquito.",
        },
      ]}
      programbiCampaign="calculadora-finiquito"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <FiniquitoCalculator />
    </ToolPageShell>
  )
}

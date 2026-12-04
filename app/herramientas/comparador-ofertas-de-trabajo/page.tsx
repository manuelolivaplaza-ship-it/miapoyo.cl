import { ComparadorOfertasCalc } from "@/components/calculators/comparador-ofertas-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  compararOfertasTrabajo,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Comparador de ofertas de trabajo 2026"
const DESCRIPTION =
  "Compara dos ofertas laborales en Chile 2026: sueldo líquido real, bonos, beneficios, modalidad presencial o híbrida y costo/tiempo de traslado."
const PATH = "/herramientas/comparador-ofertas-de-trabajo"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const FAQS: FaqItem[] = [
  {
    question: "¿Por qué comparar por valor hora real y no solo por sueldo bruto?",
    answer:
      "Una oferta presencial con 2 horas diarias de traslado te consume cerca de 43 horas extra al mes y gastos de transporte que reducen tu ingreso neto y tu tiempo disponible.",
  },
  {
    question: "¿Cómo valorizo beneficios como seguro complementario o aguinaldos?",
    answer:
      "Divide el monto anual de aguinaldos o bonos garantizados por 12 y suma el costo mensual que tendrías que pagar por tu cuenta por un seguro de salud o colación equivalente.",
  },
  {
    question: "¿Los bonos anuales pagan los mismos descuentos que el sueldo base?",
    answer:
      "Sí, los bonos imponibles pagan cotizaciones (hasta los topes de 90 UF y 135,2 UF) e Impuesto Único en el mes que se perciben.",
  },
  {
    question: "¿Qué pasa si una oferta incluye gratificación aparte y la otra no?",
    answer:
      "Asegúrate de ingresar en ambos casos el sueldo bruto total mensual (sueldo base más gratificación legal si corresponde) para comparar en igualdad de condiciones.",
  },
  {
    question: "¿Cómo afecta el trabajo híbrido al cálculo de traslado?",
    answer:
      "En modalidad híbrida solo multiplicamos los días presenciales por semana (por ejemplo, 2 o 3 días) para estimar el tiempo real invertido en traslados durante el mes.",
  },
  {
    question: "¿Puedo comparar ofertas con distinta jornada semanal?",
    answer:
      "Sí. Puedes ingresar las horas semanales de cada oferta (por ejemplo 40h vs 42h) y el comparador ajusta automáticamente el valor hora real.",
  },
]

export default function ComparadorOfertasPage() {
  const ej = compararOfertasTrabajo(
    {
      nombre: "Oferta Presencial",
      sueldoBruto: 1_500_000,
      bonosMensualesPromedio: 100_000,
      beneficiosValorizados: 80_000,
      modalidad: "presencial",
      diasPresencialesSemana: 5,
      costoTrasladoMensual: 75_000,
      minutosTrasladoDiario: 90,
      horasSemanales: 42,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    },
    {
      nombre: "Oferta Híbrida",
      sueldoBruto: 1_420_000,
      bonosMensualesPromedio: 120_000,
      beneficiosValorizados: 90_000,
      modalidad: "hibrido",
      diasPresencialesSemana: 2,
      costoTrasladoMensual: 32_000,
      minutosTrasladoDiario: 60,
      horasSemanales: 42,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    },
  )

  const ejRemoto = compararOfertasTrabajo(
    {
      nombre: "Presencial $1.8M",
      sueldoBruto: 1_800_000,
      bonosMensualesPromedio: 0,
      beneficiosValorizados: 60_000,
      modalidad: "presencial",
      diasPresencialesSemana: 5,
      costoTrasladoMensual: 90_000,
      minutosTrasladoDiario: 100,
      horasSemanales: 42,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    },
    {
      nombre: "Remoto $1.65M",
      sueldoBruto: 1_650_000,
      bonosMensualesPromedio: 0,
      beneficiosValorizados: 60_000,
      modalidad: "remoto",
      diasPresencialesSemana: 0,
      costoTrasladoMensual: 0,
      minutosTrasladoDiario: 0,
      horasSemanales: 40,
      afpId: "modelo",
      healthSystem: "fonasa",
      contractType: "indefinido",
    },
  )

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Comparador de ofertas de trabajo"
      description="Evalúa dos ofertas laborales más allá del sueldo bruto: líquido real, bonos, beneficios, modalidad presencial o remota y valor real de tu hora."
      crumbLabel="Comparador de ofertas"
      paramsNote="Cálculo tributario y previsional 2026"
      tableSection={{
        title: "Ejemplo comparativo: Presencial $1,5M vs Híbrida $1,42M",
        subtitle: `Valores líquidos calculados con AFP Modelo, Fonasa 7% y UTM ${formatClp(LABOR_PARAMS.defaultUtm)}.`,
        headers: ["Concepto", ej.ofertaA.nombre, ej.ofertaB.nombre],
        rows: [
          [
            "Líquido mensual (con bonos)",
            formatClp(ej.ofertaA.liquidacionConBonos.sueldoLiquido),
            formatClp(ej.ofertaB.liquidacionConBonos.sueldoLiquido),
          ],
          [
            "Ingreso neto real mensual",
            formatClp(ej.ofertaA.ingresoNetoRealMensual),
            formatClp(ej.ofertaB.ingresoNetoRealMensual),
          ],
          [
            "Horas totales al mes (incl. traslado)",
            `${ej.ofertaA.horasTotalesMensuales} h`,
            `${ej.ofertaB.horasTotalesMensuales} h`,
          ],
          ["Valor hora real", `${formatClp(ej.ofertaA.valorHoraReal)}/h`, `${formatClp(ej.ofertaB.valorHoraReal)}/h`],
        ],
      }}
      examples={[
        {
          title: "Ejemplo 1: Presencial $1,5M vs Híbrida $1,42M",
          description: `Aunque la oferta presencial tiene mayor bruto, la híbrida ahorra traslado y tiempo (${ej.ofertaB.horasTotalesMensuales}h vs ${ej.ofertaA.horasTotalesMensuales}h).`,
          resultLabel: `Valor hora real: ${formatClp(ej.ofertaB.valorHoraReal)}/h vs ${formatClp(ej.ofertaA.valorHoraReal)}/h`,
        },
        {
          title: "Ejemplo 2: Presencial $1,8M vs 100% Remoto $1,65M (40h)",
          description: `La oferta remota ahorra ${formatClp(90_000)} de traslado y ${ejRemoto.ofertaA.horasTrasladoMensuales} horas mensuales de viaje.`,
          resultLabel: `Valor hora real: ${formatClp(ejRemoto.ofertaB.valorHoraReal)}/h vs ${formatClp(ejRemoto.ofertaA.valorHoraReal)}/h`,
        },
      ]}
      commonErrors={[
        {
          title: "Comparar sueldo bruto de una oferta con sueldo líquido de otra",
          description:
            "Antes de comparar, verifica que ambas cifras correspondan al sueldo bruto mensual imponible o conviértelas primero.",
        },
        {
          title: "Ignorar el salto de tramo en Impuesto Único por bonos variables",
          description:
            "Un bono grande en un mes específico puede subir temporalmente tu tasa de Impuesto Único en ese período.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Servicio de Impuestos Internos (SII)",
          detail: "Tramos mensuales de Impuesto Único de Segunda Categoría aplicados a la comparación de rentas.",
          url: "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm",
          linkLabel: "Ver tabla SII",
        },
        {
          title: "Ley 21.561 (40 Horas) y Teletrabajo (Ley 21.220)",
          detail: "Marco legal de jornada ordinaria semanal y modalidad de trabajo a distancia o teletrabajo.",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Dirección del Trabajo",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Detalla AFP, Isapre, AFC e impuesto de una oferta puntual.",
        },
        {
          href: "/herramientas/calculadora-sueldo-bruto",
          title: "Calculadora de sueldo bruto",
          description: "Calcula cuánto bruto pedir para igualar tu líquido actual.",
        },
        {
          href: "/herramientas/calculadora-impuesto-aguinaldo-bonos",
          title: "Impuesto a aguinaldo y bonos",
          description: "Revisa cuánto queda líquido de un bono anual o aguinaldo.",
        },
      ]}
      programbiCampaign="comparador-ofertas"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <ComparadorOfertasCalc />
    </ToolPageShell>
  )
}

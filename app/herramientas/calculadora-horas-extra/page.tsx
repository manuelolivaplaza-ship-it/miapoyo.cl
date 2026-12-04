import { HorasExtraCalc } from "@/components/calculators/horas-extra-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { calcularHorasExtra, formatClp } from "@/lib/calculators/chile-laboral"
import { getCurrentJornadaHours } from "@/lib/calculators/params"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Calculadora de horas extra Chile 2026"
const DESCRIPTION =
  "Calcula el valor de tus horas extraordinarias al 50% y 100% en Chile 2026 según la fórmula de la Dirección del Trabajo y jornada de 42 o 40 horas."
const PATH = "/herramientas/calculadora-horas-extra"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const JORNADA_VIGENTE = getCurrentJornadaHours("2026-12-03")
const REFERENCE_SUELDOS = [539_000, 750_000, 1_000_000, 1_500_000, 2_000_000]

const FAQS: FaqItem[] = [
  {
    question: "¿Cómo se calcula la hora extra según la Dirección del Trabajo?",
    answer: `La fórmula oficial para sueldo mensual divide el sueldo base por 30 días, multiplica por 7 días y divide por la jornada semanal pactada (${JORNADA_VIGENTE} horas en 2026). Ese valor de hora ordinaria se multiplica por 1,5 para el recargo legal del 50%.`,
  },
  {
    question: "¿Cuál es el máximo de horas extra permitidas por día?",
    answer:
      "El artículo 31 del Código del Trabajo establece un máximo de 2 horas extraordinarias por día, siempre que exista pacto escrito previo para atender necesidades o situaciones temporales de la empresa.",
  },
  {
    question: "¿Las horas extra son imponibles?",
    answer:
      "Sí. El monto pagado por horas extraordinarias forma parte de la remuneración imponible y tributable del mes, por lo que cotiza en AFP, salud, AFC e Impuesto Único si corresponde.",
  },
  {
    question: "¿Cómo cambió el valor de la hora extra con la Ley 40 horas?",
    answer:
      "Al reducirse la jornada semanal ordinaria (de 44 a 42 horas en abril de 2026), el divisor de la fórmula disminuye y el valor de cada hora ordinaria y extraordinaria sube automáticamente.",
  },
  {
    question: "¿Los trabajadores con jornada parcial también tienen derecho a horas extra?",
    answer:
      "Sí, toda hora trabajada por sobre la jornada parcial pactada constituye hora extraordinaria y debe pagarse con al menos el 50% de recargo.",
  },
  {
    question: "¿Se pueden compensar horas extra por días adicionales de feriado?",
    answer:
      "La Ley 21.561 permite pactar por escrito que las horas extraordinarias se compensen por días adicionales de feriado (hasta 5 días hábiles al año), a razón de 1,5 horas de feriado por cada hora extra.",
  },
]

export default function CalculadoraHorasExtraPage() {
  const rows = REFERENCE_SUELDOS.map((sueldoBase) => {
    const r = calcularHorasExtra({
      sueldoBase,
      jornadaSemanal: JORNADA_VIGENTE,
      horasExtra50: 10,
      horasExtra100: 0,
    })
    return [
      formatClp(r.sueldoBase),
      formatClp(r.valorHoraOrdinaria),
      formatClp(r.valorHoraExtra50),
      formatClp(r.valorHoraExtra100),
      formatClp(r.totalHorasExtra),
    ]
  })

  const ejemplo1 = calcularHorasExtra({
    sueldoBase: 1_000_000,
    jornadaSemanal: JORNADA_VIGENTE,
    horasExtra50: 8,
    horasExtra100: 2,
  })

  const ejemplo2 = calcularHorasExtra({
    sueldoBase: 700_000,
    jornadaSemanal: 30,
    horasExtra50: 6,
    horasExtra100: 0,
  })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de horas extra"
      description="Calcula el valor de la hora ordinaria y de las horas extraordinarias al 50% y 100% según tu jornada semanal vigente en 2026."
      crumbLabel="Calculadora de horas extra"
      paramsNote={`Jornada vigente ${JORNADA_VIGENTE}h (Art. 32)`}
      tableSection={{
        title: `Tabla de referencia 2026 (jornada de ${JORNADA_VIGENTE} horas semanales)`,
        subtitle: "Fórmula oficial de la Dirección del Trabajo: (Sueldo base / 30 * 7) / jornada semanal.",
        headers: ["Sueldo base", "Hora ordinaria", "Hora extra 50%", "Hora extra 100%", "10 horas al 50%"],
        rows,
      }}
      examples={[
        {
          title: `Ejemplo 1: Sueldo ${formatClp(1_000_000)} (${JORNADA_VIGENTE}h), 8h al 50% y 2h al 100%`,
          description: `Hora ordinaria: ${formatClp(ejemplo1.valorHoraOrdinaria)}. Hora al 50%: ${formatClp(ejemplo1.valorHoraExtra50)}. Hora al 100%: ${formatClp(ejemplo1.valorHoraExtra100)}.`,
          resultLabel: `Total bruto horas extra: ${formatClp(ejemplo1.totalHorasExtra)}`,
        },
        {
          title: `Ejemplo 2: Jornada parcial 30h con sueldo ${formatClp(700_000)}`,
          description: `La hora ordinaria resulta en ${formatClp(ejemplo2.valorHoraOrdinaria)} y cada hora al 50% en ${formatClp(ejemplo2.valorHoraExtra50)}.`,
          resultLabel: `6 horas al 50%: ${formatClp(ejemplo2.totalHorasExtra)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Dividir el sueldo mensual por 180 horas directamente",
          description:
            "Con la reducción de jornada a 42 horas (y luego 40 horas), dividir por 180 entrega un valor inferior al que exige la fórmula oficial de la Dirección del Trabajo.",
        },
        {
          title: "Calcular horas extra usando solo el mínimo cuando existen comisiones o bonos fijos",
          description:
            "Si tu remuneración tiene sueldo base inferior al mínimo o componentes fijos que integran el cálculo según contrato, revisa la base aplicable.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Código del Trabajo, Arts. 30, 31 y 32",
          detail: "Establece el límite de 2 horas diarias, pacto escrito y recargo mínimo del 50% sobre el sueldo convenido.",
          url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
          linkLabel: "Ver Código del Trabajo en BCN",
        },
        {
          title: "Dirección del Trabajo (dt.gob.cl)",
          detail: "Fórmula de cálculo de hora ordinaria para trabajadores con sueldo mensual y compensación por feriado (Ley 21.561).",
          url: "https://www.dt.gob.cl/portal/1626/w3-channel.html",
          linkLabel: "Consultar DT",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-jornada-ley-40-horas",
          title: "Calculadora Ley 40 horas",
          description: "Revisa la jornada semanal máxima vigente y su reducción diaria.",
        },
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Suma tus horas extra al bruto para estimar tu pago líquido.",
        },
        {
          href: "/herramientas/calculadora-sueldo-minimo",
          title: "Calculadora de sueldo mínimo",
          description: "Calcula el valor mínimo legal de la hora ordinaria.",
        },
      ]}
      programbiCampaign="calculadora-horas-extra"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <HorasExtraCalc />
    </ToolPageShell>
  )
}

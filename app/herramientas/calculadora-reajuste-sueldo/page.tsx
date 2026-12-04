import { ReajusteSueldoCalc } from "@/components/calculators/reajuste-sueldo-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import {
  calcularReajusteSueldo,
  formatClp,
  LABOR_PARAMS,
} from "@/lib/calculators/chile-laboral"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Reajuste de sueldo por IPC Chile 2026"
const DESCRIPTION =
  "Calcula el reajuste de tu sueldo por IPC acumulado en Chile 2026 y convierte tu remuneración actual y reajustada a UF y UTM."
const PATH = "/herramientas/calculadora-reajuste-sueldo"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const IPCS_REF = [2.5, 3.5, 4.2, 5.0, 6.0]

const FAQS: FaqItem[] = [
  {
    question: "¿El reajuste por IPC es obligatorio en todos los contratos en Chile?",
    answer:
      "No es automático por ley para el sector privado, salvo que esté pactado en tu contrato individual, convenio colectivo o que tu sueldo corresponda al Ingreso Mínimo Mensual.",
  },
  {
    question: "¿Cómo se aplica un reajuste semestral o anual por IPC?",
    answer:
      "Se multiplica tu sueldo vigente por (1 + porcentaje de variación del IPC acumulado del período dividido por 100).",
  },
  {
    question: "¿Dónde consulto la variación oficial del IPC en Chile?",
    answer:
      "El Instituto Nacional de Estadísticas (INE) publica mensualmente la variación del IPC en ine.gob.cl, y el Banco Central / SII publican el valor diario de la UF que refleja esa inflación.",
  },
  {
    question: "¿Es mejor pactar el sueldo en pesos con reajuste IPC o directamente en UF?",
    answer:
      "Si el contrato está en UF, tu sueldo se ajusta todos los meses según la variación del IPC del mes anterior; si está con reajuste semestral o anual, el ajuste llega acumulado al cumplirse el período.",
  },
  {
    question: "¿El reajuste por IPC aplica sobre el sueldo base o sobre los bonos?",
    answer:
      "Depende de la redacción de la cláusula contractual o convenio colectivo. Habitualmente se aplica sobre el sueldo base mensual y las asignaciones pactadas en pesos.",
  },
  {
    question: "¿Por qué si me reajustan el sueldo exactamente por el IPC puedo sentir menos poder adquisitivo?",
    answer:
      "Si el aumento nominal te hace cruzar a un tramo superior del Impuesto Único de Segunda Categoría, una parte marginal del reajuste se destinará a impuesto.",
  },
]

export default function CalculadoraReajusteSueldoPage() {
  const rows = IPCS_REF.map((ipc) => {
    const r = calcularReajusteSueldo({ sueldoActual: 1_200_000, ipcAcumuladoPct: ipc })
    return [
      `${ipc}%`,
      formatClp(r.diferenciaClp),
      formatClp(r.sueldoReajustado),
      `${r.sueldoReajustadoUf} UF`,
      `${r.sueldoReajustadoUtm} UTM`,
    ]
  })

  const ej1 = calcularReajusteSueldo({ sueldoActual: 1_100_000, ipcAcumuladoPct: 4.2 })
  const ej2 = calcularReajusteSueldo({ sueldoActual: 2_000_000, ipcAcumuladoPct: 3.8 })

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="Calculadora de reajuste de sueldo por IPC"
      description="Calcula cuánto debe subir tu remuneración para mantener su poder adquisitivo frente a la inflación (IPC) y revisa su equivalencia en UF y UTM."
      crumbLabel="Reajuste por IPC"
      paramsNote={`UF ${formatClp(LABOR_PARAMS.defaultUf)} · UTM ${formatClp(LABOR_PARAMS.defaultUtm)}`}
      tableSection={{
        title: "Tabla de referencia 2026 (sobre sueldo actual de $1.200.000)",
        subtitle: `Equivalencias calculadas con UF ${formatClp(LABOR_PARAMS.defaultUf)} y UTM ${formatClp(LABOR_PARAMS.defaultUtm)}.`,
        headers: ["IPC aplicado", "Aumento mensual", "Sueldo reajustado", "Equivalente UF", "Equivalente UTM"],
        rows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Sueldo de $1.100.000 con IPC anual de 4,2%",
          description: `El incremento nominal es de ${formatClp(ej1.diferenciaClp)} al mes (${ej1.sueldoReajustadoUf} UF).`,
          resultLabel: `Nuevo sueldo: ${formatClp(ej1.sueldoReajustado)}`,
        },
        {
          title: "Ejemplo 2: Sueldo de $2.000.000 con IPC de 3,8%",
          description: `Equivale a un alza mensual de ${formatClp(ej2.diferenciaClp)} (${ej2.sueldoReajustadoUtm} UTM).`,
          resultLabel: `Nuevo sueldo: ${formatClp(ej2.sueldoReajustado)}`,
        },
      ]}
      commonErrors={[
        {
          title: "Sumar porcentajes de IPC mensuales en vez de aplicar variación acumulada",
          description:
            "El IPC acumulado se compone de forma multiplicativa mes a mes, no sumando los porcentajes simples de cada mes.",
        },
        {
          title: "Confundir reajuste nominal con aumento real de sueldo",
          description:
            "El reajuste por IPC solo recupera la inflación pasada; un aumento real ocurre cuando el porcentaje negociado supera al IPC del período.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "Instituto Nacional de Estadísticas (INE)",
          detail: "Organismo oficial que calcula y publica mensualmente el Índice de Precios al Consumidor (IPC).",
          url: "https://www.ine.gob.cl/estadisticas/economia/indices-de-precio-e-inflacion",
          linkLabel: "Ver IPC en ine.gob.cl",
        },
        {
          title: "Servicio de Impuestos Internos (SII)",
          detail: `Valores oficiales vigentes de UF (${formatClp(LABOR_PARAMS.defaultUf)}) y UTM (${formatClp(LABOR_PARAMS.defaultUtm)}).`,
          url: "https://www.sii.cl/valores_y_fechas/uf/uf2026.htm",
          linkLabel: "Ver UF en sii.cl",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-sueldo-liquido",
          title: "Calculadora de sueldo líquido",
          description: "Calcula cuánto líquido queda de tu nuevo sueldo reajustado.",
        },
        {
          href: "/herramientas/calculadora-sueldo-minimo",
          title: "Calculadora de sueldo mínimo",
          description: "Revisa el Ingreso Mínimo Mensual vigente en 2026.",
        },
        {
          href: "/herramientas/comparador-ofertas-de-trabajo",
          title: "Comparador de ofertas de trabajo",
          description: "Compara tu sueldo reajustado frente a una oferta externa.",
        },
      ]}
      programbiCampaign="calculadora-reajuste-sueldo"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <ReajusteSueldoCalc />
    </ToolPageShell>
  )
}

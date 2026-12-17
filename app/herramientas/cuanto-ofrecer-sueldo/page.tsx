import {
  CuantoOfrecerCalc,
  type CuantoOfrecerCargo,
  type CuantoOfrecerRegion,
  type SerializedSalaryCell,
} from "@/components/calculators/cuanto-ofrecer-calc"
import { ToolPageShell } from "@/components/calculators/tool-page-shell"
import { formatClp } from "@/lib/calculators/chile-laboral"
import {
  cargos,
  groupName,
  pricesMonthLabel,
  regions,
} from "@/lib/data/official"
import { salaryCells, salarySourceNote } from "@/lib/data/views"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "¿Cuánto ofrecer de sueldo por cargo y región? Chile 2026"
const DESCRIPTION =
  "Consulta rangos salariales líquidos oficiales del INE (ESI) por cargo y región en Chile y estima el costo total empleador antes de publicar tu aviso."
const PATH = "/herramientas/cuanto-ofrecer-sueldo"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const FAQS: FaqItem[] = [
  {
    question: "¿De dónde provienen los rangos salariales de esta herramienta?",
    answer:
      "Los valores corresponden a estadísticas oficiales de la Encuesta Suplementaria de Ingresos (ESI) del Instituto Nacional de Estadísticas (INE), expresados en sueldo líquido mensual.",
  },
  {
    question: "¿Por qué algunos cruces muestran «Sin dato suficiente según umbral estadístico del INE»?",
    answer:
      "El INE exige un tamaño muestral y coeficiente de variación mínimo para publicar cada celda. Cuando una combinación de gran grupo CIUO y región no cumple ese estándar, MiApoyo.cl oculta la cifra para evitar estimaciones poco fiables.",
  },
  {
    question: "¿Qué diferencia hay entre la mediana (P50) y el rango P25–P75?",
    answer:
      "La mediana (P50) divide a las personas ocupadas del grupo en dos mitades exactas. El rango P25–P75 concentra al 50% central del mercado: P25 suele reflejar perfiles iniciales y P75 perfiles con mayor experiencia o especialización.",
  },
  {
    question: "¿El dato del INE es sueldo líquido o costo empleador?",
    answer:
      "El dato de la ESI es ingreso líquido mensual percibido por la persona ocupada. Por eso esta herramienta permite activar la estimación de costo total empleador sumando SIS, AFC, Mutual y Reforma Previsional.",
  },
]

export default function CuantoOfrecerSueldoPage() {
  const serializedCargos: CuantoOfrecerCargo[] = cargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    groupCode: c.dataGroup.code,
    groupName: groupName(c.dataGroup.code),
  }))

  const serializedRegions: CuantoOfrecerRegion[] = regions.map((r) => ({
    slug: r.slug,
    name: r.name,
  }))

  const uniqueGroupCodes = Array.from(new Set(cargos.map((c) => c.dataGroup.code)))
  const regionSlugs = ["nacional", ...regions.map((r) => r.slug)]

  const salaryMap: Record<string, SerializedSalaryCell> = {}
  for (const code of uniqueGroupCodes) {
    for (const reg of regionSlugs) {
      const cells = salaryCells(code, reg)
      if (!cells) continue
      const publishable = cells.p50 !== null
      const note = salarySourceNote(cells.estimate)
      salaryMap[`${code}::${reg}`] = {
        p10: publishable ? cells.p10 : null,
        p25: publishable ? cells.p25 : null,
        p50: publishable ? cells.p50 : null,
        p75: publishable ? cells.p75 : null,
        p90: publishable ? cells.p90 : null,
        referencePeriod: cells.estimate.provenance.referencePeriod,
        pricesMonth: pricesMonthLabel(cells.estimate.pricesMonth),
        sourceNote: `${note.sourceName} (${note.series})`,
        hasRange: publishable && cells.hasRange,
        publishable,
      }
    }
  }

  const refGroups = ["1", "2", "3", "4", "5", "7", "8", "9"]
  const tableRows = refGroups
    .map((code) => {
      const c = salaryCells(code, "nacional")
      if (!c || c.p50 === null) return null
      return [
        `${code} · ${groupName(code)}`,
        c.p25 !== null ? formatClp(c.p25) : "Sin dato",
        formatClp(c.p50),
        c.p75 !== null ? formatClp(c.p75) : "Sin dato",
      ]
    })
    .filter((row): row is string[] => row !== null)

  const sampleTech = salaryCells("2", "nacional")
  const sampleService = salaryCells("5", "nacional")

  return (
    <ToolPageShell
      seoTitle={TITLE}
      seoDescription={DESCRIPTION}
      path={PATH}
      title="¿Cuánto ofrecer de sueldo?"
      description="Consulta la mediana y los rangos líquidos oficiales del INE (ESI) por cargo y región en Chile, y estima el costo total empresa."
      crumbLabel="¿Cuánto ofrecer?"
      paramsNote="Datos oficiales INE ESI (solo celdas que cumplen umbral estadístico)"
      tableSection={{
        title: "Referencia nacional por gran grupo ocupacional CIUO-08.cl (INE ESI)",
        subtitle: "Sueldo líquido mensual en pesos reales según última Encuesta Suplementaria de Ingresos.",
        headers: ["Gran grupo CIUO", "P25 líquido", "Mediana (P50)", "P75 líquido"],
        rows: tableRows,
      }}
      examples={[
        {
          title: "Ejemplo 1: Profesional universitario (Grupo CIUO 2, Nacional)",
          description: sampleTech?.p50
            ? `La mediana nacional oficial del grupo es ${formatClp(sampleTech.p50)} líquidos, con rango P25–P75 entre ${sampleTech.p25 ? formatClp(sampleTech.p25) : "N/D"} y ${sampleTech.p75 ? formatClp(sampleTech.p75) : "N/D"}.`
            : "Consulta el detalle nacional para profesionales universitarios y estima el costo empresa.",
          resultLabel: sampleTech?.p50 ? `Mediana nacional: ${formatClp(sampleTech.p50)}` : "Referencia oficial INE",
        },
        {
          title: "Ejemplo 2: Trabajadores de servicios y comercio (Grupo CIUO 5)",
          description: sampleService?.p50
            ? `La mediana nacional del grupo alcanza ${formatClp(sampleService.p50)} líquidos. Activa el cálculo de costo empleador para presupuestar SIS, AFC, Mutual y Reforma.`
            : "Compara el rango regional contra la referencia nacional antes de publicar.",
          resultLabel: sampleService?.p50 ? `Mediana nacional: ${formatClp(sampleService.p50)}` : "Referencia oficial INE",
        },
      ]}
      commonErrors={[
        {
          title: "Confundir sueldo líquido de referencia con costo total empresa",
          description:
            "La ESI mide ingreso líquido del trabajador. El presupuesto de contratación debe considerar además las cotizaciones legales y aportes patronales.",
        },
        {
          title: "Usar cifras regionales con muestra insuficiente",
          description:
            "Cuando una región no supera el umbral estadístico del INE, es preferible usar la referencia nacional como punto de partida.",
        },
      ]}
      faqs={FAQS}
      legalBasis={[
        {
          title: "INE — Encuesta Suplementaria de Ingresos (ESI)",
          detail: "Fuente oficial de ingresos laborales líquidos por gran grupo ocupacional CIUO y región en Chile.",
          url: "https://www.ine.gob.cl",
          linkLabel: "Ver ine.gob.cl",
        },
        {
          title: "Superintendencia de Pensiones / AFC / Ley 16.744",
          detail: "Base normativa utilizada para estimar el sobrecosto patronal (SIS, AFC empleador, Mutual y Reforma).",
          url: "https://www.spensiones.cl",
          linkLabel: "Ver spensiones.cl",
        },
      ]}
      siblingTools={[
        {
          href: "/herramientas/calculadora-costo-empleador",
          title: "Calculadora de costo empleador",
          description: "Desglose completo de SIS, AFC, Mutual adicional y gratificación Art. 50.",
        },
        {
          href: "/herramientas/generador-descripcion-cargo",
          title: "Generador de descripción de cargo",
          description: "Redacta responsabilidades, requisitos y beneficios para tu vacante.",
        },
        {
          href: "/herramientas/plantilla-aviso-empleo",
          title: "Plantilla de aviso por cargo",
          description: "Descarga el aviso completo en .txt o Word (.docx) con el rango definido.",
        },
      ]}
      programbiCampaign="cuanto-ofrecer-sueldo"
      programbiCourse="excel"
      programbiPath="/cursos/excel"
    >
      <CuantoOfrecerCalc
        cargos={serializedCargos}
        regions={serializedRegions}
        salaryMap={salaryMap}
      />
    </ToolPageShell>
  )
}

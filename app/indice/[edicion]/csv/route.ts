import { edicionDatos } from "@/content/indice/datos"
import { edicionPath, getEdicion, LICENSE } from "@/content/indice/ediciones"
import { siteConfig } from "@/lib/site"

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ""
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ edicion: string }> },
) {
  const { edicion: slug } = await context.params
  const edicion = getEdicion(slug)
  const datos = edicionDatos(slug)
  if (!edicion || !datos) {
    return new Response("Edición no encontrada", { status: 404 })
  }

  const lines: string[] = [
    `# Índice MiApoyo, ${edicion.mes}`,
    `# Publicado: ${edicion.publishedAt}`,
    `# Fuente: MiApoyo.cl (${siteConfig.url}${edicionPath(edicion.slug)}) a partir de datos oficiales del INE`,
    `# Licencia: ${LICENSE.name} (${LICENSE.url})`,
    "seccion,categoria,valor,unidad,variacion_12m,fuente,periodo",
  ]

  for (const row of datos.salaryByRegion) {
    lines.push(
      [
        "sueldos_region",
        row.region,
        row.p50,
        "CLP_liquido_oct_2026",
        "",
        datos.salaryNote.sourceName,
        datos.salaryNote.period,
      ]
        .map(csvEscape)
        .join(","),
    )
  }

  for (const row of datos.unemploymentByRegion) {
    lines.push(
      [
        "desempleo_region",
        row.region,
        row.rate,
        "porcentaje",
        row.yearChangePp ?? "",
        datos.unemploymentNote.sourceName,
        datos.unemploymentNote.period,
      ]
        .map(csvEscape)
        .join(","),
    )
  }

  for (const row of datos.employedByGroup) {
    lines.push(
      [
        "ocupados_grupo",
        row.name,
        row.employed,
        "personas",
        row.yearChange ?? "",
        datos.employedNote.sourceName,
        datos.employedNote.period,
      ]
        .map(csvEscape)
        .join(","),
    )
  }

  const csv = `\uFEFF${lines.join("\n")}\n`

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="miapoyo-indice-${edicion.slug}.csv"`,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}

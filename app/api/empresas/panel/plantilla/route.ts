import { buildTemplateCsvBuffer, buildTemplateXlsx } from "@/lib/empresas/bulk-import"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const formato = url.searchParams.get("formato")?.toLowerCase() === "csv" ? "csv" : "xlsx"

  if (formato === "csv") {
    const buf = buildTemplateCsvBuffer()
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="plantilla-avisos-miapoyo.csv"',
        "Cache-Control": "public, max-age=3600",
      },
    })
  }

  const xlsxBuf = await buildTemplateXlsx()
  return new Response(new Uint8Array(xlsxBuf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-avisos-miapoyo.xlsx"',
      "Cache-Control": "public, max-age=3600",
    },
  })
}

import { searchSuggestions } from "@/lib/jobs/suggestions"

/** Sugerencias para completar lo que se escribe en el buscador de empleos (cargos, habilidades y empresas con avisos vigentes). */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 80)
  const suggestions = await searchSuggestions(q)
  return Response.json(
    { q, suggestions },
    {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
        "X-Robots-Tag": "noindex",
      },
    },
  )
}

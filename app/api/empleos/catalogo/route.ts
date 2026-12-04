import { getSearchCatalog } from "@/lib/jobs/catalog"
import { offerIdPattern } from "@/lib/jobs/catalog-model"

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("oferta")
  const headers = {
    "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    "X-Robots-Tag": "noindex",
  }
  if (id !== null && !offerIdPattern.test(id)) {
    return Response.json({ message: "Identificador de oferta inválido." }, { status: 400, headers })
  }
  const catalog = await getSearchCatalog()
  if (!id) {
    return Response.json(
      {
        ...catalog,
        offers: catalog.offers.map((offer) => ({
          ...offer,
          description: offer.description.slice(
            0,
            offer.fullDescriptionAllowed === false || offer.source.id === "getonboard" ? 280 : 420,
          ),
        })),
      },
      { headers },
    )
  }
  const offer = catalog.offers.find((item) => item.id === id)
  return offer
    ? Response.json({ offer }, { headers })
    : Response.json({ message: "La oferta ya no está disponible en el catálogo." }, { status: 404, headers })
}

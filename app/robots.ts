import type { MetadataRoute } from "next"
import { SITE_INDEXING } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"

// Rutas privadas o de estado de la app: nunca se rastrean (P5, P6, P7).
const PRIVATE = ["/panel", "/api/", "/curriculum/resultado", "/asistente/conversacion"]

export default function robots(): MetadataRoute.Robots {
  if (!SITE_INDEXING) {
    // Antes del lanzamiento (o en staging): nada se rastrea.
    return { rules: [{ userAgent: "*", disallow: "/" }] }
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  }
}

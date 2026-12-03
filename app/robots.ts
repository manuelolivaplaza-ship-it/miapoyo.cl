import type { MetadataRoute } from "next"
import { SITE_INDEXING } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"

// Rutas privadas, de autenticación parametrizada o de estado interno: nunca se rastrean.
const PRIVATE = [
  "/app",
  "/app/",
  "/panel",
  "/api/",
  "/auth/",
  "/cv/crear/editor",
  "/empleos/mis-ofertas",
  "/empleos/avisos",
  "/curriculum/resultado",
  "/asistente/conversacion",
  "/recuperar-clave",
  "/nueva-clave",
  "/registro?",
  "/ingresar?",
]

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

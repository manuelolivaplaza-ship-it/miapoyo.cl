import type { MetadataRoute } from "next"
import { SITE_INDEXING } from "@/lib/seo/indexing"
import { siteConfig } from "@/lib/site"

// Rutas privadas, de autenticación parametrizada o de estado interno: nunca se rastrean.
const PRIVATE = [
  "/app",
  "/app/",
  "/panel",
  "/empresas/panel",
  "/empresas/panel/",
  "/api/",
  "/auth/",
  "/cv/crear/editor",
  "/empleos/mis-ofertas",
  "/empleos/avisos",
  "/empleos/publicar",
  "/empleos/verificar",
  "/curriculum/resultado",
  "/asistente/conversacion",
  "/recuperar-clave",
  "/nueva-clave",
  "/registro?",
  "/ingresar?",
]

export default function robots(): MetadataRoute.Robots {
  if (SITE_INDEXING) {
    return {
      rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }],
      sitemap: `${siteConfig.url}/sitemap.xml`,
      host: siteConfig.url,
    }
  }
  if (process.env.VERCEL_ENV === "preview") {
    // En vistas previas permitimos el rastreo para que Google pueda leer la directiva noindex.
    return { rules: [{ userAgent: "*", allow: "/" }] }
  }
  // Antes del lanzamiento (o en staging): nada se rastrea.
  return { rules: [{ userAgent: "*", disallow: "/" }] }
}

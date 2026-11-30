import { siteConfig } from "@/lib/site"

type Schema = Record<string, unknown>

interface WebAppOptions {
  name: string
  description: string
  /** Ruta de la herramienta, por ejemplo "/curriculum". */
  path: string
}

/**
 * WebApplication de una herramienta gratuita. Sin AggregateRating: no hay valoraciones reales.
 */
export function webApplicationSchema({ name, description, path }: WebAppOptions): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    description,
    url: `${siteConfig.url}${path}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "es-CL",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
    provider: { "@id": `${siteConfig.url}/#organization` },
  }
}

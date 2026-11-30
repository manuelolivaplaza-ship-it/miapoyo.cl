import { siteConfig } from "@/lib/site"

type Schema = Record<string, unknown>

/** WebApplication gratuita de /alertas. Sin precios ni valoraciones. */
export function alertasWebApplicationSchema(): Schema {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${siteConfig.url}/alertas#app`,
    name: "Alertas de empleo de MiApoyo",
    url: `${siteConfig.url}/alertas`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Cualquiera con navegador web",
    inLanguage: "es-CL",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
    publisher: { "@id": `${siteConfig.url}/#organization` },
  }
}

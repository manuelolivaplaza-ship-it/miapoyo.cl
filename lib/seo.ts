import type { Metadata } from "next"
import { robotsFor } from "./seo/indexing"
import { siteConfig } from "./site"

interface PageSeo {
  /** Sin el sufijo « · MiApoyo». Mantén title + sufijo bajo 60 caracteres. */
  title: string
  /** Máximo 155 caracteres. */
  description: string
  /** Ruta canónica, por ejemplo "/sueldos/analista-de-datos". */
  path: string
  /** true para páginas con datos de ejemplo, privadas o de cuenta. */
  noindex?: boolean
  /** Línea pequeña sobre el título en la imagen OG. */
  ogKicker?: string
}

export const TITLE_SUFFIX = " · MiApoyo"

export function ogImageUrl(title: string, kicker?: string) {
  const params = new URLSearchParams({ title })
  if (kicker) params.set("kicker", kicker)
  return `/og?${params.toString()}`
}

export function buildMetadata({ title, description, path, noindex, ogKicker }: PageSeo): Metadata {
  if (process.env.NODE_ENV === "development") {
    const full = title + TITLE_SUFFIX
    if (full.length > 60) console.warn(`[seo] title de ${full.length} caracteres en ${path}`)
    if (description.length > 155) console.warn(`[seo] description de ${description.length} caracteres en ${path}`)
  }
  const image = ogImageUrl(title, ogKicker)
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: robotsFor(!noindex),
    openGraph: {
      type: "website",
      locale: siteConfig.locale,
      siteName: siteConfig.name,
      url: path,
      title: title + TITLE_SUFFIX,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title: title + TITLE_SUFFIX,
      description,
      images: [image],
    },
  }
}

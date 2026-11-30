import { getAuthor } from "@/content/autores"
import type { Guide } from "@/content/guias/types"
import { ogImageUrl } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

type Schema = Record<string, unknown>

const orgRef = { "@id": `${siteConfig.url}/#organization` }

function personSchema(slug: string): Schema | null {
  const a = getAuthor(slug)
  if (!a) return null
  return {
    "@type": "Person",
    name: a.name,
    jobTitle: a.jobTitle,
    url: `${siteConfig.url}/autores/${a.slug}`,
    worksFor: { "@type": "Organization", name: a.worksFor },
    ...(a.sameAs.length > 0 ? { sameAs: a.sameAs } : {}),
  }
}

/**
 * Article de una guía. El autor es Person solo si existe en content/autores.ts;
 * si no, la autoría es la organización MiApoyo (válido para Google). Sin HowTo.
 */
export function guideArticleSchema(guide: Guide): Schema {
  const author = guide.authorSlug ? personSchema(guide.authorSlug) : null
  const reviewer = guide.reviewerSlug ? personSchema(guide.reviewerSlug) : null
  const url = `${siteConfig.url}/guias/${guide.slug}`
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    mainEntityOfPage: url,
    headline: guide.h1,
    description: guide.description,
    inLanguage: "es-CL",
    author: author ?? orgRef,
    ...(reviewer ? { reviewedBy: reviewer } : {}),
    publisher: orgRef,
    ...(guide.datePublished ? { datePublished: guide.datePublished } : {}),
    dateModified: guide.dateModified,
    image: `${siteConfig.url}${ogImageUrl(guide.title, "Guías")}`,
  }
}

export function guideBreadcrumbItems(guide: Guide) {
  return [
    { name: "Inicio", path: "/" },
    { name: "Guías", path: "/guias" },
    { name: guide.h1, path: `/guias/${guide.slug}` },
  ]
}

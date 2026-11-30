export interface SitemapUrl {
  /** Ruta absoluta del sitio, por ejemplo "/sueldos/region/biobio". */
  path: string
  /** Fecha real del último cambio de contenido o datos (AAAA-MM-DD). Debe coincidir con dateModified. */
  lastmod: string
}

export type SitemapSegment = () => SitemapUrl[]

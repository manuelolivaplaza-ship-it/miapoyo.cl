import Link from "next/link"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { INDICE_OFFERS_MIN, INDICE_SOURCES_MIN } from "@/content/indice/datos"
import { edicionPath, latestEdicion, LICENSE, PUBLICATION_RULE } from "@/content/indice/ediciones"
import umbralesConfig from "@/data/config/umbrales.json"
import { formatNumber } from "@/lib/format"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Metodología del Índice MiApoyo",
  description:
    "Fuentes oficiales del INE, criterios de calidad estadística, regla de publicación mensual, licencia CC BY-SA 4.0 y umbrales de ofertas.",
  path: "/indice/metodologia",
  ogKicker: "Índice MiApoyo",
})

const link = "underline underline-offset-4 hover:no-underline"

export default function IndiceMetodologiaPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Índice MiApoyo", path: "/indice" },
          { name: "Metodología", path: "/indice/metodologia" },
        ])}
      />
      <PageHeader
        title="Metodología del Índice MiApoyo"
        description="Cómo construimos cada edición mensual, qué estándares estadísticos exigimos y cuándo incluimos datos de ofertas."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/indice", label: "Índice MiApoyo" },
        ]}
      />

      <div className="container-page space-y-12 py-10">
        <section aria-labelledby="fuentes-oficiales" className="max-w-2xl space-y-3">
          <h2 id="fuentes-oficiales" className="text-xl font-semibold">
            1. Fuentes oficiales del INE
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Las cifras macroeconómicas y salariales de cada edición provienen exclusivamente de microdatos y boletines
            oficiales del Instituto Nacional de Estadísticas (INE):
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <strong className="text-foreground">Encuesta Nacional de Empleo (ENE):</strong> tasa de desocupación
              nacional y regional por trimestre móvil, variación interanual en puntos porcentuales y personas ocupadas
              por gran grupo ocupacional (CIUO-08.CL).
            </li>
            <li>
              <strong className="text-foreground">Encuesta Suplementaria de Ingresos (ESI 2025):</strong> sueldo líquido
              mensual mediano de la ocupación principal, nacional, por región y por gran grupo ocupacional.
            </li>
            <li>
              <strong className="text-foreground">Índice de Precios al Consumidor (IPC):</strong> ajuste de los ingresos
              de la ESI 2025 a pesos de octubre de 2026 para mantener comparabilidad en moneda constante.
            </li>
          </ul>
        </section>

        <section aria-labelledby="estandar-calidad" className="max-w-2xl space-y-3">
          <h2 id="estandar-calidad" className="text-xl font-semibold">
            2. Estándar de calidad estadística
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Aplicamos el {umbralesConfig.standardName}. Solo publicamos estimaciones clasificadas como «fiables»: al menos{" "}
            {umbralesConfig.minN} observaciones muestrales, {umbralesConfig.minGdl} grados de libertad y coeficiente de
            variación menor o igual a {umbralesConfig.maxCvReliable} %. Cuando una celda no cumple estos criterios,
            mostramos explícitamente «Sin dato» en lugar de imputar o extrapolar cifras.
          </p>
        </section>

        <section aria-labelledby="ofertas-propias" className="max-w-2xl space-y-3">
          <h2 id="ofertas-propias" className="text-xl font-semibold">
            3. Umbral para datos de avisos de empleo
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            La sección de avisos vigentes en el Índice MiApoyo se activa únicamente cuando contamos con al menos{" "}
            {formatNumber(INDICE_OFFERS_MIN)} ofertas activas en Chile provenientes de al menos {INDICE_SOURCES_MIN}{" "}
            fuentes autorizadas distintas. Si no se cumple ese doble umbral en la fecha de consulta, la sección se omite
            para evitar sesgos de una sola bolsa o muestras insuficientes.
          </p>
        </section>

        <section aria-labelledby="calendario-licencia" className="max-w-2xl space-y-3">
          <h2 id="calendario-licencia" className="text-xl font-semibold">
            4. Calendario y licencia abierta
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{PUBLICATION_RULE}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Todos los CSV y gráficos del Índice se distribuyen bajo licencia{" "}
            <a href={LICENSE.url} target="_blank" rel="noopener" className={link}>
              {LICENSE.name}
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
            . Puedes reutilizarlos libremente citando «Fuente: MiApoyo.cl» con enlace a la edición y mención a la fuente
            oficial (INE).
          </p>
        </section>

        <section aria-labelledby="enlaces-metodologia" className="border-t pt-8">
          <h2 id="enlaces-metodologia" className="text-lg font-semibold">
            Explorar datos y ediciones
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href={edicionPath(latestEdicion.slug)} className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Última edición ({latestEdicion.mes})</p>
              <p className="mt-1 text-xs text-muted-foreground">Cifras, gráficos y descarga CSV.</p>
            </Link>
            <Link href="/indice" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Todas las ediciones</p>
              <p className="mt-1 text-xs text-muted-foreground">Archivo histórico del Índice MiApoyo.</p>
            </Link>
            <Link href="/prensa" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Prensa y medios</p>
              <p className="mt-1 text-xs text-muted-foreground">Resumen citable, PNG, CSV y contacto.</p>
            </Link>
            <Link href="/metodologia" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Metodología general</p>
              <p className="mt-1 text-xs text-muted-foreground">Criterios de sueldos por cargo y región.</p>
            </Link>
            <Link href="/fuentes" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Fuentes y licencias</p>
              <p className="mt-1 text-xs text-muted-foreground">Detalle de microdatos y términos de uso.</p>
            </Link>
            <Link href="/datos/descargas" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Descargas abiertas</p>
              <p className="mt-1 text-xs text-muted-foreground">Series completas en CSV con licencia abierta.</p>
            </Link>
            <Link href="/sueldos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Sueldos en Chile</p>
              <p className="mt-1 text-xs text-muted-foreground">Fichas por cargo, grupo y región.</p>
            </Link>
            <Link href="/empleos" className="rounded-xl border p-4 hover:bg-muted/40">
              <p className="text-sm font-semibold">Buscador de empleos</p>
              <p className="mt-1 text-xs text-muted-foreground">Ofertas vigentes en fuentes autorizadas.</p>
            </Link>
          </div>
        </section>
      </div>
    </>
  )
}

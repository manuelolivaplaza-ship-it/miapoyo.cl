import Link from "next/link"
import { EMBED_CHARTS, embedChartIds } from "@/components/embed/charts"
import { CopyCitation } from "@/components/site/copy-citation"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { SourceNote } from "@/components/site/source-note"
import { edicionDatos } from "@/content/indice/datos"
import {
  edicionCsvParts,
  edicionCsvPath,
  edicionPath,
  latestEdicion,
  LICENSE,
  PUBLICATION_RULE,
} from "@/content/indice/ediciones"
import { longDate } from "@/lib/data/official"
import { formatPp, formatSignedNumber } from "@/lib/data/views"
import { formatCLP, formatNumber, formatRate } from "@/lib/format"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

export const metadata = buildMetadata({
  title: "Prensa: cifras, datos y logo",
  description:
    "Cifras citables del Índice MiApoyo, descargas en CSV y PNG, logo, licencia de uso y calendario de publicación para medios.",
  path: "/prensa",
  ogKicker: "Prensa",
})

const link = "underline underline-offset-4 hover:no-underline"
const downloadClass = "flex min-h-12 items-center rounded-xl border px-4 py-3 text-sm font-medium hover:bg-muted/40"

export default function PrensaPage() {
  const edicion = latestEdicion
  const d = edicionDatos(edicion.slug)
  if (!d) throw new Error("Falta la edición más reciente del índice")
  const url = `${siteConfig.url}${edicionPath(edicion.slug)}`
  const citation = `Fuente: MiApoyo.cl, Índice MiApoyo ${edicion.mes} (${url}), a partir de datos del INE.`
  const hi = d.salaryByRegion[0]
  const lo = d.salaryByRegion[d.salaryByRegion.length - 1]
  const uSorted = [...d.unemploymentByRegion].sort((a, b) => b.rate - a.rate)
  const uHi = uSorted[0]
  const uLo = uSorted[uSorted.length - 1]
  const totalEmployed = d.employedByGroup.reduce((acc, g) => acc + g.employed, 0)
  const topGroup = [...d.employedByGroup]
    .filter((g) => g.yearChange !== null)
    .sort((a, b) => (b.yearChange ?? 0) - (a.yearChange ?? 0))[0]
  const pressEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || siteConfig.contactEmail

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Prensa", path: "/prensa" },
        ])}
      />
      <PageHeader
        title="Prensa"
        description="Cifras que puedes citar, datos y gráficos que puedes usar con crédito, y el logo de MiApoyo."
      />
      <div className="container-page space-y-14 py-10">
        <section aria-labelledby="ultima" className="space-y-4">
          <h2 id="ultima" className="text-xl font-semibold">
            Última edición: {edicion.mes}
          </h2>
          <p className="text-muted-foreground">
            Publicada el {longDate(edicion.publishedAt)}.{" "}
            <Link href={edicionPath(edicion.slug)} className={link}>
              Ver la edición completa
            </Link>
            .
          </p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {d.national && (
              <li className="rounded-xl border p-5">
                <p className="text-sm text-muted-foreground">Desempleo en Chile, {d.quarter}</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">{formatRate(d.national.rate)}</p>
                {d.national.yearChangePp !== null && (
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {formatPp(d.national.yearChangePp)} frente al mismo trimestre de 2025.
                  </p>
                )}
              </li>
            )}
            <li className="rounded-xl border p-5">
              <p className="text-sm text-muted-foreground">Sueldo líquido mediano de las personas ocupadas</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{formatCLP(d.nationalMedian)}</p>
              <p className="mt-1 text-sm text-muted-foreground">Pesos de octubre de 2026, ESI 2025.</p>
            </li>
            {hi && lo && (
              <li className="rounded-xl border p-5">
                <p className="text-sm text-muted-foreground">Brecha regional de sueldos medianos</p>
                <p className="mt-1 tabular-nums">
                  Más alto: <strong>{hi.region}</strong> ({formatCLP(hi.p50)}). Más bajo: <strong>{lo.region}</strong> (
                  {formatCLP(lo.p50)}).
                </p>
              </li>
            )}
            {uHi && uLo && (
              <li className="rounded-xl border p-5">
                <p className="text-sm text-muted-foreground">Desempleo regional ({d.quarter})</p>
                <p className="mt-1 tabular-nums">
                  Mayor tasa: <strong>{uHi.region}</strong> ({formatRate(uHi.rate)}). Menor tasa:{" "}
                  <strong>{uLo.region}</strong> ({formatRate(uLo.rate)}).
                </p>
              </li>
            )}
            <li className="rounded-xl border p-5 sm:col-span-2">
              <p className="text-sm text-muted-foreground">Personas ocupadas por grupo ocupacional ({d.quarter})</p>
              <p className="mt-1 tabular-nums">
                Total en grupos con dato fiable: <strong>{formatNumber(totalEmployed)}</strong> personas.
                {topGroup && topGroup.yearChange !== null
                  ? ` Mayor alza interanual: ${topGroup.name} (${formatSignedNumber(topGroup.yearChange)}).`
                  : ""}
              </p>
            </li>
          </ul>
          <SourceNote note={d.unemploymentNote} />
          <SourceNote note={d.salaryNote} />
          <SourceNote note={d.employedNote} />
        </section>

        <section aria-labelledby="citar" className="max-w-2xl space-y-3">
          <h2 id="citar" className="text-xl font-semibold">
            Cómo citar
          </h2>
          <p className="text-muted-foreground">
            Usa la cifra con su fuente oficial y agrega el crédito con enlace a la edición:
          </p>
          <div className="space-y-3 rounded-xl border bg-muted/40 p-4 sm:p-5">
            <p className="text-sm leading-relaxed text-foreground">{citation}</p>
            <CopyCitation text={citation} label={`Índice MiApoyo ${edicion.mes}`} />
          </div>
        </section>

        <section aria-labelledby="descargas" className="space-y-4">
          <h2 id="descargas" className="text-xl font-semibold">
            Descargas
          </h2>
          <div>
            <h3 className="text-base font-medium">Datos (CSV)</h3>
            <div className="mt-3">
              <a
                href={`/indice/${edicion.slug}.csv`}
                download
                className="inline-flex min-h-12 items-center rounded-xl border border-foreground bg-foreground px-4 py-3 text-sm font-semibold text-background hover:bg-foreground/90"
              >
                Edición completa {edicion.slug} (CSV)
              </a>
            </div>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {edicionCsvParts.map(({ part, label }) => (
                <li key={part}>
                  <a href={edicionCsvPath(edicion.slug, part)} download className={downloadClass}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-base font-medium">Gráficos (PNG)</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {embedChartIds.map((id) => (
                <li key={id}>
                  <a href={`/prensa/graficos/${id}.png`} download className={downloadClass}>
                    {EMBED_CHARTS[id].title}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">
              Cada gráfico lleva la fuente, el periodo, la licencia y el crédito dentro de la imagen. También hay versión
              insertable (iframe) en la{" "}
              <Link href={edicionPath(edicion.slug)} className={link}>
                edición
              </Link>
              .
            </p>
          </div>
        </section>

        <section aria-labelledby="licencia" className="max-w-2xl space-y-3">
          <h2 id="licencia" className="text-xl font-semibold">
            Licencia
          </h2>
          <p>
            Los datos y gráficos del Índice MiApoyo se publican con licencia{" "}
            <a href={LICENSE.url} target="_blank" rel="noopener" className={link}>
              {LICENSE.name}
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
            . Puedes copiarlos, adaptarlos y publicarlos, también con fines comerciales, si cumples tres cosas: citar
            «Fuente: MiApoyo.cl» con enlace a la página de origen, nombrar la fuente oficial (INE) y compartir tus
            derivados con la misma licencia. Esa última condición viene de la licencia de los datos del INE.
          </p>
        </section>

        <section aria-labelledby="calendario" className="max-w-2xl space-y-3">
          <h2 id="calendario" className="text-xl font-semibold">
            Calendario de publicación
          </h2>
          <p>{PUBLICATION_RULE}</p>
          <p className="text-sm text-muted-foreground">
            Próxima edición: diciembre de 2026 (día hábil siguiente al boletín mensual de la ENE del INE). Puedes
            revisar todas las entregas en{" "}
            <Link href="/indice" className={link}>
              archivo del Índice MiApoyo
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="metodologia" className="max-w-2xl space-y-3">
          <h2 id="metodologia" className="text-xl font-semibold">
            Metodología y boilerplate
          </h2>
          <p>
            Usamos solo estimaciones que cumplen el estándar de calidad del INE y mostramos «sin dato» donde falta.{" "}
            <Link href="/indice/metodologia" className={link}>
              Lee la metodología del Índice
            </Link>
            , la{" "}
            <Link href="/metodologia" className={link}>
              metodología general
            </Link>
            , la lista de{" "}
            <Link href="/fuentes" className={link}>
              fuentes y licencias
            </Link>{" "}
            y las{" "}
            <Link href="/datos/descargas" className={link}>
              descargas abiertas
            </Link>
            .
          </p>
          <div className="rounded-xl border bg-muted/30 p-4 text-sm leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Sobre MiApoyo.cl (boilerplate para medios)</p>
            <p className="mt-1">
              MiApoyo.cl es una plataforma chilena de información laboral gratuita operada por{" "}
              <Link href="/quienes-somos" className={link}>
                ProgramBI
              </Link>
              . Reúne{" "}
              <Link href="/sueldos" className={link}>
                sueldos por cargo y región
              </Link>
              , cifras de{" "}
              <Link href="/datos/desempleo" className={link}>
                desempleo oficial del INE
              </Link>
              ,{" "}
              <Link href="/herramientas" className={link}>
                calculadoras laborales
              </Link>{" "}
              y un{" "}
              <Link href="/empleos" className={link}>
                buscador de empleos
              </Link>{" "}
              con fuentes autorizadas.
            </p>
          </div>
        </section>

        <section aria-labelledby="logo" className="space-y-4">
          <h2 id="logo" className="text-xl font-semibold">
            Logo
          </h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/marca/logo-miapoyo.png"
            alt="Logo de MiApoyo, en negro sobre blanco"
            width={640}
            height={152}
            className="h-14 w-auto rounded-xl border bg-white px-5 py-3 object-contain"
          />
          <p>
            <a href="/marca/logo-miapoyo.png" download className={link}>
              Descargar logo (PNG)
            </a>
          </p>
        </section>
        {pressEmail && (
          <section aria-labelledby="contacto-prensa" className="max-w-2xl space-y-3">
            <h2 id="contacto-prensa" className="text-xl font-semibold">
              Contacto para medios
            </h2>
            <p className="text-muted-foreground">
              Para consultas editoriales o verificación de cifras, escribe a{" "}
              <a href={`mailto:${pressEmail}`} className={link}>
                {pressEmail}
              </a>
              .
            </p>
          </section>
        )}
      </div>
    </>
  )
}

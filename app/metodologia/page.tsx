import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import cadenceJson from "@/data/config/cadencia.json"
import { datasetLd } from "@/lib/data/dataset-ld"
import { changelog, datasets, getSource, ipc, lastUpdated, longDate, pricesMonthLabel, thresholds } from "@/lib/data/official"
import type { SourceId } from "@/lib/data/schema"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Cómo calculamos los datos de MiApoyo",
  description:
    "Fuentes, fórmulas, umbrales de calidad y límites de cada cifra de MiApoyo: sueldos, desempleo e informalidad con datos del INE. Todo verificable.",
  path: "/metodologia",
  ogKicker: "Metodología",
})

const PATH = "/metodologia"

const toc = [
  ["fuentes", "Fuentes"],
  ["sueldos", "Cómo calculamos los sueldos"],
  ["ipc", "Pesos reales (IPC)"],
  ["ciuo", "Ocupaciones (CIUO)"],
  ["umbrales", "Umbrales de calidad"],
  ["desempleo", "Desempleo"],
  ["ocupados", "Personas ocupadas"],
  ["informalidad", "Informalidad"],
  ["carreras", "Carreras"],
  ["habilidades", "Habilidades"],
  ["limitaciones", "Limitaciones"],
  ["validacion", "Validación"],
  ["cadencia", "Cadencia de actualización"],
  ["cambios", "Registro de cambios"],
  ["licencia", "Licencia de los datos"],
] as const

const cadence = cadenceJson as {
  sourceId: SourceId
  sourceCadence: string
  update: string
  command: string | null
}[]

const dec = (n: number, digits: number) =>
  new Intl.NumberFormat("es-CL", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-24 border-t pt-8 first:border-t-0 first:pt-0">
      <h2 id={`${id}-t`} className="text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="mt-4 space-y-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:no-underline [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  )
}

function Term({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b py-3 last:border-b-0 sm:grid-cols-[14rem_1fr] sm:gap-6">
      <dt className="font-medium">{label}</dt>
      <dd className="text-muted-foreground">{children}</dd>
    </div>
  )
}

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
      <span className="sr-only"> (abre en una pestaña nueva)</span>
    </a>
  )
}

export default function MetodologiaPage() {
  const updated = lastUpdated([PATH]) ?? [...changelog].map((c) => c.date).sort().at(-1) ?? ""
  const sortedIpc = [...ipc].sort((a, b) => a.month.localeCompare(b.month))
  const ipcBase = sortedIpc.find((i) => i.month === "2025-10")
  const ipcNow = sortedIpc.at(-1)
  const factor = ipcBase && ipcNow ? ipcNow.index / ipcBase.index : null
  const nowLabel = ipcNow ? pricesMonthLabel(ipcNow.month) : "octubre de 2026"
  const esi = getSource("ine-esi")
  const sortedChangelog = [...changelog].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Metodología", path: PATH },
          ]),
          ...datasets.map(datasetLd),
        ]}
      />
      <PageHeader
        title="Cómo calculamos los datos de MiApoyo"
        description="De dónde sale cada cifra, qué cuenta como estimación confiable y qué límites tiene. Si algo no cumple el estándar, lo mostramos como «sin dato suficiente»."
        crumbs={[{ href: "/", label: "Inicio" }]}
      >
        <p className="mt-4 text-sm text-muted-foreground">
          Última actualización: <time dateTime={updated}>{updated ? longDate(updated) : "sin fecha"}</time>
        </p>
      </PageHeader>

      <div className="container-page grid gap-10 py-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
        <nav aria-label="Contenido de la página" className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="text-sm font-medium">En esta página</h2>
          <ol className="mt-3 grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2 lg:grid-cols-1">
            {toc.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-flex min-h-9 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="max-w-3xl space-y-10">
          <Section id="fuentes" title="Fuentes">
            <p>
              Usamos solo datos oficiales con licencia de reutilización. Hoy son tres series del INE: la Encuesta
              Suplementaria de Ingresos (ESI), la Encuesta Nacional de Empleo (ENE) y el Índice de Precios al Consumidor
              (IPC), todas bajo CC BY-SA 4.0.
            </p>
            <p>
              Las fuentes sin licencia de reutilización publicada (SENCE SABE y mifuturo/SIES) quedan «sin dato» hasta
              tener permiso. Empleos Públicos y la Bolsa Nacional de Empleo están excluidas hasta que sus términos lo
              permitan. Banco Central (BDE) está pendiente y no se usa. No extraemos datos de portales privados de
              empleo.
            </p>
            <p>
              <Link href="/fuentes">Ver la lista completa de fuentes, licencias y fechas de descarga</Link>.
            </p>
          </Section>

          <Section id="sueldos" title="Cómo calculamos los sueldos">
            <p>
              Los sueldos salen de la ESI 2025 (trabajo de campo entre octubre y diciembre de 2025). El mes de
              referencia del ingreso es el mes anterior a la entrevista, y octubre de 2025 es nuestro mes central.
            </p>
            <dl className="rounded-xl border px-4">
              <Term label="Población">
                Personas ocupadas con al menos un mes en el empleo actual (<code>ocup_ref = 1</code>).
              </Term>
              <Term label="Variable de ingreso">
                <code>ing_t_p</code>: ingreso líquido mensual de la ocupación principal. En dependientes, sueldo líquido
                más pagos variables y beneficios. En independientes, ganancia líquida más autoconsumo.
              </Term>
              <Term label="Diseño muestral">
                Factor de expansión <code>fact_cal_esi</code>, estratos <code>estrato</code> y conglomerados{" "}
                <code>conglomerado_correlativo</code>.
              </Term>
              <Term label="Mediana y percentiles">
                Regla de interpolación oficial del INE, con el orden de desempate <code>id_mediana</code>.
              </Term>
              <Term label="Errores estándar">
                Linealización de Taylor para el promedio y submuestreo bootstrap con 1.000 réplicas para los
                percentiles. Nuestro generador aleatorio no es el de la semilla en R del INE, así que los errores
                estándar de los percentiles difieren un poco de los del INE.
              </Term>
              <Term label="Resultado">
                Sueldo por gran grupo ocupacional y región: percentiles 10, 25, 50, 75 y 90 y promedio.
              </Term>
            </dl>
            <p>Son sueldos líquidos, es decir, lo que la persona recibe después de descuentos. No son sueldos brutos.</p>
            <p>
              Fuente: <External href={esi.url}>INE, Encuesta Suplementaria de Ingresos</External>.
            </p>
          </Section>

          <Section id="ipc" title="Pesos reales (IPC)">
            <p>
              Para leer los sueldos de 2025 en pesos de hoy, multiplicamos cada valor nominal por la razón entre el IPC
              de {nowLabel} y el de octubre de 2025.
            </p>
            {ipcBase && ipcNow && factor && (
              <dl className="rounded-xl border px-4">
                <Term label={`IPC de ${nowLabel}`}>
                  {dec(ipcNow.index, 2)} ({ipcNow.provenance.series})
                </Term>
                <Term label="IPC de octubre de 2025">
                  {dec(ipcBase.index, 2)} ({ipcBase.provenance.series})
                </Term>
                <Term label="Factor">
                  {dec(factor, 5)}, base anual {ipcNow.base}
                </Term>
              </dl>
            )}
            <p>
              Etiquetamos las cifras como «pesos de {nowLabel}». Usamos la razón de un solo mes, no una serie mensual
              completa.
            </p>
          </Section>

          <Section id="ciuo" title="Ocupaciones (CIUO)">
            <p>
              La ocupación se clasifica con la CIUO-08.CL. Los microdatos públicos del INE traen solo el gran grupo (un
              dígito). Por eso publicamos sueldos por gran grupo ocupacional y región, no por cargo exacto.
            </p>
            <p>
              Cada página de cargo lo dice: «Dato del grupo ocupacional …». Varios cargos comparten las cifras de su
              grupo, y lo señalamos donde ocurre.
            </p>
          </Section>

          <Section id="umbrales" title="Umbrales de calidad">
            <p>
              Aplicamos el estándar del INE (2020) para evaluar la calidad de las estimaciones en encuestas de hogares,
              tal como lo usa el manual de usuario de la ESI 2025 en su sección 6.7. Una estimación se publica solo si
              cumple todo esto:
            </p>
            <dl className="rounded-xl border px-4">
              <Term label="Casos">Al menos {thresholds.minN} registros sin ponderar.</Term>
              <Term label="Grados de libertad">
                Al menos {thresholds.minGdl}. Son los conglomerados menos los estratos del dominio.
              </Term>
              <Term label="Coeficiente de variación (CV)">
                Hasta {thresholds.maxCvReliable} %: fiable. Entre {thresholds.maxCvReliable} % y{" "}
                {thresholds.maxCvLowReliability} %: poco fiable. Sobre {thresholds.maxCvLowReliability} %: no fiable.
              </Term>
              <Term label="Proporciones">
                El error estándar debe ser como máximo la raíz cúbica de p² dividida por 9 (si p &lt; 0,5), o la raíz
                cúbica de (1 − p)² dividida por 9 (si p ≥ 0,5).
              </Term>
            </dl>
            <p>
              MiApoyo publica solo lo «{thresholds.publishQualities.join("», «")}». Lo poco fiable o no fiable aparece
              como «sin dato suficiente». El mínimo del INE ({thresholds.minN} casos) es más exigente que los 30 que
              nos habíamos propuesto, así que manda el INE.
            </p>
          </Section>

          <Section id="desempleo" title="Desempleo">
            <p>
              Tasa de desocupación = desocupados / (ocupados + desocupados). Viene de la ENE, por trimestre móvil, a
              nivel nacional y por región. Los errores estándar se calculan por linealización de Taylor y la variación
              en 12 meses compara con el mismo trimestre móvil del año anterior.
            </p>
          </Section>

          <Section id="ocupados" title="Personas ocupadas">
            <p>
              Contamos personas ocupadas por gran grupo ocupacional y región con el factor de expansión de la ENE. Cada
              cifra pasa por los mismos umbrales de calidad y se compara con el trimestre móvil de hace 12 meses.
            </p>
          </Section>

          <Section id="informalidad" title="Informalidad">
            <p>
              Tasa de informalidad = ocupados informales / ocupados. Un ocupado es informal cuando{" "}
              <code>ocup_form = 2</code> en la ENE. Se calcula por gran grupo y región, con errores estándar por
              linealización de Taylor y variación en 12 meses.
            </p>
          </Section>

          <Section id="carreras" title="Carreras">
            <p>
              No existe una tabla oficial que conecte carreras con cargos. Esa correspondencia es propia de MiApoyo. Los
              indicadores de empleabilidad e ingreso de mifuturo.cl aparecen «sin dato» hasta tener permiso de
              reutilización.
            </p>
            <p>
              Para empleabilidad por carrera, aranceles y cursos, mira{" "}
              <a
                href={programbiUrl("metodologia", "/")}
                target="_blank"
                rel="noopener"
                data-track="click_programbi"
                data-section="metodologia"
              >
                ProgramBI
                <span className="sr-only"> (abre en una pestaña nueva)</span>
              </a>
              . MiApoyo muestra sueldo por cargo y región, habilidades demandadas, trayectoria y consejos para postular.
            </p>
          </Section>

          <Section id="habilidades" title="Habilidades">
            <p>
              Las habilidades demandadas vendrían de SENCE SABE. Como SENCE no publica una licencia de reutilización,
              hoy esa información aparece como «sin dato». No la reemplazamos con estimaciones propias.
            </p>
          </Section>

          <Section id="limitaciones" title="Limitaciones">
            <ul>
              <li>Son encuestas de hogares: el ingreso es declarado por las personas, no verificado.</li>
              <li>El sueldo es líquido, no bruto.</li>
              <li>Hay rezago: la ESI es anual y se publica cerca de julio del año siguiente.</li>
              <li>Los microdatos públicos traen la ocupación solo a un dígito CIUO.</li>
              <li>Las celdas regionales con pocos casos se suprimen.</li>
              <li>La conversión a pesos reales usa la razón de un solo mes del IPC.</li>
            </ul>
          </Section>

          <Section id="validacion" title="Validación">
            <p>Antes de publicar, comparamos nuestro cálculo con los resultados que publica el INE.</p>
            <dl className="rounded-xl border px-4">
              <Term label="ESI 2025, promedio nacional">
                962.944,70 pesos, igual al INE. El error estándar (11.502,91) también coincide.
              </Term>
              <Term label="ESI 2025, mediana nacional">680.000 pesos, igual al INE.</Term>
              <Term label="ESI 2025, regiones">Promedios, casos y grados de libertad idénticos a la tabla del INE.</Term>
              <Term label="ENE agosto-octubre 2026">
                Desocupación nacional 10,0 %, Región Metropolitana 10,5 % e informalidad nacional 27,0 %, idénticas a la
                publicación del INE del 27 de noviembre de 2026.
              </Term>
            </dl>
            <p>
              Los errores estándar de los percentiles son algo distintos, por la razón explicada en la sección de
              sueldos.
            </p>
          </Section>

          <Section id="cadencia" title="Cadencia de actualización">
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[560px] text-sm">
                <caption className="sr-only">Cuándo se actualiza cada fuente</caption>
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th scope="col" className="px-4 py-3 font-medium">
                      Fuente
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Frecuencia
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Cuándo actualizamos
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cadence.map((c) => (
                    <tr key={c.sourceId} className="border-b align-top last:border-b-0">
                      <th scope="row" className="px-4 py-3 text-left font-medium">
                        {getSource(c.sourceId).name}
                      </th>
                      <td className="px-4 py-3">{c.sourceCadence}</td>
                      <td className="px-4 py-3 text-muted-foreground">{c.update}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="cambios" title="Registro de cambios">
            <ul className="!list-none !pl-0">
              {sortedChangelog.map((c) => (
                <li key={`${c.date}-${c.summary}`} className="rounded-xl border p-4">
                  <p className="text-sm font-medium">
                    <time dateTime={c.date}>{longDate(c.date)}</time>
                  </p>
                  <p className="mt-1 text-muted-foreground">{c.summary}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Fuentes: {c.sourceIds.map((id) => getSource(id).name).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="licencia" title="Licencia de los datos">
            <p>
              Los archivos de MiApoyo se publican bajo{" "}
              <External href="https://creativecommons.org/licenses/by-sa/4.0/deed.es">CC BY-SA 4.0</External>. Habíamos
              pensado en CC BY 4.0, pero los datos del INE usan CC BY-SA 4.0 y esa licencia exige que las obras derivadas
              mantengan la misma.
            </p>
            <ul>
              <li>
                Atribución: «Fuente: MiApoyo.cl» con enlace a la página de origen o a https://miapoyo.cl, más la fuente
                oficial (por ejemplo, «a partir de INE, Encuesta Suplementaria de Ingresos 2025»).
              </li>
              <li>Indica si cambiaste los datos.</li>
              <li>Comparte tus obras derivadas con la misma licencia.</li>
              <li>El INE no respalda este análisis.</li>
            </ul>
            <p>
              <Link href="/datos/descargas">Descargar los archivos y copiar la cita</Link>.
            </p>
          </Section>
        </div>
      </div>
      <ContextualLinksBar />
    </>
  )
}

import {
  ArrowUpRightIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  ScaleIcon,
  ShieldCheckIcon,
} from "lucide-react"
import Link from "next/link"
import { CvFrame, Reveal, sectionTitle } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { SourceNote } from "@/components/site/source-note"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import {
  type CargoSampleItem,
  EmploymentStructureMatrix,
  LabourHeroStudio,
  type Macrozone,
  type NationalOccupationRow,
  ObservatoryProvider,
  type ObservatoryTerritory,
  type OccupationChangeDetail,
  OccupationDynamismRadar,
  RegionalPulseBoard,
} from "@/components/unemployment/labour-observatory"
import { edicionPath, latestEdicion } from "@/content/indice/ediciones"
import { cargos, datasets, groupName, isPublishable, longDate, rollingQuarterLabel } from "@/lib/data/official"
import {
  employedFor,
  employedSourceNote,
  informalityFor,
  informalitySourceNote,
  qualityLabel,
  regionList,
  salaryCells,
  salarySourceNote,
  unemploymentFor,
  unemploymentSourceNote,
} from "@/lib/data/views"
import { formatNumber, formatRate } from "@/lib/format"
import { FEATURED_CARGOS } from "@/lib/search-cargos"
import { buildMetadata } from "@/lib/seo"
import {
  DEFAULT_REGION,
  desempleoFaq,
  desempleoLd,
  OCCUPATION_GROUP_CODES,
  occupationChanges,
} from "@/lib/structured-data/desempleo"

export const metadata = buildMetadata({
  title: "Desempleo en Chile por región y sexo (INE ENE)",
  description:
    "Tasas de desocupación por región y sexo, tiempo de búsqueda, ocupaciones que crecen y guía práctica ante cesantía según la ENE del INE.",
  path: "/datos/desempleo",
  ogKicker: "Pulso laboral INE",
})

const shortNames: Record<string, string> = {
  "1": "Dirección y gerencia",
  "2": "Profesionales",
  "3": "Técnicos de nivel medio",
  "4": "Apoyo administrativo",
  "5": "Servicios y ventas",
  "6": "Agro, pesca y silvicultura",
  "7": "Oficios y operaciones manuales",
  "8": "Operadores de máquinas",
  "9": "Ocupaciones elementales",
  "10": "Fuerzas Armadas",
}

const NORTH_SLUGS = new Set(["arica-y-parinacota", "tarapaca", "antofagasta", "atacama", "coquimbo"])
const CENTER_SLUGS = new Set(["valparaiso", "metropolitana", "ohiggins", "maule", "nuble"])

function macrozoneFor(slug: string): Macrozone {
  if (NORTH_SLUGS.has(slug)) return "norte"
  if (CENTER_SLUGS.has(slug)) return "centro"
  return "sur"
}

function formatCoverage(range: string) {
  return /^\d{4}-\d{2}\/\d{4}-\d{2}$/.test(range) ? rollingQuarterLabel(range) : range
}

export default function DesempleoPage() {
  const national = unemploymentFor("nacional")
  if (!national) throw new Error("Falta el desempleo nacional")

  const quarter = rollingQuarterLabel(national.period)
  const nationalInf = informalityFor("nacional")
  const nationalInformality = nationalInf && isPublishable(nationalInf.quality) ? nationalInf.rate : null

  const unemploymentSource = unemploymentSourceNote()
  const informalitySource = informalitySourceNote()
  const occupationSource = { ...employedSourceNote(), n: undefined }
  const totalSalary = salaryCells("total")
  const salaryNote = totalSalary ? salarySourceNote(totalSalary.estimate, false) : null

  // Priorizar cargos representativos para cada gran grupo CIUO
  const priority = new Map(FEATURED_CARGOS.map((slug, idx) => [slug, idx]))
  const sortedCargos = [...cargos].sort(
    (a, b) =>
      (priority.get(a.slug) ?? Infinity) - (priority.get(b.slug) ?? Infinity) ||
      a.name.localeCompare(b.name, "es-CL"),
  )

  const cargoSamplesByGroup = new Map<string, CargoSampleItem[]>()
  for (const code of OCCUPATION_GROUP_CODES) {
    const samples = sortedCargos
      .filter((c) => c.dataGroup.code === code)
      .slice(0, 6)
      .map(({ slug, name }) => ({ slug, name }))
    cargoSamplesByGroup.set(code, samples)
  }

  function buildChangesFor(territorySlug: string): OccupationChangeDetail[] {
    return occupationChanges(territorySlug).map((c) => {
      const emp = employedFor(c.code, territorySlug)
      const infVal =
        emp?.informality && isPublishable(emp.informality.quality) ? emp.informality.value : null
      const sal = salaryCells(c.code, territorySlug)
      return {
        code: c.code,
        name: c.name,
        shortName: shortNames[c.code] ?? c.name,
        employed: c.employed,
        change: c.change,
        changePct: c.changePct,
        informality: infVal,
        medianSalary: sal?.p50 ?? null,
        cargoSamples: cargoSamplesByGroup.get(c.code) ?? [],
      }
    })
  }

  const baseTerritories: {
    slug: string
    name: string
    officialName: string
    macrozone: Macrozone | "nacional"
  }[] = [
    {
      slug: "nacional",
      name: "Todo Chile",
      officialName: "Total nacional de Chile",
      macrozone: "nacional",
    },
    ...regionList.map(({ slug, name, officialName }) => ({
      slug,
      name,
      officialName,
      macrozone: macrozoneFor(slug),
    })),
  ]

  const territories: ObservatoryTerritory[] = baseTerritories.map(
    ({ slug, name, officialName, macrozone }) => {
      const u = unemploymentFor(slug)
      const okU = u && isPublishable(u.quality) ? u : null
      const inf = informalityFor(slug)
      const okInf = inf && isPublishable(inf.quality) ? inf : null
      const sal = salaryCells("total", slug)

      return {
        slug,
        name,
        officialName,
        macrozone,
        unemploymentRate: okU ? okU.rate : null,
        unemploymentSe: okU ? okU.se : null,
        unemploymentN: okU ? okU.n : null,
        unemploymentQualityLabel: u ? qualityLabel(u.quality) : null,
        unemploymentYearChangePp: okU ? okU.yearChangePp : null,
        informalityRate: okInf ? okInf.rate : null,
        informalitySe: okInf ? okInf.se : null,
        informalityYearChangePp: okInf ? okInf.yearChangePp : null,
        medianSalary: sal?.p50 ?? null,
        changes: buildChangesFor(slug),
      }
    },
  )

  // Estructura ocupacional nacional cruzada con formalidad (ENE) y mediana líquida (ESI)
  const rawOccupations = OCCUPATION_GROUP_CODES.map((code) => {
    const entry = employedFor(code, "nacional")
    const okEmp = entry && isPublishable(entry.employed.quality) ? entry : null
    const inf =
      entry?.informality && isPublishable(entry.informality.quality) ? entry.informality.value : null
    const sal = salaryCells(code, "nacional")

    return {
      code,
      name: groupName(code),
      shortName: shortNames[code] ?? groupName(code),
      employed: okEmp ? okEmp.employed.value : null,
      annualChange: okEmp ? okEmp.yearChange : null,
      annualChangePct: okEmp ? okEmp.yearChangePct : null,
      informality: inf,
      formality: inf !== null ? Math.round((100 - inf) * 10) / 10 : null,
      medianSalary: sal?.p50 ?? null,
      p25Salary: sal?.p25 ?? null,
      p75Salary: sal?.p75 ?? null,
      cargoSamples: cargoSamplesByGroup.get(code) ?? [],
    }
  }).filter((row) => row.employed !== null || row.informality !== null || row.medianSalary !== null)

  const totalEmployedSum = rawOccupations.reduce((acc, row) => acc + (row.employed ?? 0), 0)

  const nationalOccupations: NationalOccupationRow[] = rawOccupations.map((row) => ({
    ...row,
    sharePct:
      row.employed !== null && totalEmployedSum > 0
        ? Math.round((row.employed / totalEmployedSum) * 1000) / 10
        : null,
  }))

  const faq = [
    ...desempleoFaq(),
    {
      question: "¿Qué diferencia hay entre tasa de desocupación y ocupación informal?",
      answer:
        "La tasa de desocupación mide a las personas dentro de la fuerza de trabajo que no tenían empleo en la semana de referencia y buscaron uno activamente. La ocupación informal, en cambio, mide a personas que sí están trabajando, pero cuyo empleo carece de cotizaciones de salud o previsión social según el criterio oficial del INE.",
    },
    {
      question: "¿Por qué algunos cruces regionales muestran «Sin muestra suficiente»?",
      answer:
        "Al desagregar una encuesta de hogares por región y grupo ocupacional al mismo tiempo, algunos subgrupos quedan con pocos encuestados, bajos grados de libertad o un coeficiente de variación alto. Siguiendo el estándar estadístico del INE, ocultamos cualquier cifra inestable en lugar de publicar un número engañoso.",
    },
    ...(national.bySex &&
    isPublishable(national.bySex.men.quality) &&
    isPublishable(national.bySex.women.quality)
      ? [
          {
            question: "¿Cómo varía la tasa de desempleo entre hombres y mujeres en Chile?",
            answer: `En el trimestre ${quarter}, la desocupación nacional fue de ${formatRate(national.bySex.women.rate)} en mujeres y ${formatRate(national.bySex.men.rate)} en hombres, según estimaciones fiables de la Encuesta Nacional de Empleo (INE).`,
          },
        ]
      : []),
    {
      question: "¿Qué debo hacer primero si quedo cesante en Chile?",
      answer:
        "Revisa los plazos y montos de tu finiquito (10 días hábiles para su entrega), verifica tus aportes en la AFC para solicitar el Seguro de Cesantía si corresponde, y actualiza tu currículum adaptado al cargo antes de postular.",
    },
  ]

  return (
    <ObservatoryProvider defaultRegionalSlug={DEFAULT_REGION} territories={territories}>
      <JsonLd data={desempleoLd(faq)} />

      {/* ACTO 1: HERO EDITORIAL + CONSOLA EN VIVO DE PULSO LABORAL */}
      <LabourHeroStudio
        quarterLabel={quarter}
        sourceUrl={unemploymentSource.sourceUrl}
      />

      <CvFrame>
        {/* ACTO 2: TABLERO TERRITORIAL DE 3 DIMENSIONES */}
        <section
          id="regiones"
          aria-labelledby="regiones-titulo"
          data-cta-anchor
          className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20"
        >
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Comparador territorial · 16 regiones de Chile
              </p>
              <h2 id="regiones-titulo" className={sectionTitle}>
                Desocupación e informalidad por <em className="italic">región</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Alterna entre desocupación, empleo informal y variación anual para entender cómo afecta tu búsqueda de empleo en cada región, con margen de error y mediana salarial.
            </p>
          </Reveal>

          <Reveal delay={0.05}>
            <RegionalPulseBoard
              sources={
                <>
                  <SourceNote note={{ ...unemploymentSource, n: undefined }} />
                  <SourceNote note={informalitySource} />
                </>
              }
            />
          </Reveal>

          <nav aria-label="Sueldos regionales relacionados" className="mt-5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1 font-medium text-muted-foreground">Fichas de sueldo por región:</span>
            {regionList.map((r) => (
              <Link
                key={r.slug}
                href={`/sueldos/region/${r.slug}`}
                className="inline-flex min-h-8 items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA] px-2.5 text-muted-foreground transition-colors hover:border-foreground/35 hover:bg-background hover:text-foreground"
              >
                {r.name}
              </Link>
            ))}
          </nav>
        </section>

        {/* ACTO 2B: DESEMPLEO POR SEXO Y REGIÓN */}
        {national.bySex &&
          isPublishable(national.bySex.men.quality) &&
          isPublishable(national.bySex.women.quality) && (
            <section
              id="por-sexo"
              aria-labelledby="por-sexo-titulo"
              className="scroll-mt-24 border-t border-black/[0.06] p-4 py-12 md:p-8 md:py-16"
            >
              <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Brecha por sexo · Trimestre {quarter}
                  </p>
                  <h2 id="por-sexo-titulo" className={sectionTitle}>
                    Desocupación en hombres y <em className="italic">mujeres</em>.
                  </h2>
                </div>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Solo publicamos tasas regionales por sexo cuando cumplen los requisitos muestrales del INE (n, grados de libertad y error estándar).
                </p>
              </Reveal>

              <div className="mb-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5">
                  <p className="text-xs font-medium text-muted-foreground">Mujeres (todo Chile)</p>
                  <p className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {formatRate(national.bySex.women.rate)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {national.bySex.women.yearChangePp !== null
                      ? `${national.bySex.women.yearChangePp >= 0 ? "+" : ""}${national.bySex.women.yearChangePp} pp en 12 meses`
                      : "Estimación fiable INE ENE"}
                  </p>
                </div>
                <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5">
                  <p className="text-xs font-medium text-muted-foreground">Hombres (todo Chile)</p>
                  <p className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {formatRate(national.bySex.men.rate)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {national.bySex.men.yearChangePp !== null
                      ? `${national.bySex.men.yearChangePp >= 0 ? "+" : ""}${national.bySex.men.yearChangePp} pp en 12 meses`
                      : "Estimación fiable INE ENE"}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-black/[0.08] bg-background">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-black/[0.08] bg-[#FAFAFA] text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Región</th>
                      <th className="px-4 py-3 text-right">Mujeres</th>
                      <th className="px-4 py-3 text-right">Hombres</th>
                      <th className="px-4 py-3 text-right">Sueldos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {regionList.map((r) => {
                      const u = unemploymentFor(r.slug)
                      const wOk = u?.bySex && isPublishable(u.bySex.women.quality)
                      const mOk = u?.bySex && isPublishable(u.bySex.men.quality)
                      if (!wOk && !mOk) return null
                      return (
                        <tr key={r.slug} className="hover:bg-[#FAFAFA]">
                          <td className="px-4 py-2.5 font-medium text-foreground">{r.name}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {wOk && u?.bySex ? formatRate(u.bySex.women.rate) : "Sin muestra"}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {mOk && u?.bySex ? formatRate(u.bySex.men.rate) : "Sin muestra"}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Link
                              href={`/sueldos/region/${r.slug}`}
                              className="text-xs font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                            >
                              Ver sueldos
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-3">
                <SourceNote note={{ ...unemploymentSource, n: undefined }} />
              </div>
            </section>
          )}

        {/* ACTO 2C: TIEMPO DE BÚSQUEDA DE EMPLEO (SOLO SI HAY DATOS FIABLES) */}
        {national.searchDuration &&
          national.searchDuration.buckets.some((b) => isPublishable(b.quality)) && (
            <section
              id="tiempo-busqueda"
              aria-labelledby="tiempo-busqueda-titulo"
              className="scroll-mt-24 border-t border-black/[0.06] p-4 py-12 md:p-8 md:py-16"
            >
              <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Duración de la búsqueda · INE ENE
                  </p>
                  <h2 id="tiempo-busqueda-titulo" className={sectionTitle}>
                    Cuánto tarda encontrar <em className="italic">empleo</em>.
                  </h2>
                </div>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  {national.searchDuration.medianMonths !== null
                    ? `La mediana nacional declarada por personas desocupadas es de ${national.searchDuration.medianMonths} meses buscando trabajo.`
                    : "Distribución del tiempo que llevan buscando trabajo las personas desocupadas en Chile."}
                </p>
              </Reveal>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {national.searchDuration.buckets
                  .filter((b) => isPublishable(b.quality))
                  .map((b) => (
                    <div key={b.key} className="rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-4">
                      <p className="text-xs font-medium text-muted-foreground">{b.label}</p>
                      <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                        {formatRate(b.pct)}
                      </p>
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08]">
                        <div className="h-full rounded-full bg-foreground" style={{ width: `${Math.min(100, b.pct)}%` }} />
                      </div>
                    </div>
                  ))}
              </div>
              <div className="mt-3">
                <SourceNote note={{ ...unemploymentSource, n: national.searchDuration.n }} />
              </div>
            </section>
          )}

        {/* ACTO 2D: QUÉ HACER SI QUEDAS CESANTE */}
        <section
          id="que-hacer-si-quedas-cesante"
          aria-labelledby="cesante-titulo"
          className="scroll-mt-24 border-t border-black/[0.06] p-4 py-12 md:p-8 md:py-16"
        >
          <Reveal className="mb-7 space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Orientación práctica · Derechos y próximos pasos
            </p>
            <h2 id="cesante-titulo" className={sectionTitle}>
              Qué hacer si quedas <em className="italic">cesante</em>.
            </h2>
          </Reveal>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5">
              <div>
                <h3 className="text-base font-semibold text-foreground">1. Seguro de Cesantía (AFC)</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Si cotizaste en la AFC puedes solicitar giros mensuales desde tu Cuenta Individual o el Fondo de Cesantía Solidario según tu tipo de contrato y causal.
                </p>
              </div>
              <Link
                href="/guias/seguro-de-cesantia"
                className="mt-4 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                <span>Ver requisitos del Seguro de Cesantía</span>
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5">
              <div>
                <h3 className="text-base font-semibold text-foreground">2. Revisa tu finiquito</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  El empleador tiene 10 días hábiles para poner el pago a tu disposición. Calcula vacaciones proporcionales, mes de aviso y años de servicio antes de firmar.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
                <Link
                  href="/herramientas/calculadora-finiquito"
                  className="inline-flex min-h-9 items-center gap-1 text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  <span>Calculadora de finiquito</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/guias/finiquito"
                  className="inline-flex min-h-9 items-center text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
                >
                  Guía de finiquito
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5">
              <div>
                <h3 className="text-base font-semibold text-foreground">3. Ordena tu búsqueda</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Ajusta tu currículum al formato ATS, compara sueldos reales en tu región y postula directo a ofertas vigentes en Chile.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
                <Link
                  href="/curriculum"
                  className="inline-flex min-h-9 items-center text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  Revisar CV
                </Link>
                <Link
                  href="/empleos"
                  className="inline-flex min-h-9 items-center text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  Ver empleos
                </Link>
                <Link
                  href="/asistente"
                  className="inline-flex min-h-9 items-center text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
                >
                  Asistente IA
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ACTO 3: RADAR DE DINAMISMO OCUPACIONAL EN 12 MESES */}
        <section
          id="cambios"
          aria-labelledby="cambios-titulo"
          data-cta-anchor
          className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20"
        >
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Variación interanual · Trimestre móvil {quarter}
              </p>
              <h2 id="cambios-titulo" className={sectionTitle}>
                Dónde se crean o pierden <em className="italic">puestos</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Compara qué grupos suman o pierden puestos frente al año anterior para evaluar cómo afecta tu búsqueda de empleo y despliega los cargos asociados.
            </p>
          </Reveal>

          <Reveal delay={0.05}>
            <OccupationDynamismRadar
              totalGroups={OCCUPATION_GROUP_CODES.length}
              source={<SourceNote note={occupationSource} />}
            />
          </Reveal>
        </section>

        {/* ACTO 4: RADIOGRAFÍA DE ESTRUCTURA Y CALIDAD DEL EMPLEO */}
        <section
          id="grupos"
          aria-labelledby="grupos-titulo"
          className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20"
        >
          <Reveal className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Estructura nacional · Volumen, formalidad y remuneración
              </p>
              <h2 id="grupos-titulo" className={sectionTitle}>
                Cómo se reparte el trabajo <em className="italic">en Chile</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Ordena los grandes grupos ocupacionales por cantidad de trabajadores, proporción de empleo formal o sueldo líquido mediano mensual.
            </p>
          </Reveal>

          <Reveal delay={0.05}>
            <EmploymentStructureMatrix
              rows={nationalOccupations}
              nationalInformality={nationalInformality}
              source={
                <div className="space-y-1.5">
                  <SourceNote note={occupationSource} />
                  {salaryNote && <SourceNote note={salaryNote} />}
                </div>
              }
            />
          </Reveal>
        </section>

        {/* ACTO 5: REPOSITORIO DE DATOS ABIERTOS CSV + RIGOR METODOLÓGICO */}
        <section
          id="datos-abiertos"
          aria-labelledby="datos-abiertos-titulo"
          className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20"
        >
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)] lg:gap-12">
            {/* Columna izquierda: archivos CSV descargables */}
            <div>
              <Reveal className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Datos abiertos · Licencia CC BY-SA 4.0
                </p>
                <h2 id="datos-abiertos-titulo" className={sectionTitle}>
                  Descarga las bases en <em className="italic">CSV</em>.
                </h2>
                <p className="max-w-xl pt-1 text-sm leading-relaxed text-muted-foreground">
                  Publicamos exactamente las mismas tablas validadas que alimentan estos gráficos, listas para Excel, R, Python o Power BI con cita verificable.
                </p>
              </Reveal>

              <ul className="mt-6 divide-y divide-black/[0.08] overflow-hidden rounded-2xl border border-black/[0.1] bg-background">
                {datasets.map((d) => (
                  <li
                    key={d.file}
                    className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-center sm:p-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileSpreadsheetIcon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                        <h3 className="text-sm font-semibold text-foreground">{d.title}</h3>
                        <span className="rounded-md bg-[#F2F2EF] px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                          {formatNumber(d.rows)} filas
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        Periodo {formatCoverage(d.temporalCoverage)} · Actualizado el {longDate(d.updatedAt)}
                      </p>
                    </div>

                    <a
                      href={`/datos/${d.file}`}
                      download
                      className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-black/[0.12] bg-background px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-foreground hover:bg-foreground hover:text-background"
                    >
                      <DownloadIcon className="size-3.5" aria-hidden="true" />
                      <span>{d.file}</span>
                    </a>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium sm:text-sm">
                <Link
                  href="/datos/descargas"
                  className="inline-flex min-h-10 items-center gap-1 text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                >
                  Ver fichas completas y citas sugeridas
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/metodologia#desempleo"
                  className="inline-flex min-h-10 items-center gap-1 text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                >
                  Metodología de cálculo
                </Link>
              </div>
            </div>

            {/* Columna derecha: Lectura práctica y serie histórica */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5 sm:p-6">
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-background">
                    <ScaleIcon className="size-4 text-foreground" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground sm:text-base">
                      Tasa de desempleo no es lo mismo que vacantes
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      Una región con desocupación alta puede seguir abriendo miles de avisos por rotación laboral. El recuento oficial de vacantes por cargo requiere autorización de SENCE SABE, por lo que no se inventa ni estima aquí.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 border-t border-black/[0.07] pt-5">
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-background">
                    <ShieldCheckIcon className="size-4 text-foreground" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground sm:text-base">
                      Cómo usar estos datos antes de postular
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      Identifica si tu grupo ocupacional está sumando contrataciones en tu región, revisa su rango salarial líquido (P25 a P75) y filtra ofertas reales verificadas.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-black/[0.08] pt-4 text-xs sm:text-sm">
                <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">
                  Análisis y series complementarias
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <Link
                    href="/empleos"
                    className="inline-flex min-h-9 items-center gap-1 font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                  >
                    Ver ofertas abiertas hoy
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={edicionPath(latestEdicion.slug)}
                    className="inline-flex min-h-9 items-center gap-1 font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                  >
                    Índice MiApoyo
                  </Link>
                  <a
                    href="https://www.programbi.com/datos/desempleo"
                    target="_blank"
                    rel="noopener"
                    data-track="click_programbi"
                    data-section="desempleo"
                    className="inline-flex min-h-9 items-center gap-1 font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground"
                  >
                    Serie histórica en ProgramBI
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                    <span className="sr-only"> (abre en una pestaña nueva)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PREGUNTAS FRECUENTES */}
        {faq.length > 0 && (
          <section
            id="faq"
            aria-labelledby="faq-titulo"
            className="scroll-mt-24 flex flex-col gap-x-16 gap-y-6 p-4 py-12 md:p-8 md:py-16 lg:flex-row xl:py-20"
          >
            <Reveal x={-16} className="flex-1">
              <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Dudas habituales sobre la ENE
              </p>
              <h2 id="faq-titulo" className={sectionTitle}>
                Preguntas <em className="italic">frecuentes</em>.
              </h2>
            </Reveal>

            <Reveal delay={0.06} className="max-w-2xl flex-[2] lg:ml-auto 2xl:max-w-3xl">
              <Accordion type="multiple">
                {faq.map((item) => (
                  <AccordionItem key={item.question} value={item.question} className="border-t border-b-0 last:border-b">
                    <AccordionTrigger className="py-5 text-left text-base">
                      {item.question}
                    </AccordionTrigger>
                    <AccordionContent className="pb-5 leading-relaxed text-muted-foreground">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Reveal>
          </section>
        )}
      </CvFrame>
    </ObservatoryProvider>
  )
}

import "server-only"
import type { FaqItem } from "@/types"
import {
  datasets,
  getSource,
  groupName,
  isPublishable,
  lastUpdated,
  majorGroups,
  regionName,
  regions,
  rollingQuarterLabel,
} from "@/lib/data/official"
import { employedFor, lowerFirst, unemploymentFor } from "@/lib/data/views"
import { formatRate } from "@/lib/format"
import { breadcrumbSchema, DATA_LICENSE_URL, faqSchema } from "@/lib/schema"
import { siteConfig } from "@/lib/site"

export const DEFAULT_REGION = "metropolitana"
export const OCCUPATION_GROUP_CODES = Object.keys(majorGroups)

export interface OccupationChange {
  code: string
  name: string
  employed: number
  change: number
  changePct: number
}

/** Grupos con variación de ocupados en 12 meses, solo donde la estimación es fiable. */
export function occupationChanges(region: string): OccupationChange[] {
  return OCCUPATION_GROUP_CODES.flatMap((code) => {
    const e = employedFor(code, region)
    if (!e || !isPublishable(e.employed.quality) || e.yearChange === null || e.yearChangePct === null) return []
    return [{ code, name: groupName(code), employed: e.employed.value, change: e.yearChange, changePct: e.yearChangePct }]
  })
}

const signed = new Intl.NumberFormat("es-CL", { signDisplay: "exceptZero" })

export function desempleoFaq(): FaqItem[] {
  const national = unemploymentFor("nacional")
  const quarter = national ? rollingQuarterLabel(national.period) : ""
  const { low, high } = extremeRegions()

  const inf = OCCUPATION_GROUP_CODES.flatMap((code) => {
    const e = employedFor(code)
    return e?.informality && isPublishable(e.informality.quality) ? [{ name: groupName(code), rate: e.informality.value }] : []
  }).sort((a, b) => b.rate - a.rate)

  const changes = occupationChanges(DEFAULT_REGION)
  const gains = changes.filter((c) => c.change > 0).sort((a, b) => b.change - a.change)
  const losses = changes.filter((c) => c.change < 0).sort((a, b) => a.change - b.change)
  const fmt = (c: OccupationChange) => `${lowerFirst(c.name)} (${signed.format(c.change)})`
  const rn = regionName(DEFAULT_REGION)

  const items: FaqItem[] = []
  if (low && high && national && isPublishable(national.quality)) {
    items.push({
      question: "¿En qué región hay menos desempleo?",
      answer: `En el trimestre ${quarter}, ${low.name} tiene la tasa de desocupación más baja entre las regiones con estimación fiable (${formatRate(low.rate)}) y ${high.name} la más alta (${formatRate(high.rate)}). En todo Chile es ${formatRate(national.rate)}. La tasa mide qué proporción de la fuerza de trabajo está desocupada. La cantidad de vacantes es otro indicador.`,
    })
  }
  if (inf.length >= 2) {
    items.push({
      question: "¿Qué ocupaciones tienen más empleo informal?",
      answer: `En Chile, los grupos con mayor tasa de ocupación informal son ${inf
        .slice(0, 3)
        .map((g) => `${lowerFirst(g.name)} (${formatRate(g.rate)})`)
        .join(", ")}. Es el trimestre ${quarter}, según la Encuesta Nacional de Empleo del INE.`,
    })
  }
  if (changes.length > 0) {
    const parts = [
      gains.length ? `ganaron ocupados ${gains.map(fmt).join(", ")}` : "ningún grupo ganó ocupados",
      losses.length ? `perdieron ocupados ${losses.map(fmt).join(", ")}` : "ningún grupo perdió ocupados",
    ]
    items.push({
      question: `¿Qué ocupaciones ganan o pierden trabajadores en ${rn}?`,
      answer: `En ${rn}, frente al mismo trimestre del año anterior, ${parts.join("; ")}. Los números son personas ocupadas y solo se incluyen los grupos con estimación fiable.`,
    })
  }
  return items
}

const dataFiles = () => datasets.filter((d) => d.methodAnchor === "ocupados" || d.methodAnchor === "desempleo")

export function desempleoLd(faq: FaqItem[]) {
  const ene = getSource("ine-ene")
  const org = { "@id": `${siteConfig.url}/#organization` }
  const national = unemploymentFor("nacional")
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Desempleo, ocupados e informalidad por región y gran grupo ocupacional (ENE)",
    description:
      "Tasa de desocupación por región, personas ocupadas por gran grupo CIUO-08.CL y región con su variación en doce meses, e informalidad, del último trimestre móvil de la Encuesta Nacional de Empleo del INE. Solo estimaciones fiables según el estándar del INE.",
    url: `${siteConfig.url}/datos/desempleo`,
    inLanguage: "es-CL",
    creator: org,
    publisher: org,
    license: DATA_LICENSE_URL,
    isAccessibleForFree: true,
    temporalCoverage: national?.period ?? undefined,
    spatialCoverage: { "@type": "Place", name: "Chile" },
    variableMeasured: [
      "Tasa de desocupación (%)",
      "Personas ocupadas por gran grupo ocupacional",
      "Variación en doce meses de las personas ocupadas",
      "Tasa de ocupación informal (%)",
    ],
    isBasedOn: ene.url,
    dateModified: lastUpdated(["/datos/desempleo"]) ?? undefined,
    distribution: dataFiles().map((d) => ({
      "@type": "DataDownload",
      name: d.title,
      encodingFormat: "text/csv",
      contentUrl: `${siteConfig.url}/datos/${d.file}`,
    })),
    citation: dataFiles()[0]?.attribution,
  }
  return [
    breadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Desempleo por región y ocupación", path: "/datos/desempleo" },
    ]),
    dataset,
    ...(faq.length > 0 ? [faqSchema(faq)] : []),
  ]
}

/** Regiones con menor y mayor desocupación publicable. */
export function extremeRegions() {
  const list = regions.flatMap((r) => {
    const u = unemploymentFor(r.slug)
    return u && isPublishable(u.quality) ? [{ slug: r.slug, name: r.name, rate: u.rate }] : []
  })
  list.sort((a, b) => a.rate - b.rate)
  return { low: list[0] ?? null, high: list[list.length - 1] ?? null }
}

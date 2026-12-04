import { Suspense } from "react"
import Link from "next/link"
import {
  RutaSalarialStudio,
  type CargoOption,
  type CargoSkillStat,
  type GroupSalarySummary,
} from "@/components/salaries/ruta-salarial-studio"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import umbralesJson from "@/data/config/umbrales.json"
import { courses } from "@/data/programbi/cursos"
import {
  cargos,
  isPublishable,
  majorGroups,
  pricesMonthLabel,
  salaries,
} from "@/lib/data/official"
import { getSearchCatalog } from "@/lib/jobs/catalog"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

export const metadata = buildMetadata({
  title: "Ruta salarial por grupo ocupacional",
  description:
    "Compara rangos salariales oficiales del INE entre grupos ocupacionales, habilidades en avisos activos y cursos de ProgramBI.",
  path: "/ruta-salarial",
  ogKicker: "Sueldos INE",
})

const FAQS: FaqItem[] = [
  {
    question: "Aprender una habilidad garantiza un aumento de sueldo?",
    answer:
      "No. Esto no garantiza un aumento. El INE no mide cuanto sube el sueldo por aprender una habilidad; mostramos rangos de grupos ocupacionales y lo que piden los avisos.",
  },
  {
    question: "De donde salen los rangos de sueldo de esta pagina?",
    answer:
      "Provienen de la Encuesta Suplementaria de Ingresos (ESI) 2025 del INE, deflactados por IPC a pesos reales y filtrados segun el estandar oficial de calidad (n >= 60, gdl >= 9 y CV <= 15%).",
  },
  {
    question: "Cuando se muestran las habilidades pedidas en avisos?",
    answer:
      "Solo mostramos conteos de habilidades cuando existen al menos 30 avisos activos para el cargo objetivo, segun el umbral configurado en umbrales.json.",
  },
]

async function RutaSalarialContent() {
  const catalog = await getSearchCatalog()

  const groupCodes = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]
  const groups: GroupSalarySummary[] = groupCodes
    .map((code) => {
      const row = salaries.find((s) => s.ciuoCode === code && s.region === "nacional")
      if (!row) return null
      const ok = isPublishable(row.stats.p50.quality)
      return {
        code,
        name: majorGroups[code] ?? `Grupo ${code}`,
        n: row.n,
        gdl: row.gdl,
        p25: isPublishable(row.stats.p25.quality) ? row.stats.p25.value : null,
        p50: ok ? row.stats.p50.value : null,
        p75: isPublishable(row.stats.p75.quality) ? row.stats.p75.value : null,
        cv: row.stats.p50.cv,
        publishable: ok,
        pricesMonthLabel: pricesMonthLabel(row.pricesMonth),
        period: row.provenance.referencePeriod,
        downloadedAt: row.provenance.downloadedAt,
      }
    })
    .filter((item): item is GroupSalarySummary => item !== null)

  const cargoOptions: CargoOption[] = cargos.map((c) => ({
    slug: c.slug,
    name: c.name,
    groupCode: c.dataGroup.code,
    groupName: c.dataGroup.name,
  }))

  const minOffers =
    (umbralesJson as { minCargoOffersForSkillCount?: number }).minCargoOffersForSkillCount ?? 30
  const offersByCargo = new Map<string, typeof catalog.offers>()
  for (const offer of catalog.offers) {
    if (offer.availability === "closed" || !offer.cargoSlug) continue
    const list = offersByCargo.get(offer.cargoSlug)
    if (list) list.push(offer)
    else offersByCargo.set(offer.cargoSlug, [offer])
  }

  const cargoSkillStats: Record<string, CargoSkillStat> = {}
  for (const [slug, list] of offersByCargo.entries()) {
    if (list.length < minOffers) {
      cargoSkillStats[slug] = { offerCount: list.length, topSkills: [] }
      continue
    }
    const counts = new Map<string, { label: string; count: number }>()
    for (const offer of list) {
      const seenInOffer = new Set<string>()
      for (const rawSkill of [...(offer.requiredSkills ?? []), ...offer.skills]) {
        const clean = rawSkill.trim()
        if (!clean) continue
        const key = clean.toLowerCase()
        if (seenInOffer.has(key)) continue
        seenInOffer.add(key)
        const existing = counts.get(key)
        if (existing) existing.count += 1
        else counts.set(key, { label: clean, count: 1 })
      }
    }
    const topSkills = [...counts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((item) => ({ skill: item.label, count: item.count }))
    cargoSkillStats[slug] = { offerCount: list.length, topSkills }
  }

  return (
    <RutaSalarialStudio
      groups={groups}
      cargos={cargoOptions}
      cargoSkillStats={cargoSkillStats}
      minOffersForSkillCount={minOffers}
      courses={courses.map((c) => ({
        id: c.id,
        title: c.title,
        path: c.path,
        skill: c.skill,
        useCase: c.useCase,
        roles: c.roles,
      }))}
    />
  )
}

export default function RutaSalarialPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Sueldos", path: "/sueldos" },
            { name: "Ruta salarial", path: "/ruta-salarial" },
          ]),
          faqSchema(FAQS),
        ]}
      />
      <PageHeader
        title="Ruta salarial"
        description="Compara rangos oficiales de ingresos líquidos del INE entre grandes grupos ocupacionales y revisa qué habilidades piden los avisos."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/sueldos", label: "Sueldos" },
        ]}
      />
      <div className="container-page max-w-4xl space-y-12 py-10 leading-relaxed">
        <Suspense
          fallback={
            <div className="rounded-2xl border p-6 text-sm text-muted-foreground">
              Cargando rangos oficiales del INE y avisos activos...
            </div>
          }
        >
          <RutaSalarialContent />
        </Suspense>

        <section aria-labelledby="faq-ruta" className="space-y-4 border-t pt-8">
          <h2 id="faq-ruta" className="text-2xl font-semibold tracking-tight">
            Preguntas frecuentes
          </h2>
          <dl className="space-y-4">
            {FAQS.map((item) => (
              <div key={item.question} className="rounded-xl border p-5">
                <dt className="font-medium">{item.question}</dt>
                <dd className="mt-2 text-sm text-muted-foreground">{item.answer}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">
            Revisa todos los detalles técnicos en{" "}
            <Link href="/metodologia" className="underline underline-offset-4">
              Metodología
            </Link>{" "}
            y{" "}
            <Link href="/fuentes" className="underline underline-offset-4">
              Fuentes oficiales
            </Link>
            .
          </p>
        </section>
      </div>
    </>
  )
}

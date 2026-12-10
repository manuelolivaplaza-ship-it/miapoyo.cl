import { ArrowUpRightIcon } from "lucide-react"
import Link from "next/link"
import { GuiasHubExplorer, type HubGuideItem } from "@/components/guides/guias-hub-explorer"
import { JsonLd } from "@/components/site/json-ld"
import { clusters, visibleGuides } from "@/content/guias"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Guías para buscar trabajo en Chile",
  description:
    "Guías para postular en Chile: currículum, carta de presentación, entrevista, primer empleo, trabajo remoto, finiquito y cursos.",
  path: "/guias",
  ogKicker: "Guías",
})

export default function GuiasPage() {
  const visible = visibleGuides()

  const guideItems: HubGuideItem[] = visible.map((g) => ({
    slug: g.slug,
    cluster: g.cluster,
    pillar: g.pillar,
    h1: g.h1,
    description: g.description,
    keywords: g.keywords,
    readingMinutes: g.readingMinutes,
    hasDocx: g.downloads.some((d) => d.format === "DOCX"),
  }))

  const docxCount = guideItems.filter((g) => g.hasDocx).length

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Inicio", path: "/" },
          { name: "Guías", path: "/guias" },
        ])}
      />

      {/* Una sola superficie gris cálida; el contenido son tarjetas blancas sin borde. */}
      <div className="bg-[#f4f4f3]">
        <div className="mx-auto w-full max-w-[76rem] px-4 sm:px-6 lg:px-8">
          <section aria-labelledby="guias-titulo" className="pt-10 pb-10 sm:pt-14 lg:pt-20 lg:pb-14">
            <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-14">
              <div>
                <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
                  <span className="font-medium text-foreground">Guías</span>
                  <span aria-hidden="true" className="h-3.5 w-px bg-black/15" />
                  Para postular en Chile
                </p>
                <h1
                  id="guias-titulo"
                  className="display mt-4 text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.96] tracking-[-0.025em] text-foreground"
                >
                  Guías prácticas para buscar trabajo en <em className="italic">Chile</em>.
                </h1>
                <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">
                  <span className="text-foreground">Una guía para cada paso de tu postulación,</span> del currículum al finiquito. Con
                  ejemplos chilenos y fuentes oficiales que puedes revisar.
                </p>
              </div>

              {/* Mini resumen de la biblioteca: cifras reales, en la tarjeta oscura de producto. */}
              <div className="rounded-[1.75rem] bg-[#181716] p-6 text-white sm:p-7">
                <dl className="grid grid-cols-3 gap-4">
                  {[
                    { label: "Guías", value: guideItems.length },
                    { label: "Temas", value: clusters.length },
                    { label: "Con plantilla", value: docxCount },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <dt className="text-[12px] text-white/55">{stat.label}</dt>
                      <dd className="mt-1 text-3xl font-medium tracking-[-0.02em] tabular-nums">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 rounded-2xl bg-white/[0.06] px-4 py-3 text-[13px] leading-relaxed text-white/70">
                  Cada tema parte con una guía principal. Las plantillas se descargan sin registrarte.
                </p>
              </div>
            </div>
          </section>

          <section aria-label="Explorador de guías por tema" className="pb-14 lg:pb-20">
            <GuiasHubExplorer clusters={clusters} guides={guideItems} />
          </section>

          <section aria-labelledby="criterio-editorial" className="pb-16 lg:pb-24">
            <div className="flex flex-col gap-5 rounded-[1.75rem] bg-white p-6 shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div className="max-w-xl">
                <h2 id="criterio-editorial" className="text-lg font-medium tracking-[-0.01em] text-foreground">
                  Cómo escribimos las guías
                </h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">
                  <span className="text-foreground">Revisamos fechas y citamos organismos públicos de Chile.</span> Puedes ver el
                  criterio completo en nuestra política editorial.
                </p>
              </div>
              <Link
                href="/politica-editorial"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-full bg-[#181716] px-5 text-sm font-medium text-white transition-colors hover:bg-[#2b2927] sm:self-auto"
              >
                Política editorial
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

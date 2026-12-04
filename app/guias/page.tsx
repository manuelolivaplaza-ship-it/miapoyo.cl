import { ArrowUpRightIcon, BookOpenIcon, FileDownIcon, ShieldCheckIcon } from "lucide-react"
import Link from "next/link"
import { GuiasHubExplorer, type HubGuideItem } from "@/components/guides/guias-hub-explorer"
import { CvFrame } from "@/components/site/editorial-frame"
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

      <section
        aria-labelledby="guias-titulo"
        className="border-b bg-[radial-gradient(ellipse_80%_55%_at_25%_0%,#F3F3F0_0%,#FFFFFF_75%)] pt-12 pb-12 sm:pt-16 sm:pb-14 lg:pt-20 lg:pb-16"
      >
        <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-12">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
                <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
                <span>Biblioteca editorial MiApoyo · Chile</span>
              </div>

              <h1
                id="guias-titulo"
                className="display mt-5 text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.96] tracking-[-0.025em] text-foreground"
              >
                Guías prácticas para buscar trabajo en Chile
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {guideItems.length} guías organizadas en {clusters.length} temas clave para cada etapa de tu postulación. Ejemplos propios aplicables en Chile y referencias verificables en fuentes oficiales.
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-800 bg-[#121210] p-5 text-white shadow-[0_24px_55px_-28px_rgb(0_0_0/0.55)] sm:p-6">
              <p className="text-[0.6875rem] font-semibold tracking-wider text-neutral-400 uppercase">
                Resumen de la biblioteca
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-4 border-b border-white/12 pb-4">
                <div>
                  <dt className="text-xs text-neutral-400">Guías</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{guideItems.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-400">Temas</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{clusters.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-400">Con .docx</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{docxCount}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpenIcon className="size-3.5 text-neutral-400" aria-hidden="true" />
                  <span>Cada tema abre con su guía principal</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileDownIcon className="size-3.5 text-neutral-400" aria-hidden="true" />
                  <span>Descargas sin registro</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CvFrame>
        <section aria-label="Explorador de guías por tema" className="p-4 py-10 md:p-8 md:py-14">
          <GuiasHubExplorer clusters={clusters} guides={guideItems} />
        </section>

        <section aria-labelledby="criterio-editorial" className="p-4 py-8 md:p-8 md:py-10">
          <div className="flex flex-col gap-4 rounded-2xl border border-black/[0.08] bg-[#FAFAFA] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-background">
                <ShieldCheckIcon className="size-4 text-foreground" aria-hidden="true" />
              </span>
              <div>
                <h2 id="criterio-editorial" className="text-sm font-semibold text-foreground">
                  Criterio editorial y fuentes oficiales
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Revisa cómo escribimos, verificamos fechas y citamos organismos públicos de Chile en cada guía.
                </p>
              </div>
            </div>
            <Link
              href="/politica-editorial"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-black/[0.12] bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground"
            >
              <span>Política editorial</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </CvFrame>
    </>
  )
}

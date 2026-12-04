import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { defaultResumeData } from "@reactive-resume/schema/resume/default"
import { templateSchema } from "@reactive-resume/schema/templates"
import { MethodCards } from "@/components/resume/creator-public"
import { CvInteractiveLab, type CvLabCargoSalary } from "@/components/resume/cv-interactive-lab"
import { CvHero } from "@/components/resume/cv-landing"
import {
  CvFaq,
  CvFrame,
  CvStats,
  CvTemplates,
  Reveal,
  sectionTitle,
} from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { Button } from "@/components/ui/button"
import { methodsCopy } from "@/content/cv-creador"
import iaConfig from "@/data/config/ia.json"
import { cargos, getCargo } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const TITLE = "Crear y analizar currículum gratis en Chile"
const DESCRIPTION =
  "Arma tu currículum en 14 plantillas, impórtalo desde PDF o Word y revísalo con sueldos oficiales del INE y tu radar de empleos."

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/curriculum",
  ogKicker: "Currículum conectado",
})

const { analysesPerDay, cvMaxMb } = iaConfig.limits

const FAQ = [
  {
    question: "¿Tiene algún costo crear, analizar o descargar mi CV?",
    answer:
      "No. Todas las herramientas de currículum son 100% gratuitas y puedes usarlas sin crear cuenta: edita sin límites, exporta en PDF o Word sin marcas de agua y prueba el editor. Si decides registrarte gratis, además podrás guardar tu versión en la nube y usar el analizador.",
  },
  {
    question: "¿Tengo que registrarme o llenar todo desde cero?",
    answer:
      "No. Puedes entrar directo al editor como invitado. Si prefieres crear una cuenta gratuita con correo y contraseña, cuando sumas tu teléfono, especialidad e historial laboral en tu Perfil puedes volcar todo directo al editor de CV en un clic (y viceversa si importas un PDF).",
  },
  {
    question: "¿Qué revisa el analizador de CV?",
    answer:
      "Evalúa orden de secciones, consistencia de fechas, presencia del cargo objetivo o sus sinónimos, propone redacción clara basada solo en tus hechos reales y muestra la mediana salarial líquida oficial del INE para ese grupo ocupacional.",
  },
  {
    question: "¿Cómo protegen mi RUT, teléfono y correo?",
    answer:
      "Antes de enviar texto al servicio de inteligencia artificial, MiApoyo enmascara en memoria el RUT, los teléfonos y los correos detectados. Además, el archivo subido al analizador se descarta apenas termina la revisión.",
  },
  {
    question: "¿Qué formatos acepta para importar o revisar?",
    answer: `Puedes subir un PDF con texto seleccionable, un archivo Word (.docx) o un TXT de hasta ${cvMaxMb} MB, con hasta ${analysesPerDay} análisis diarios sin costo.`,
  },
]

const LAB_CARGO_SLUGS = [
  "analista-de-datos",
  "desarrollador-de-software",
  "ejecutivo-de-ventas",
  "analista-contable",
] as const

const LAB_REGIONS = [
  { slug: "nacional", name: "Todo Chile" },
  { slug: "metropolitana", name: "Metropolitana" },
  { slug: "valparaiso", name: "Valparaíso" },
  { slug: "biobio", name: "Biobío" },
  { slug: "antofagasta", name: "Antofagasta" },
] as const

const stats = [
  { id: "plantillas", value: templateSchema.options.length, label: "plantillas exportables" },
  { id: "secciones", value: Object.keys(defaultResumeData.sections).length + 1, label: "secciones personalizables" },
  { id: "cargos", value: cargos.length, label: "cargos con sueldo INE" },
  { id: "caminos", value: methodsCopy.length, label: "modos de inicio" },
]

export default function CurriculumPage() {
  const labCargos: CvLabCargoSalary[] = LAB_CARGO_SLUGS.flatMap((slug) => {
    const cargo = getCargo(slug)
    if (!cargo) return []
    const byRegion = LAB_REGIONS.flatMap((reg) => {
      const cells = salaryCells(cargo.dataGroup.code, reg.slug)
      if (!cells?.p50) return []
      return [
        {
          slug: reg.slug,
          name: reg.name,
          p25: cells.p25,
          p50: cells.p50,
          p75: cells.p75,
        },
      ]
    })
    if (byRegion.length === 0) return []
    return [{ slug: cargo.slug, name: cargo.name, groupName: cargo.dataGroup.name, byRegion }]
  })

  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: "/curriculum" }),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Currículum", path: "/curriculum" },
          ]),
          faqSchema(FAQ),
        ]}
      />

      <CvHero />

      <CvFrame>
        {/* Laboratorio interactivo en vivo: reemplaza las grillas estáticas */}
        <CvInteractiveLab cargos={labCargos} />

        {/* Galería interactiva con filtro de 1 y 2 columnas */}
        <CvTemplates />

        {/* Tres caminos de entrada */}
        <section id="crear" aria-labelledby="crear-titulo" className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Tres puntos de partida
              </p>
              <h2 id="crear-titulo" className={sectionTitle}>
                Elige cómo <em className="italic">empezar</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Los tres caminos abren el mismo editor en tiempo real, sin registro obligatorio. Puedes cambiar de plantilla o método cuando quieras.
            </p>
          </Reveal>

          <Reveal delay={0.08} className="mt-8 space-y-6">
            <MethodCards />
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild className="min-h-11 rounded-full px-6">
                <Link href="/app/cv/editor">
                  Abrir el editor gratis sin cuenta
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="min-h-11 rounded-full px-5">
                <Link href="/ingresar?seguir=/app/cv">Ya tengo cuenta</Link>
              </Button>
            </div>
          </Reveal>
        </section>

        <CvStats stats={stats} />
        <CvFaq items={FAQ} />

        <section
          aria-label="Más sobre currículums"
          className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-4 text-sm md:px-8"
        >
          <Link
            href="/guias/como-hacer-un-curriculum"
            className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Guía paso a paso para redactar un CV
          </Link>
          <Link
            href="/metodologia"
            className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Metodología de datos INE
          </Link>
          <a
            href="https://github.com/amruthpillai/reactive-resume"
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Motor de edición basado en Reactive Resume (MIT)
          </a>
        </section>
      </CvFrame>
      <ContextualLinksBar />
    </>
  )
}

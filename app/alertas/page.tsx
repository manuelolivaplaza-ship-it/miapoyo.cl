import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseIcon,
  CheckIcon,
  CoinsIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import Link from "next/link"
import { CvFaq, CvFrame, Reveal, sectionTitle } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import { cargos, pricesMonthLabel, regions } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { formatCLP } from "@/lib/format"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const TITLE = "Alertas de empleo y radar laboral en Chile"
const DESCRIPTION =
  "Activa gratis alertas y radar de empleos en Chile por cargo, región y modalidad, cruzados con sueldos líquidos oficiales del INE."

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/alertas",
  ogKicker: "Radar y alertas",
})

const FAQ = [
  {
    question: "¿Cómo funciona el radar automático y las alertas de MiApoyo?",
    answer:
      "Configuras tu cargo objetivo, región, modalidad preferida y piso salarial en tu cuenta gratuita. El radar compara cada oferta disponible contra esos criterios y tu perfil o CV para ordenarla por puntaje de compatibilidad de 0 a 100.",
  },
  {
    question: "¿Tiene algún costo crear alertas de empleo?",
    answer:
      "No. Tanto la búsqueda pública de ofertas como el radar automático, los avisos de compatibilidad y el cruce con sueldos oficiales del INE son 100% gratuitos con tu cuenta de MiApoyo.",
  },
  {
    question: "¿De dónde salen las referencias de sueldo que acompañan a las ofertas?",
    answer:
      "Cada referencia salarial proviene de la Encuesta Suplementaria de Ingresos (ESI) del INE, expresada en ingreso líquido mensual actualizado por IPC y desagregada por grupo ocupacional y región.",
  },
  {
    question: "¿Qué pasa si un cargo tiene varios nombres distintos en Chile?",
    answer:
      "El radar reconoce sinónimos habituales en el mercado chileno y equivalencias bilingües para ofertas remotas. Así, al buscar un rol como ejecutivo de ventas o analista de datos, también detecta avisos publicados con títulos equivalentes.",
  },
]

const RELATED_HUBS = [
  {
    href: "/empleos",
    title: "Buscador de empleos",
    description: "Explora directamente el catálogo vigente de ofertas disponibles desde Chile.",
  },
  {
    href: "/sueldos",
    title: "Sueldos por cargo y región",
    description: "Consulta mediana, promedio y percentiles líquidos oficiales antes de fijar tu piso.",
  },
  {
    href: "/curriculum",
    title: "Creador y analizador de CV",
    description: "Sincroniza tus habilidades con tu radar para detectar brechas en segundos.",
  },
  {
    href: "/carreras",
    title: "Carreras y salidas laborales",
    description: "Revisa a qué cargos conduce cada formación y su rango de ingresos.",
  },
  {
    href: "/datos/desempleo",
    title: "Desempleo e informalidad",
    description: "Sigue la tasa trimestral de desocupación e informalidad del INE por región.",
  },
  {
    href: "/guias",
    title: "Guías para postular",
    description: "Manuales paso a paso de currículum, entrevista, trabajo remoto y finiquito.",
  },
]

export default function AlertasPage() {
  const totalSalary = salaryCells("total")
  const monthLabel = totalSalary ? pricesMonthLabel(totalSalary.estimate.pricesMonth) : null
  const nationalMedian = totalSalary?.p50 ? formatCLP(totalSalary.p50) : null

  const criteria = [
    {
      icon: BriefcaseIcon,
      weight: "40% del calce",
      title: "Cargo objetivo y sinónimos chilenos",
      text: `Cruza tu rol principal entre ${cargos.length} cargos oficiales, sus sinónimos locales en Chile y equivalencias en inglés para ofertas remotas autorizadas.`,
    },
    {
      icon: MapPinIcon,
      weight: "30% del calce",
      title: "Región, modalidad y jornada",
      text: `Filtra por cobertura en las ${regions.length} regiones de Chile o modalidad remota, híbrida y presencial, junto con tu preferencia de jornada.`,
    },
    {
      icon: CoinsIcon,
      weight: "15% del calce",
      title: "Referencia salarial líquida INE",
      text:
        nationalMedian && monthLabel
          ? `Compara la renta del aviso contra tu piso mínimo y te muestra la mediana líquida oficial del INE (referencia nacional total: ${nationalMedian} en pesos de ${monthLabel}).`
          : "Compara la renta informada en el aviso contra tu piso mínimo y la referencia líquida oficial del INE para ese grupo ocupacional.",
    },
    {
      icon: SlidersHorizontalIcon,
      weight: "15% del calce",
      title: "Habilidades de tu CV o perfil",
      text: "Contrasta las competencias pedidas en la oferta con las habilidades guardadas en tu currículum de MiApoyo y señala explícitamente lo que calza o falta.",
    },
  ]

  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: "/alertas" }),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Alertas de empleo", path: "/alertas" },
          ]),
          faqSchema(FAQ),
        ]}
      />

      <section
        aria-labelledby="alertas-titulo"
        className="relative flex w-full flex-col items-center overflow-hidden border-b bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,#F4F4F1_0%,#FFFFFF_75%)] pt-14 pb-14 sm:pt-20 sm:pb-20"
      >
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.09] bg-background/90 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
            <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
            <span>Radar de compatibilidad · {cargos.length} cargos · {regions.length} regiones</span>
          </div>

          <h1
            id="alertas-titulo"
            className="display mt-5 max-w-3xl text-[clamp(2.65rem,7.2vw,5.1rem)] leading-[0.95] tracking-[-0.025em] text-foreground"
          >
            Alertas de empleo con datos reales en Chile
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Define tu cargo objetivo, sinónimos chilenos, región, modalidad y piso salarial. El radar de MiApoyo ordena las vacantes según su compatibilidad real con tu perfil y las cruza con sueldos líquidos del INE.
          </p>

          <div className="mt-7 flex w-full flex-col items-stretch justify-center gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3.5">
            <Link
              href="/registro?seguir=%2Fapp%2Fempleos"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-colors hover:bg-foreground/85"
            >
              Activar mi radar gratis
              <ArrowRightIcon aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/empleos"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground/35 hover:bg-[#FAFAFA]"
            >
              Explorar ofertas ahora
            </Link>
          </div>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
            <li className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
              Puntaje explicable de 0 a 100
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
              Cruce con renta líquida oficial INE
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />
              Conectado con tu CV en un clic
            </li>
          </ul>
        </div>
      </section>

      <CvFrame>
        <section id="criterios" aria-labelledby="criterios-titulo" className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Cómo calcula el puntaje
              </p>
              <h2 id="criterios-titulo" className={sectionTitle}>
                Cuatro criterios <em className="italic">transparentes</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Sin cajas negras ni listas al azar: cada alerta explica por qué una vacante aparece arriba y qué requisito falta cubrir.
            </p>
          </Reveal>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {criteria.map((item, index) => {
              const Icon = item.icon
              return (
                <Reveal key={item.title} delay={index * 0.05}>
                  <article className="flex h-full flex-col rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA]">
                        <Icon className="size-4 text-foreground" aria-hidden="true" />
                      </span>
                      <span className="rounded-full border border-black/[0.08] bg-[#FAFAFA] px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                        {item.weight}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                  </article>
                </Reveal>
              )
            })}
          </div>
        </section>

        <section id="ecosistema" aria-labelledby="ecosistema-titulo" className="scroll-mt-24 p-4 py-12 md:p-8 md:py-16 xl:py-20">
          <Reveal className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Datos y herramientas conectadas
              </p>
              <h2 id="ecosistema-titulo" className={sectionTitle}>
                Todo en un solo <em className="italic">flujo</em>.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Antes de activar tus alertas, revisa cuánto paga tu cargo, ajusta tu currículum y conoce el contexto del mercado laboral chileno.
            </p>
          </Reveal>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RELATED_HUBS.map((hub) => (
              <Link
                key={hub.href}
                href={hub.href}
                className="group flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/35 hover:bg-[#FAFAFA]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold tracking-tight text-foreground">{hub.title}</h3>
                    <ArrowUpRightIcon
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{hub.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <CvFaq items={FAQ} />
      </CvFrame>
      <ContextualLinksBar />
    </>
  )
}

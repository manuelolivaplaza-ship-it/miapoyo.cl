import {
  ArrowRightIcon,
  BellRingIcon,
  BookOpenIcon,
  BriefcaseBusinessIcon,
  FileTextIcon,
  LayersIcon,
  ScaleIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  UserCheckIcon,
} from "lucide-react"
import Link from "next/link"
import {
  AsistenteShowcaseStudio,
  type AssistantShowcaseCargo,
} from "@/components/assistant/asistente-showcase-studio"
import { CvFaq, CvFrame, sectionTitle } from "@/components/site/editorial-frame"
import { JsonLd } from "@/components/site/json-ld"
import iaConfig from "@/data/config/ia.json"
import { getCargo, longDate } from "@/lib/data/official"
import { salaryCells, salarySourceNote } from "@/lib/data/views"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"
import { cn } from "@/lib/utils"

const TITLE = "Asistente de carrera con IA: sueldos en Chile"
const DESCRIPTION =
  "Pregunta por sueldos, desempleo, carreras y guías. Responde con los datos de MiApoyo y cita la fuente oficial. También simula entrevistas. Gratis."

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/asistente",
  ogKicker: "Asistente IA",
})

const { messagesPerHour } = iaConfig.limits

const FAQ = [
  {
    question: "¿De dónde saca las cifras el asistente?",
    answer:
      "Consulta los datos de sueldos y desempleo del INE, las fichas de carreras y las guías de MiApoyo. Cada cifra incluye su fuente, su periodo y el enlace a la página donde se publica. Si falta el dato, el asistente lo indica.",
  },
  {
    question: "¿Sabe qué habilidades piden los avisos?",
    answer:
      "Todavía no. Esos datos vendrían de SENCE SABE, que está pendiente, así que el asistente lo dice y no lo inventa. Puede darte consejos generales de preparación, que no son datos.",
  },
  {
    question: "¿Puede ayudarme con un finiquito o un despido?",
    answer:
      "Te da información general, la guía de MiApoyo y la fuente oficial. No reemplaza asesoría legal: para tu caso, consulta en la Inspección del Trabajo o con un abogado.",
  },
  {
    question: "¿Guardan mis conversaciones?",
    answer:
      "Solo guardamos una conversación en tu cuenta si eliges «Guardar conversación». Desde ese momento también se guardan sus nuevos mensajes. Puedes abrir o eliminar el chat desde el historial. Cada mensaje se procesa en un proveedor de inteligencia artificial para generar la respuesta.",
  },
  {
    question: "¿Necesito una cuenta?",
    answer:
      "No para probarlo: puedes enviar hasta 5 mensajes sin cuenta. Si quieres guardar conversaciones, ampliar el límite de uso y conectar tu perfil y postulaciones, crea una cuenta gratuita.",
  },
  {
    question: "¿Cómo funciona el simulador de entrevista?",
    answer:
      "Eliges un cargo y el asistente te hace una pregunta a la vez. Después de cada respuesta te da retroalimentación y sigue con la siguiente.",
  },
  {
    question: "¿Hay un límite de uso?",
    answer: `Hasta ${messagesPerHour} mensajes por hora desde la misma conexión. Si llegas al límite, te avisamos cuánto falta.`,
  },
]

const CRUMBS = [
  { name: "Inicio", path: "/" },
  { name: "Asistente", path: "/asistente" },
]

const SHOWCASE_CARGO_TARGETS = [
  { slug: "analista-de-datos", label: "Analista de datos" },
  { slug: "enfermero", label: "Enfermero/a" },
  { slug: "ejecutivo-comercial", label: "Ejecutivo/a comercial" },
  { slug: "analista-contable", label: "Contador auditor" },
] as const

const PROFILE_LEVELS = [
  {
    level: "Nivel 1",
    title: "Cargo objetivo y región",
    text: "Define qué rol buscas y en qué región de Chile trabajas para que cada referencia salarial parta en el cruce correcto sin tener que aclararlo cada vez.",
    icon: UserCheckIcon,
  },
  {
    level: "Nivel 2",
    title: "Especialidad y herramientas",
    text: "Tus conocimientos técnicos, idiomas y certificaciones permiten que el simulador haga preguntas acordes a tu área real en lugar de consejos genéricos.",
    icon: LayersIcon,
  },
  {
    level: "Nivel 3",
    title: "Experiencia e historial laboral",
    text: "Tus años de trayectoria y cargos previos sirven de base para ordenar logros reales, detectar brechas frente a un aviso y preparar respuestas honestas.",
    icon: BriefcaseBusinessIcon,
  },
  {
    level: "Nivel 4",
    title: "Privacidad y resguardo de datos",
    text: "Antes de enviar contexto al asistente, MiApoyo enmascara en memoria tu RUT, correo y teléfono. Además, los chats solo se guardan si tú activas «Guardar conversación».",
    icon: ShieldCheckIcon,
  },
]

const RELATED_RESOURCES = [
  {
    href: "/metodologia",
    title: "Metodología de datos",
    text: "Cómo procesamos las encuestas del INE, los percentiles líquidos y los umbrales de calidad.",
    icon: ScaleIcon,
  },
  {
    href: "/sueldos",
    title: "Sueldos por cargo y región",
    text: "Explora los percentiles P10 al P90 y compara ofertas salariales en vivo.",
    icon: TrendingUpIcon,
  },
  {
    href: "/curriculum",
    title: "Currículum y analizador",
    text: "Edita tu CV en 14 plantillas y revísalo contra tu ocupación objetivo.",
    icon: FileTextIcon,
  },
  {
    href: "/alertas",
    title: "Alertas y radar personal",
    text: "Guarda tus filtros y conecta avisos reales con tus sesiones de entrevista.",
    icon: BellRingIcon,
  },
  {
    href: "/guias",
    title: "Guías laborales",
    text: "Entrevistas, finiquito, contrato y negociación explicados con normativa vigente.",
    icon: BookOpenIcon,
  },
]

export default function AsistentePage() {
  const showcaseCargos: AssistantShowcaseCargo[] = SHOWCASE_CARGO_TARGETS.flatMap(({ slug, label }) => {
    const cargo = getCargo(slug)
    if (!cargo) return []
    const salary = salaryCells(cargo.dataGroup.code)
    const rawNote = salary ? salarySourceNote(salary.estimate) : null
    return [
      {
        id: cargo.slug,
        label,
        slug: cargo.slug,
        officialName: cargo.name,
        groupCode: cargo.dataGroup.code,
        groupName: cargo.dataGroup.name,
        p25: salary?.p25 ?? null,
        p50: salary?.p50 ?? null,
        p75: salary?.p75 ?? null,
        media: salary?.media ?? null,
        sourceNote: rawNote
          ? {
              ...rawNote,
              downloadedAtLabel: longDate(rawNote.downloadedAt),
            }
          : null,
      },
    ]
  })

  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: "/asistente" }),
          breadcrumbSchema(CRUMBS),
          faqSchema(FAQ),
        ]}
      />

      <AsistenteShowcaseStudio cargos={showcaseCargos} />

      <CvFrame>
        {/* 4 niveles del perfil + privacidad */}
        <section aria-labelledby="niveles-perfil" className="px-4 py-12 sm:px-6 md:p-8 md:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Contexto automático y privado
            </p>
            <h2 id="niveles-perfil" className={cn(sectionTitle, "mt-1")}>
              Cuatro niveles de perfil, sin <em className="italic">repetir quién eres</em>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Cuando completas tu perfil en MiApoyo, el asistente adapta cada consulta salarial, simulación de
              entrevista y preparación de aviso a tu trayectoria real, resguardando tus datos de contacto.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PROFILE_LEVELS.map((item) => {
              const Icon = item.icon
              return (
                <article
                  key={item.level}
                  className="flex flex-col justify-between rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full border border-black/[0.1] bg-background px-2.5 py-0.5 text-[0.6875rem] font-semibold text-foreground">
                        {item.level}
                      </span>
                      <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* Enlaces estratégicos y respaldo oficial */}
        <section aria-labelledby="respaldo-asistente" className="px-4 py-12 sm:px-6 md:p-8 md:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                De dónde salen las respuestas
              </p>
              <h2 id="respaldo-asistente" className={cn(sectionTitle, "mt-1")}>
                Datos oficiales y herramientas <em className="italic">conectadas</em>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                El asistente consulta únicamente los datos oficiales publicados en MiApoyo (sueldos líquidos y desempleo
                del INE, fichas de carreras y guías prácticas). Si una cifra no cumple el estándar estadístico, lo señala
                sin inventarla.
              </p>
            </div>
          </div>

          <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RELATED_RESOURCES.map((res) => {
              const Icon = res.icon
              return (
                <li key={res.href}>
                  <Link
                    href={res.href}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-black/[0.09] bg-background p-5 transition-colors hover:border-foreground/35 hover:bg-[#FAFAFA]"
                  >
                    <div>
                      <span className="inline-flex size-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#FAFAFA] text-foreground transition-colors group-hover:bg-[#121210] group-hover:text-white">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-foreground">{res.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{res.text}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-foreground underline decoration-black/20 underline-offset-4 group-hover:decoration-foreground">
                      <span>Explorar</span>
                      <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        <CvFaq items={FAQ} />
      </CvFrame>
    </>
  )
}

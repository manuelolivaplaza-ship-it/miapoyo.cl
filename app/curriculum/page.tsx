import {
  ArrowDownIcon, ArrowUpRightIcon, ClipboardCheckIcon, DownloadIcon, EyeIcon, LayoutTemplateIcon,
  LockKeyholeIcon, MessageSquareTextIcon, PencilLineIcon, WalletIcon,
} from "lucide-react"
import Link from "next/link"
import { CvToolLoader } from "@/components/cv/cv-tool-loader"
import { ExampleResult } from "@/components/cv/example-result"
import { MethodCards } from "@/components/resume/creator-public"
import { TemplateShowcase } from "@/components/resume/template-showcase"
import { JsonLd } from "@/components/site/json-ld"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { creatorFaq } from "@/content/cv-creador"
import iaConfig from "@/data/config/ia.json"
import { cargos, regions } from "@/lib/data/official"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const TITLE = "Analizador de currículum gratis con IA para Chile"
const DESCRIPTION = "Crea tu currículum en PDF o Word, prueba las plantillas y revisa un CV existente para el cargo al que postulas."

export const metadata = buildMetadata({
  title: TITLE, description: DESCRIPTION, path: "/curriculum", ogKicker: "Currículum con IA",
})

const { analysesPerDay, cvMaxMb } = iaConfig.limits
const FAQ = [
  creatorFaq[0],
  {
    question: "¿Guardan mi currículum o el resultado del análisis?",
    answer: "El servidor descarta el archivo al terminar. El resultado queda visible durante esa visita. Si usas el creador y eliges guardar, el editor deja una copia cifrada en este navegador.",
  },
  {
    question: "¿Qué revisa el analizador?",
    answer: "Revisa secciones, formato de fechas y presencia del cargo o sus sinónimos. También propone mejoras de redacción y muestra el sueldo de referencia del grupo ocupacional según el INE. Las habilidades de los avisos quedan pendientes de datos de SENCE SABE.",
  },
  {
    question: "¿El análisis entrega un puntaje ATS?",
    answer: "Entrega observaciones concretas sobre formato y contenido. En el editor hay un puntaje de revisión de MiApoyo, que considera datos de contacto, secciones y descripciones. Cada sistema de selección aplica sus propios criterios.",
  },
  {
    question: "¿Qué archivos acepta el analizador?",
    answer: `Puedes subir un PDF con texto seleccionable, un Word (.docx) o un TXT de hasta ${cvMaxMb} MB. También puedes pegar el texto si tu PDF es un escaneo.`,
  },
  {
    question: "¿Hay un límite de análisis?",
    answer: `Puedes hacer hasta ${analysesPerDay} análisis al día desde la misma conexión. Si llegas al límite, te avisamos cuándo puedes volver a intentarlo.`,
  },
  {
    question: "¿Puedo revisar los cambios que propone la IA?",
    answer: "Sí. Revisa las sugerencias y mantén los datos que puedas respaldar. El editor muestra los cambios para que los aceptes o descartes.",
  },
]

const editorTools = [
  { icon: EyeIcon, title: "Vista previa en vivo", description: "Mira cómo cambia tu CV mientras lo editas." },
  { icon: MessageSquareTextIcon, title: "Asistente de redacción", description: "Pide un cambio y revisa la sugerencia antes de aplicarla." },
  { icon: ClipboardCheckIcon, title: "Revisión para una oferta", description: "Pega el aviso y compara sus términos con tu CV." },
  { icon: DownloadIcon, title: "Descarga en PDF o Word", description: "Elige el formato que pide la postulación." },
]
const analysisChecks = [
  { icon: LayoutTemplateIcon, title: "Legibilidad", description: "Revisa el orden, las secciones y el formato de fechas." },
  { icon: PencilLineIcon, title: "Redacción de logros", description: "Aclara tus experiencias con la información que ya escribiste." },
  { icon: WalletIcon, title: "Sueldo de referencia", description: "Consulta la mediana del grupo ocupacional del cargo según el INE." },
]

export default function CurriculumPage() {
  const cargoOptions = cargos.map(({ slug, name, synonyms }) => ({ slug, name, synonyms }))
  const regionOptions = regions.map(({ slug, name }) => ({ slug, name }))

  return (
    <>
      <JsonLd data={[
        webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: "/curriculum" }),
        breadcrumbSchema([{ name: "Inicio", path: "/" }, { name: "Currículum", path: "/curriculum" }]),
        faqSchema(FAQ),
      ]} />
      <section aria-labelledby="curriculum-titulo" className="border-b bg-linear-to-b from-background to-muted/55">
        <div className="container-page grid items-center gap-8 pt-14 pb-10 sm:gap-10 sm:pt-20 sm:pb-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:pt-24 lg:pb-20">
          <div>
            <h1 id="curriculum-titulo" className="display text-[clamp(3rem,9.7vw,5rem)] lg:text-[clamp(3.8rem,5.7vw,5.25rem)]">
              Tu currículum, <em className="block">listo para postular.</em>
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
              Crea tu CV, mira cómo queda y descárgalo en PDF o Word. Si ya tienes uno, revísalo para el cargo al que postulas.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-1 sm:mt-8 sm:gap-x-5">
              <Button asChild size="lg" className="h-12 rounded-full px-4 sm:px-5">
                <a href="#crear">Crear mi CV <ArrowDownIcon aria-hidden="true" /></a>
              </Button>
              <a href="#analizar" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
                Analizar mi CV
              </a>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Crea, edita y descarga sin cuenta.</p>
          </div>
          <TemplateShowcase />
        </div>
      </section>

      <section id="crear" aria-labelledby="crear-titulo" className="container-page scroll-mt-3 py-12 sm:py-16">
        <h2 id="crear-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Elige cómo partir</h2>
        <div className="mt-6">
          <MethodCards />
        </div>
        <ul aria-label="Funciones del editor" className="mt-6 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {editorTools.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex gap-3 bg-muted p-4 sm:p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="analizar" aria-labelledby="analizar-titulo" className="scroll-mt-3 border-y bg-muted/45">
        <div className="container-page grid items-start gap-7 py-12 sm:py-16 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
          <div>
            <h2 id="analizar-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Analiza tu CV</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Elige el cargo que buscas y adjunta tu CV para recibir observaciones antes de enviarlo.
            </p>
            <ul className="mt-5 space-y-3 sm:mt-6">
              {analysisChecks.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-background"><Icon className="size-4" aria-hidden="true" /></span>
                  <div>
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
            <a href="#ejemplo" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:no-underline">
              Ver un ejemplo de análisis <ArrowDownIcon className="size-4" aria-hidden="true" />
            </a>
          </div>
          <div className="min-w-0 rounded-[1.5rem] border bg-background p-4 shadow-[0_20px_55px_-44px_rgb(0_0_0/0.35)] sm:p-6">
            <CvToolLoader cargos={cargoOptions} regions={regionOptions} />
          </div>
        </div>
      </section>

      <section id="ejemplo" aria-labelledby="ejemplo-titulo" className="container-page scroll-mt-3 py-12 sm:py-16">
        <h2 id="ejemplo-titulo" className="display text-[2.5rem] sm:text-[3.25rem]">Así se ve un análisis</h2>
        <ExampleResult />
      </section>

      <section aria-labelledby="faq-curriculum" className="border-y bg-muted/45">
        <div className="container-page grid items-start gap-7 py-12 sm:py-16 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div>
            <h2 id="faq-curriculum" className="display text-[2.5rem] sm:text-[3.25rem]">Preguntas frecuentes</h2>
            <Accordion type="single" collapsible className="mt-5 rounded-2xl border bg-background px-4 sm:px-5">
              {FAQ.map(({ question, answer }) => (
                <AccordionItem key={question} value={question}>
                  <AccordionTrigger className="min-h-12 gap-3">{question}</AccordionTrigger>
                  <AccordionContent className="leading-relaxed text-muted-foreground">{answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
          <aside id="privacidad" aria-labelledby="privacidad-titulo" className="scroll-mt-3 rounded-2xl border bg-background p-5 lg:self-end">
            <LockKeyholeIcon className="size-5 text-muted-foreground" aria-hidden="true" />
            <h2 id="privacidad-titulo" className="mt-3 text-lg font-semibold">Tú decides qué compartir</h2>
            <ul className="mt-3 list-disc space-y-2 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li>El análisis comienza cuando das tu consentimiento.</li>
              <li>MiApoyo enmascara RUT, correos y teléfonos antes de enviar el texto a Anthropic.</li>
              <li>El archivo se descarta al terminar el análisis.</li>
            </ul>
            <Link href="/privacidad" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:no-underline">
              Política de privacidad <ArrowUpRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </section>

      <div className="container-page flex flex-wrap items-center gap-x-6 gap-y-1 py-6 text-sm">
        <Link href="/crear-curriculum" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline">Guía y ejemplos para escribir un CV</Link>
        <Link href="/metodologia" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline">Metodología de los datos</Link>
      </div>
    </>
  )
}

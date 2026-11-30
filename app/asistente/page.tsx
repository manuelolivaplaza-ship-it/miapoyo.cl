import Link from "next/link"
import { Chat } from "@/components/assistant/chat"
import { JsonLd } from "@/components/site/json-ld"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import iaConfig from "@/data/config/ia.json"
import { cargos } from "@/lib/data/official"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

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
      "Solo guardamos una conversación en tu cuenta si eliges «Guardar conversación». Desde ese momento también se guardan sus nuevos mensajes. Puedes abrir o eliminar el chat desde el historial. Cada mensaje se procesa en Anthropic para generar la respuesta.",
  },
  {
    question: "¿Necesito una cuenta?",
    answer:
      "Puedes abrir el chat y escribir libremente. Al enviar el primer mensaje, te pedimos que crees una cuenta o ingreses. Conservamos tu borrador mientras lo haces.",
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

export default function AsistentePage() {
  const interviewCargos = cargos.map((c) => ({ slug: c.slug, name: c.name }))

  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: "/asistente" }),
          breadcrumbSchema(CRUMBS),
          faqSchema(FAQ),
        ]}
      />
      <Chat cargos={interviewCargos}>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Conoce cómo se calculan los sueldos y el desempleo en la{" "}
          <Link href="/metodologia" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
            metodología
          </Link>.
        </p>
        <Accordion type="single" collapsible className="mt-4">
          {FAQ.map(({ question, answer }) => (
            <AccordionItem key={question} value={question}>
              <AccordionTrigger className="min-h-12 text-left">{question}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Chat>
    </>
  )
}

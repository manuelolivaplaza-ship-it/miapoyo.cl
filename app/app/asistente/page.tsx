import Link from "next/link"
import { Suspense } from "react"
import { Chat } from "@/components/assistant/chat"
import { LoadingRows } from "@/components/site/states"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import iaConfig from "@/data/config/ia.json"
import { cargos, regions } from "@/lib/data/official"
import { buildMetadata } from "@/lib/seo"

export const metadata = buildMetadata({
  title: "Asistente y simulador de entrevistas",
  description: "Consulta sueldos oficiales, orientación laboral y practica entrevistas paso a paso desde tu cuenta.",
  path: "/app/asistente",
  noindex: true,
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
    question: "¿Cómo funciona el simulador de entrevista?",
    answer:
      "Eliges un cargo o partes desde un aviso guardado en tus postulaciones. El asistente te hace una pregunta a la vez, entrega retroalimentación breve después de cada respuesta y sigue con la siguiente.",
  },
  {
    question: "¿Qué hace el botón «A fondo»?",
    answer:
      "Por defecto el asistente responde rápido. Con «A fondo» dedica más pasos de revisión antes de responder, útil para evaluar respuestas de entrevista o cruzar varios antecedentes.",
  },
  {
    question: "¿Hay un límite de uso?",
    answer: `Hasta ${messagesPerHour} mensajes por hora desde la misma conexión. Si llegas al límite, te avisamos cuánto falta.`,
  },
]

function AssistantLoading() {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col justify-center p-4 sm:p-6 lg:h-dvh">
      <div className="mx-auto w-full max-w-3xl">
        <LoadingRows rows={3} label="Cargando asistente" />
      </div>
    </div>
  )
}

export default function AppAsistentePage() {
  const interviewCargos = cargos.map((c) => ({ slug: c.slug, name: c.name }))
  const regionOptions = regions.map((r) => ({ slug: r.slug, name: r.name }))

  return (
    <Suspense fallback={<AssistantLoading />}>
      <Chat cargos={interviewCargos} regions={regionOptions} embeddedInApp>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Conoce cómo se calculan los sueldos y el desempleo en la{" "}
          <Link href="/metodologia" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
            metodología
          </Link>
          .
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
    </Suspense>
  )
}

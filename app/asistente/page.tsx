import Link from "next/link"
import { Suspense } from "react"
import { Chat } from "@/components/assistant/chat"
import { JsonLd } from "@/components/site/json-ld"
import { LoadingRows } from "@/components/site/states"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import iaConfig from "@/data/config/ia.json"
import { cargos, regions } from "@/lib/data/official"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const TITLE = "Asistente laboral con IA: avisos, sueldos y entrevistas"
const DESCRIPTION =
  "Analiza avisos de empleo contra tu perfil, compara una oferta de sueldo con el INE, escribe tu carta de presentación y ensaya entrevistas. Gratis con tu cuenta."

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/asistente",
  ogKicker: "Asistente IA",
})

const { messagesPerHour } = iaConfig.limits

const FAQ = [
  {
    question: "¿Qué puedo hacer con el asistente?",
    answer:
      "Preguntar por sueldos, desempleo y carreras con cifras oficiales; pegar un aviso para ver cuánto calzas y qué te falta; comparar una oferta de sueldo con el rango del INE; escribir una carta de presentación y ensayar entrevistas con nota de 1 a 7.",
  },
  {
    question: "¿Por qué necesito una cuenta?",
    answer:
      "Con tu cuenta el asistente responde con tu perfil e historial laboral, guarda tus conversaciones y te deja usar las herramientas. Crearla es gratis y solo pide tu correo.",
  },
  {
    question: "¿De dónde saca las cifras?",
    answer:
      "De los datos de sueldos y desempleo del INE, las fichas de carreras y las guías de MiApoyo. Cada cifra trae su fuente, su periodo y el enlace a la página donde se publica. Si falta el dato, el asistente lo dice.",
  },
  {
    question: "¿Cómo se calcula el calce con un aviso?",
    answer:
      "El asistente separa los requisitos del aviso y marca cuáles cumples según tu perfil. El porcentaje se calcula con esos requisitos (los excluyentes pesan el doble), no lo inventa la IA. Antes de analizarlo quitamos correos, teléfonos y RUT del texto.",
  },
  {
    question: "¿Puede ayudarme con un finiquito o un despido?",
    answer:
      "Te da información general, la guía de MiApoyo y la fuente oficial. No reemplaza asesoría legal: para tu caso, consulta en la Inspección del Trabajo o con un abogado.",
  },
  {
    question: "¿Guardan mis conversaciones?",
    answer:
      "Solo si eliges «Guardar conversación». Desde ese momento también se guardan sus nuevos mensajes y puedes abrirlas o eliminarlas desde el historial. Cada mensaje se procesa en un proveedor de inteligencia artificial para generar la respuesta.",
  },
  {
    question: "¿Hay un límite de uso?",
    answer: `Hasta ${messagesPerHour} mensajes por hora. Si llegas al límite, te avisamos cuánto falta.`,
  },
]

const CRUMBS = [
  { name: "Inicio", path: "/" },
  { name: "Asistente", path: "/asistente" },
]

function AssistantLoading() {
  return (
    <div className="flex h-dvh flex-col justify-center p-4 sm:p-6">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="sr-only">¿En qué te puedo ayudar?</h1>
        <LoadingRows rows={3} label="Cargando asistente" />
      </div>
    </div>
  )
}

export default function AsistentePage() {
  const interviewCargos = cargos.map((c) => ({ slug: c.slug, name: c.name }))
  const regionOptions = regions.map((r) => ({ slug: r.slug, name: r.name }))

  return (
    <>
      <JsonLd data={[webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: "/asistente" }), breadcrumbSchema(CRUMBS)]} />
      <Suspense fallback={<AssistantLoading />}>
        <Chat cargos={interviewCargos} regions={regionOptions}>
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
    </>
  )
}

import { ArrowUpRightIcon } from "lucide-react"
import Link from "next/link"
import { ResumeExamples, ResumeFaq } from "@/components/resume/creator-public"
import { ResumePreview } from "@/components/resume/resume-preview"
import { JsonLd } from "@/components/site/json-ld"
import { Button } from "@/components/ui/button"
import { examples, landingFaq, sampleResume } from "@/content/cv-creador"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

const title = "Crear currículum en Chile: guía y ejemplos"
const description = "Aprende a escribir un currículum para postular en Chile. Incluye qué poner sin experiencia, ejemplos por cargo y plantillas de una columna."
export const metadata = buildMetadata({ title, description, path: "/crear-curriculum", ogKicker: "Guía de CV" })

const steps = [
  { title: "Encabeza con tu nombre y el cargo", detail: "Pon un correo que revises y un teléfono de contacto. Incluye tu comuna o ciudad si aporta a la postulación. Puedes dejar fuera el RUT y la dirección exacta." },
  { title: "Describe lo que hiciste", detail: "Parte por las experiencias recientes que calzan con el aviso. Usa una frase por logro, con una acción y un resultado que puedas explicar." },
  { title: "Revisa el formato de entrega", detail: "Usa títulos de sección reconocibles y el mismo formato para todas las fechas. Antes de enviar, abre el archivo y comprueba que el texto se pueda seleccionar." },
]

export default function CvLanding() {
  return (
    <>
      <JsonLd data={[
        faqSchema(landingFaq),
        breadcrumbSchema([{ name: "Inicio", path: "/" }, { name: "Crear currículum", path: "/crear-curriculum" }]),
      ]} />
      <div className="border-b bg-muted/45">
        <section className="container-page grid items-center gap-7 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-17">
          <div>
            <h1 className="display max-w-2xl text-[clamp(3.2rem,7vw,6.35rem)]">Un currículum <em>listo para postular</em></h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Aprende qué poner en tu CV para postular en Chile. Usa una plantilla de una columna y cuenta tu experiencia con ejemplos concretos.
            </p>
            <Button asChild className="mt-6 h-11 rounded-full px-5">
              <Link href="/cv/crear">Crear mi currículum <ArrowUpRightIcon aria-hidden="true" /></Link>
            </Button>
          </div>
          <figure className="hidden rounded-[1.65rem] border bg-muted px-8 pt-7 pb-4 md:block">
            <div className="max-h-[21rem] overflow-hidden rounded-sm [mask-image:linear-gradient(black_92%,transparent)]"><ResumePreview resume={sampleResume} /></div>
            <figcaption className="mt-3 text-xs text-muted-foreground">Ejemplo de analista de datos · Plantilla Clásica</figcaption>
          </figure>
        </section>
      </div>
      <div className="container-page space-y-12 py-10 sm:space-y-15 sm:py-14">
        <section className="max-w-3xl" aria-labelledby="guia-cv">
          <h2 id="guia-cv" className="display text-4xl">Cómo armar tu CV</h2>
          <ol className="mt-5 divide-y border-y">
            {steps.map(({ title: step, detail }) => (
              <li key={step} className="py-4">
                <h3 className="font-semibold">{step}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
              </li>
            ))}
          </ol>
        </section>
        <ResumeExamples items={examples} />
        <ResumeFaq items={landingFaq} />
      </div>
    </>
  )
}

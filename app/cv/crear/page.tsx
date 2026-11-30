import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"
import { MethodCards, ResumeExamples, ResumeFaq } from "@/components/resume/creator-public"
import { JsonLd } from "@/components/site/json-ld"
import { creatorFaq, examples } from "@/content/cv-creador"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const title = "Creador de currículum con IA"
const description = "Crea tu CV desde cero, responde siete preguntas o importa un PDF o Word. Edita en vivo, revisa el calce y descarga en PDF o DOCX."
export const metadata = buildMetadata({ title, description, path: "/cv/crear", ogKicker: "Creador de CV" })

export default function CreateCvPage() {
  return (
    <>
      <JsonLd data={[
        webApplicationSchema({ name: title, description, path: "/cv/crear" }),
        breadcrumbSchema([{ name: "Inicio", path: "/" }, { name: title, path: "/cv/crear" }]),
        faqSchema(creatorFaq),
      ]} />
      <section className="border-b bg-muted/45">
        <div className="container-page pt-12 pb-10 sm:pt-17 sm:pb-14">
          <div className="max-w-2xl">
            <h1 className="display text-[clamp(3rem,7vw,5.75rem)]">Crea tu <em>currículum</em></h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Ordena tu trayectoria, revisa cómo queda y descarga tu CV en PDF o Word.
            </p>
          </div>
          <div aria-labelledby="formas-cv" className="mt-8 sm:mt-11">
            <h2 id="formas-cv" className="mb-3 text-sm font-semibold">Elige cómo partir</h2>
            <MethodCards />
          </div>
        </div>
      </section>
      <div className="container-page space-y-11 py-10 sm:space-y-14 sm:py-14">
        <section aria-labelledby="antes-cv" className="max-w-3xl">
          <h2 id="antes-cv" className="display text-4xl">Antes de exportar</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Revisa tu correo, el nombre del cargo y los periodos. Si tienes una oferta, pégala en el editor para comparar sus términos
            con tu CV. Descarga la versión que indique el aviso.
          </p>
          <Link href="/crear-curriculum" className="mt-2 inline-flex min-h-10 items-center gap-2 text-sm font-medium underline underline-offset-4">
            Ver la guía para escribir un CV <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </section>
        <ResumeExamples items={examples.slice(0, 2)} />
        <ResumeFaq items={creatorFaq} />
      </div>
    </>
  )
}

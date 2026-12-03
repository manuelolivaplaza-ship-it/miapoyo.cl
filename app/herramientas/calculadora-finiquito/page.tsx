import Link from "next/link"
import { ScaleIcon } from "lucide-react"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { FiniquitoCalculator } from "@/components/tools/finiquito-calculator"
import { LABOR_PARAMS } from "@/lib/calculators/chile-laboral"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const TITLE = "Calculadora de finiquito Chile"
const DESCRIPTION =
  "Estima tu finiquito en Chile según causal (art. 159, 160 o 161), años de servicio, aviso previo y feriado proporcional."
const PATH = "/herramientas/calculadora-finiquito"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

export default function CalculadoraFiniquitoPage() {
  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: PATH }),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Calculadora de finiquito", path: PATH },
          ]),
        ]}
      />
      <PageHeader
        title="Calculadora de finiquito"
        description="Calcula una estimación referencial de tu finiquito en Chile según el Código del Trabajo: años de servicio, aviso previo y vacaciones proporcionales."
        crumbs={[{ href: "/", label: "Inicio" }]}
      >
        <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3.5 py-2 text-xs text-foreground/80">
          <ScaleIcon className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
          <span>
            Referencial; no reemplaza asesoría de la Dirección del Trabajo. Vigencia de parámetros:{" "}
            {LABOR_PARAMS.vigenciaLabel}.
          </span>
        </p>
      </PageHeader>

      <div className="container-page py-10 space-y-12">
        <FiniquitoCalculator />

        <section aria-labelledby="fuentes-finiquito" className="max-w-3xl border-t pt-8">
          <h2 id="fuentes-finiquito" className="text-lg font-semibold tracking-tight text-foreground">
            Base legal y fuentes oficiales
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Código del Trabajo (bcn.cl):</strong> causales de término
              de los artículos 159, 160 y 161.
            </li>
            <li>
              <strong className="font-medium text-foreground">Artículo 163 y 172:</strong> indemnización por años de
              servicio con tope de {LABOR_PARAMS.topeAniosServicio} años (contratos desde el 14 de agosto de 1981) y
              tope de {LABOR_PARAMS.topeIndemnizacionUf} UF en la base de cálculo.
            </li>
            <li>
              <strong className="font-medium text-foreground">Artículo 73 (Dirección del Trabajo, dt.gob.cl):</strong>{" "}
              feriado proporcional a razón de 1,25 días hábiles por mes trabajado más los días inhábiles del período.
            </li>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Si quieres entender cada ítem en detalle o revisar plazos de pago y reserva de derechos, lee nuestra{" "}
            <Link
              href="/guias/finiquito"
              className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              guía completa sobre el finiquito en Chile
            </Link>{" "}
            o consulta la{" "}
            <Link href="/metodologia" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
              metodología
            </Link>
            .
          </p>
        </section>
      </div>
    </>
  )
}

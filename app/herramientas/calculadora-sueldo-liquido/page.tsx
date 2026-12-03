import Link from "next/link"
import { ScaleIcon } from "lucide-react"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { SueldoLiquidoCalculator } from "@/components/tools/sueldo-liquido-calculator"
import { LABOR_PARAMS } from "@/lib/calculators/chile-laboral"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { webApplicationSchema } from "@/lib/structured-data/herramientas"

const TITLE = "Calculadora de sueldo líquido Chile"
const DESCRIPTION =
  "Calcula tu sueldo líquido en Chile desde el bruto: descuentos de AFP, Fonasa o Isapre, AFC e Impuesto Único SII."
const PATH = "/herramientas/calculadora-sueldo-liquido"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

export default function CalculadoraSueldoLiquidoPage() {
  return (
    <>
      <JsonLd
        data={[
          webApplicationSchema({ name: TITLE, description: DESCRIPTION, path: PATH }),
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Calculadora de sueldo líquido", path: PATH },
          ]),
        ]}
      />
      <PageHeader
        title="Calculadora de sueldo líquido"
        description="Estima cuánto recibirás a fin de mes en Chile según tu sueldo bruto, AFP, sistema de salud, contrato y tramos de Impuesto Único."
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
        <SueldoLiquidoCalculator />

        <section aria-labelledby="fuentes-sueldo" className="max-w-3xl border-t pt-8">
          <h2 id="fuentes-sueldo" className="text-lg font-semibold tracking-tight text-foreground">
            Fuentes oficiales y parámetros utilizados
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Superintendencia de Pensiones (spensiones.cl):</strong>{" "}
              cotización obligatoria del 10%, comisiones vigentes por AFP y tope imponible de{" "}
              {LABOR_PARAMS.topeImponibleAfpSaludUf} UF.
            </li>
            <li>
              <strong className="font-medium text-foreground">Fonasa e Isapres:</strong> cotización legal mínima del
              7% sobre la renta imponible o valor del plan pactado en UF si es superior.
            </li>
            <li>
              <strong className="font-medium text-foreground">AFC Chile (afc.cl):</strong> cotización del trabajador de
              0,6% para contrato indefinido y 0% para plazo fijo, con tope imponible de{" "}
              {LABOR_PARAMS.topeImponibleAfcUf} UF.
            </li>
            <li>
              <strong className="font-medium text-foreground">Servicio de Impuestos Internos (sii.cl):</strong> tabla
              mensual de Impuesto Único de Segunda Categoría expresada en UTM (tramos desde 13,5 UTM hasta más de 310
              UTM).
            </li>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            ¿Quieres comparar sueldos reales por cargo y región? Revisa los datos oficiales del INE en{" "}
            <Link href="/sueldos" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
              sueldos por cargo
            </Link>{" "}
            y nuestra{" "}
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

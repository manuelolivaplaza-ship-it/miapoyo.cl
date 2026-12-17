import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  CalculatorIcon,
  ScaleIcon,
} from "lucide-react"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { formatClp, LABOR_PARAMS } from "@/lib/calculators/chile-laboral"
import { getCurrentJornadaHours } from "@/lib/calculators/params"
import { programbiUrl } from "@/lib/programbi"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import type { FaqItem } from "@/types"

const TITLE = "Herramientas laborales Chile 2026"
const DESCRIPTION =
  "18 herramientas y calculadoras laborales gratuitas para Chile 2026: sueldo líquido y bruto, finiquito, costo empleador, descripciones de cargo y rangos INE."
const PATH = "/herramientas"

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  ogKicker: "Herramientas",
})

const CALCULATORS = [
  {
    href: "/herramientas/calculadora-sueldo-liquido",
    title: "Calculadora de sueldo líquido",
    description:
      "Calcula tu sueldo líquido desde el bruto con AFP, Fonasa o Isapre, AFC 135,2 UF e Impuesto Único SII.",
    tag: "Remuneraciones",
  },
  {
    href: "/herramientas/calculadora-sueldo-bruto",
    title: "Calculadora de sueldo bruto",
    description:
      "Invierte el cálculo para saber exactamente qué sueldo bruto negociar según el líquido que necesitas.",
    tag: "Remuneraciones",
  },
  {
    href: "/herramientas/calculadora-finiquito",
    title: "Calculadora de finiquito",
    description:
      "Estima indemnización por años de servicio (tope 11 años y 90 UF), aviso previo, feriado proporcional y gratificación.",
    tag: "Término de contrato",
  },
  {
    href: "/herramientas/calculadora-indemnizacion-anos-de-servicio",
    title: "Indemnización por años de servicio",
    description:
      "Calcula años computables, límite de 90 UF, aviso previo y escenarios informativos de recargo judicial Art. 168.",
    tag: "Arts. 163, 168 y 172",
  },
  {
    href: "/herramientas/calculadora-seguro-de-cesantia",
    title: "Calculadora de Seguro de Cesantía (AFC)",
    description:
      "Proyecta tus giros mensuales combinando Cuenta Individual (CIC) y Fondo Solidario de Cesantía (FCS).",
    tag: "Ley 19.728",
  },
  {
    href: "/herramientas/calculadora-horas-extra",
    title: "Calculadora de horas extra",
    description:
      "Calcula el valor de tu hora ordinaria y tus horas extraordinarias al 50% o 100% según jornada vigente.",
    tag: "Art. 32 Código del Trabajo",
  },
  {
    href: "/herramientas/calculadora-vacaciones-proporcionales",
    title: "Calculadora de vacaciones proporcionales",
    description:
      "Estima días hábiles devengados, días inhábiles proyectados y monto indemnizable de feriado proporcional.",
    tag: "Arts. 67 y 73",
  },
  {
    href: "/herramientas/calculadora-gratificacion",
    title: "Calculadora de gratificación legal",
    description:
      "Compara la gratificación garantizada Art. 50 (25% con tope 4,75 IMM) frente al 30% de utilidades Art. 47.",
    tag: "Arts. 47 y 50",
  },
  {
    href: "/herramientas/calculadora-jornada-ley-40-horas",
    title: "Calculadora jornada Ley 40 horas",
    description:
      "Revisa la jornada semanal máxima vigente según fecha (44h, 42h desde abril 2026 o 40h en 2028) y reducción diaria.",
    tag: "Ley 21.561",
  },
  {
    href: "/herramientas/calculadora-sueldo-minimo",
    title: "Calculadora de sueldo mínimo",
    description:
      "Calcula el Ingreso Mínimo Mensual completo o proporcional para jornada parcial y su líquido aproximado.",
    tag: "IMM 2026",
  },
  {
    href: "/herramientas/comparador-ofertas-de-trabajo",
    title: "Comparador de ofertas de trabajo",
    description:
      "Compara dos ofertas lado a lado: líquido real, bonos, beneficios, modalidad presencial o remota y valor hora.",
    tag: "Negociación",
  },
  {
    href: "/herramientas/calculadora-costo-empleador",
    title: "Calculadora de costo empleador",
    description:
      "Estima el costo empresa mensual y anual sumando SIS, AFC empleador, Mutual base/adicional y Reforma Previsional.",
    tag: "Empresa",
  },
  {
    href: "/herramientas/calculadora-licencia-medica",
    title: "Calculadora de licencia médica (SIL)",
    description:
      "Estima el Subsidio por Incapacidad Laboral según días de reposo, regla de carencia de 3 días y promedio previo.",
    tag: "SUSESO / ChileAtiende",
  },
  {
    href: "/herramientas/calculadora-impuesto-aguinaldo-bonos",
    title: "Impuesto a aguinaldo y bonos",
    description:
      "Mide el impacto marginal en cotizaciones e Impuesto Único SII al recibir un bono o aguinaldo imponible.",
    tag: "Impuesto Único SII",
  },
  {
    href: "/herramientas/calculadora-reajuste-sueldo",
    title: "Calculadora de reajuste por IPC",
    description:
      "Calcula el ajuste salarial según variación del IPC acumulado y convierte tu remuneración a UF y UTM.",
    tag: "IPC / UF / UTM",
  },
  {
    href: "/herramientas/generador-descripcion-cargo",
    title: "Generador de descripción de cargo",
    description:
      "Crea descripciones de cargo estructuradas con responsabilidades, requisitos y beneficios según modalidad y seniority.",
    tag: "Empresas",
  },
  {
    href: "/herramientas/plantilla-aviso-empleo",
    title: "Plantilla de aviso de empleo",
    description:
      "Genera avisos listos para publicar en MiApoyo.cl u otros portales y descárgalos en .txt o Word (.docx).",
    tag: "Empresas",
  },
  {
    href: "/herramientas/cuanto-ofrecer-sueldo",
    title: "¿Cuánto ofrecer de sueldo?",
    description:
      "Consulta la mediana y rangos oficiales INE ESI por cargo y región y estima el costo total empleador.",
    tag: "Empresas · INE ESI",
  },
]

const COMMON_ERRORS = [
  {
    title: "Usar porcentajes o topes de años anteriores",
    description:
      "Los topes imponibles (90 UF y 135,2 UF), el Ingreso Mínimo Mensual y la jornada semanal (42 horas desde abril de 2026) cambian el resultado de casi todas las fórmulas.",
  },
  {
    title: "Confundir haberes imponibles con asignaciones no imponibles",
    description:
      "Colación y movilización razonables no pagan AFP, salud ni Impuesto Único, pero tampoco integran la base para años de servicio o gratificación.",
  },
]

const FAQS: FaqItem[] = [
  {
    question: "¿Son gratuitas las 18 herramientas laborales de MiApoyo.cl?",
    answer:
      "Sí. Todas las herramientas son gratuitas, no requieren registro y funcionan directamente en tu navegador con enlaces compartibles.",
  },
  {
    question: "¿Con qué parámetros oficiales están actualizadas en 2026?",
    answer: `Usan la versión oficial ${LABOR_PARAMS.version} (revisada el ${LABOR_PARAMS.revisadoEl}): tope imponible AFP y Salud de ${LABOR_PARAMS.topeImponibleAfpSaludUf} UF, tope AFC de ${LABOR_PARAMS.topeImponibleAfcUf} UF, IMM de ${formatClp(LABOR_PARAMS.imm)}, tramos SII en UTM y jornada de la Ley 21.561.`,
  },
  {
    question: "¿Con qué frecuencia se revisan los valores de UF, UTM y topes legales?",
    answer:
      "Los parámetros oficiales se revisan mensualmente contra publicaciones del SII, Banco Central, Superintendencia de Pensiones y Dirección del Trabajo.",
  },
  {
    question: "¿Puedo compartir o imprimir mis resultados?",
    answer:
      "Sí. Cada calculadora sincroniza los parámetros en la URL para copiar el enlace, enviarlo por WhatsApp o imprimirlo en PDF.",
  },
  {
    question: "¿Estos cálculos reemplazan una liquidación oficial o asesoría legal?",
    answer:
      "No. Son simulaciones referenciales construidas sobre las normas generales del Código del Trabajo y leyes previsionales vigentes.",
  },
  {
    question: "¿Dónde puedo ver sueldos reales de mercado por cargo en Chile?",
    answer:
      "Puedes consultar nuestra sección de sueldos por cargo basada en datos oficiales de la Encuesta Suplementaria de Ingresos (ESI) del INE.",
  },
]

export default function HerramientasHubPage() {
  const jornadaVigente = getCurrentJornadaHours("2026-12-03")

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Herramientas", path: PATH },
          ]),
          faqSchema(FAQS),
        ]}
      />
      <PageHeader
        title="Herramientas laborales"
        description="18 herramientas y calculadoras gratuitas actualizadas a la normativa laboral, previsional y tributaria vigente en Chile en 2026. Sin registro y con enlaces compartibles."
        crumbs={[{ href: "/", label: "Inicio" }]}
      >
        <p className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-3.5 py-2 text-xs text-foreground/80">
          <ScaleIcon className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
          <span>
            Parámetros revisados el {LABOR_PARAMS.revisadoEl} (versión {LABOR_PARAMS.version}): UF{" "}
            {formatClp(LABOR_PARAMS.defaultUf)} · UTM {formatClp(LABOR_PARAMS.defaultUtm)} · IMM{" "}
            {formatClp(LABOR_PARAMS.imm)} · Jornada legal {jornadaVigente}h.
          </span>
        </p>
      </PageHeader>

      <div className="container-page space-y-12 py-10">
        <section aria-labelledby="grid-calculadoras">
          <h2 id="grid-calculadoras" className="sr-only">
            Lista de 18 herramientas laborales
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CALCULATORS.map((calc) => (
              <Link
                key={calc.href}
                href={calc.href}
                className="group flex flex-col justify-between rounded-2xl border border-black/[0.1] bg-background p-6 transition-colors hover:border-black/25"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <CalculatorIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      {calc.tag}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground group-hover:underline underline-offset-4">
                    {calc.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{calc.description}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <span>Abrir calculadora</span>
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Errores comunes */}
        <section aria-labelledby="errores-hub" className="border-t pt-8">
          <h2 id="errores-hub" className="text-lg font-semibold text-foreground">
            Errores comunes al calcular remuneraciones y finiquitos
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {COMMON_ERRORS.map((err) => (
              <article key={err.title} className="rounded-2xl border border-black/[0.08] bg-background p-5">
                <h3 className="flex items-start gap-2 text-sm font-semibold text-foreground">
                  <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
                  <span>{err.title}</span>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{err.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Base legal y fuentes oficiales */}
        <section aria-labelledby="base-legal-hub" className="border-t pt-8">
          <h2 id="base-legal-hub" className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <BookOpenIcon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
            <span>Fuentes oficiales y base legal</span>
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {LABOR_PARAMS.fuentes.map((fuente) => (
              <li key={fuente.url} className="rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-4 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">{fuente.nombre}</p>
                <a
                  href={fuente.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  <span>Consultar fuente oficial</span>
                  <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Bloque contextual ProgramBI y recursos relacionados */}
        <section className="grid gap-6 border-t pt-8 md:grid-cols-2">
          <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6">
            <h2 className="text-base font-semibold text-foreground">
              ¿Necesitas explorar sueldos reales o buscar empleo?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Complementa tus cálculos con datos oficiales de remuneraciones del INE por cargo y región, o explora
              vacantes vigentes en Chile.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/sueldos"
                className="inline-flex min-h-10 items-center rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
              >
                Ver sueldos por cargo
              </Link>
              <Link
                href="/empleos"
                className="inline-flex min-h-10 items-center rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
              >
                Explorar empleos
              </Link>
              <Link
                href="/metodologia"
                className="inline-flex min-h-10 items-center rounded-full border border-black/[0.14] bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-[#FAFAFA]"
              >
                Metodología
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6">
            <h2 className="text-base font-semibold text-foreground">
              Hazlo en Excel en ProgramBI
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Aprende a construir liquidaciones, finiquitos y tableros laborales en Excel y Power BI con los cursos de
              ProgramBI.
            </p>
            <a
              href={programbiUrl("herramientas-hub", "/cursos/excel", "excel")}
              target="_blank"
              rel="noopener"
              data-track="click_programbi"
              data-section="herramientas-hub"
              data-course="excel"
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground/90"
            >
              <span>Hazlo en Excel en ProgramBI</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          </div>
        </section>

        <section aria-labelledby="faq-herramientas" className="border-t pt-8">
          <h2 id="faq-herramientas" className="text-lg font-semibold text-foreground">
            Preguntas frecuentes sobre las herramientas laborales
          </h2>
          <dl className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FAQS.map((item) => (
              <div key={item.question} className="rounded-xl border border-black/[0.08] bg-background p-4">
                <dt className="text-sm font-semibold text-foreground">{item.question}</dt>
                <dd className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  )
}

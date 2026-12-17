import { ArrowRightIcon, CheckCircle2Icon, Link2Icon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { PublishViewTracker } from "@/components/empresas/publish-view-tracker"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { buildMiApoyoComparisonRow } from "@/lib/empresas/competitors"
import { ATS_PROVIDERS } from "@/lib/jobs/ats-connections"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

const miapoyoRow = buildMiApoyoComparisonRow()
const atsListLabel = ATS_PROVIDERS.map((a) => a.name).join(", ")

const FAQS = [
  {
    question: "¿Cuánto cuesta publicar ofertas de empleo o conectar un ATS en MiApoyo.cl?",
    answer:
      "Nada. La publicación directa de vacantes, la carga masiva por Excel o CSV, la conexión de sistemas ATS autorizados y la visualización de postulaciones son 100 % gratuitas para empleadores en Chile.",
  },
  {
    question: "¿Hay límite de postulaciones visibles o planes ocultos?",
    answer:
      "No. No cobramos ni ocultamos datos de postulantes a partir de un cierto número. Mientras tu empresa está en verificación inicial puedes mantener hasta 5 avisos activos simultáneos; una vez verificada no hay límite de avisos ni comisiones.",
  },
  {
    question: "¿Qué requisitos debe cumplir mi empresa para publicar?",
    answer:
      "Cuenta con un RUT de empresa chileno válido (módulo 11) y un correo corporativo cuyo dominio coincida con tu sitio web para verificarte automáticamente en minutos; en caso contrario pasa a revisión manual con motivo explícito.",
  },
  {
    question: "¿Qué sistemas de reclutamiento (ATS) soporta MiApoyo hoy?",
    answer: `Soportamos ${ATS_PROVIDERS.length} ATS (${atsListLabel}), además de sincronización por feeds JSON o XML propios desde tu panel.`,
  },
  {
    question: "¿Cuánto dura un aviso publicado y cómo se renueva o retira?",
    answer:
      "Cada aviso directo tiene una vigencia estándar de 30 días, con recordatorios antes del vencimiento. Desde /empresas/panel puedes renovarlo (hasta 3 veces), pausarlo o marcarlo como cubierto en cualquier momento.",
  },
  {
    question: "¿En qué plazo se verifica mi empresa y se publica un aviso?",
    answer:
      "Cuando tu RUT válido y correo corporativo coinciden con el sitio web de la empresa, la verificación es automática en minutos; en otros casos pasa a revisión manual con motivo explícito.",
  },
  {
    question: "¿Qué ven las personas que revisan mi aviso?",
    answer:
      "Ven los datos reales de tu vacante junto con la mediana salarial líquida oficial del INE para ese grupo ocupacional y región, ayudando a recibir postulaciones mejor informadas.",
  },
  {
    question: "¿Cómo postulan los candidatos y quién ve sus datos?",
    answer:
      "Puedes recibir postulaciones dentro de MiApoyo (con consentimiento explícito y envío directo a tu panel/correo) o redirigir a tu sitio HTTPS corporativo. Solo tu equipo autorizado accede a los postulantes.",
  },
  {
    question: "¿Puedo subir muchas vacantes desde Excel o CSV?",
    answer:
      "Sí. Descarga la plantilla oficial .xlsx o .csv en esta página o en /empresas/panel, valida todas las filas antes de publicar y deshaz cualquier lote completo durante 24 horas si necesitas corregirlo.",
  },
]

const PAGE_TITLE = "Publicar ofertas de empleo gratis en Chile · MiApoyo"
const PAGE_DESC =
  "Publica ofertas de empleo gratis en Chile, sube vacantes por Excel o conecta tu ATS. Sin tope de postulaciones visibles y con referencia INE."

const baseMeta = buildMetadata({
  title: "Publicar ofertas de empleo gratis en Chile",
  description: PAGE_DESC,
  path: "/empresas/publicar",
  ogKicker: "Empresas",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: PAGE_TITLE },
  openGraph: {
    ...baseMeta.openGraph,
    title: PAGE_TITLE,
  },
  twitter: {
    ...baseMeta.twitter,
    title: PAGE_TITLE,
  },
}

const CAPABILITIES = [
  {
    title: "100 % gratis, sin tope de postulaciones",
    description:
      "Publicar avisos, subir planillas Excel/CSV y revisar todos los currículums recibidos no tiene costo ni pagos por desbloqueo.",
  },
  {
    title: `Conexión directa con ${ATS_PROVIDERS.length} ATS y feeds`,
    description: `Sincroniza tus vacantes desde ${atsListLabel}, o conecta un feed JSON/XML propio con actualización automática.`,
  },
  {
    title: "Referencia salarial INE en cada aviso",
    description:
      "Mostramos la mediana líquida oficial del INE junto a tu cargo para dar transparencia salarial sin inventar cifras.",
  },
  {
    title: "Verificación, moderación y control de equipo",
    description:
      "Validación de RUT chileno o dominio corporativo, filtros anti-estafa, roles de equipo, expiración a 30 días y retiro inmediato.",
  },
]

export default function EmpresasPublicarPage() {
  const faqLd = faqSchema(FAQS)
  const breadcrumbLd = breadcrumbSchema([
    { name: "Inicio", path: "/" },
    { name: "Empresas", path: "/empresas" },
    { name: "Publicar ofertas de empleo gratis", path: "/empresas/publicar" },
  ])

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <PublishViewTracker />
      <JsonLd data={faqLd} />
      <JsonLd data={breadcrumbLd} />

      <header className="space-y-5 border-b border-black/[0.08] pb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
          Para empleadores en Chile
        </span>

        <h1 className="display text-[clamp(2.1rem,5vw,3.3rem)] leading-[1.02] tracking-[-0.02em] text-foreground">
          Publicar ofertas de empleo gratis en Chile con datos claros
        </h1>

        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Publica vacantes directamente en minutos, sube decenas de avisos por Excel o conecta el tablero público de tu
          ATS en MiApoyo.cl sin costos ni límites ocultos por postulante.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/empresas/registro"
            data-track="employer_signup_click"
            data-section="empresas-publicar-hero"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Publicar mi primer aviso</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/empresas/conectar"
            prefetch={false}
            data-track="employer_ats_connect_click"
            data-section="empresas-publicar-hero"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-black/[0.15] bg-background px-6 text-sm font-medium text-foreground hover:border-black/25"
          >
            <Link2Icon className="size-4" aria-hidden="true" />
            <span>Conectar mi ATS</span>
          </Link>
          <Link
            href="/empresas/panel?vista=carga-masiva"
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full border border-black/[0.09] px-5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Carga masiva Excel / CSV
          </Link>
          <Link
            href="/empresas/panel"
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Ya tengo cuenta
          </Link>
        </div>
      </header>

      <section className="mt-10 space-y-5">
        <h2 className="text-lg font-semibold text-foreground">Qué incluye la plataforma para empresas</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {CAPABILITIES.map((cap) => (
            <article key={cap.title} className="space-y-2 rounded-2xl border border-black/[0.09] bg-background p-5">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <CheckCircle2Icon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                <span>{cap.title}</span>
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{cap.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 space-y-4 rounded-2xl border border-black/[0.09] bg-background p-6">
        <h2 className="text-lg font-semibold text-foreground">Cómo funciona paso a paso</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>
            <strong className="text-foreground">100 % gratis para empresas:</strong> {miapoyoRow.publicacionGratis}. Todas las
            funciones de publicación, ATS, carga masiva y gestión de postulantes son gratuitas.
          </li>
          <li>
            <strong className="text-foreground">Verificación:</strong> Verificación automática en minutos cuando tu RUT
            válido y correo corporativo coinciden con el sitio web de la empresa; en otros casos pasa a revisión manual
            con motivo explícito.
          </li>
          <li>
            <strong className="text-foreground">Duración, renovación y retiro:</strong> {miapoyoRow.duracionAviso}. Puedes
            pausar o cerrar un aviso en 1 clic desde tu panel.
          </li>
          <li>
            <strong className="text-foreground">Qué ve quien postula:</strong> {miapoyoRow.referenciaSalarial}.
          </li>
        </ol>
        <div className="flex flex-wrap gap-3 pt-2 text-xs font-medium">
          <Link href="/empresas/precios" className="underline underline-offset-4 hover:no-underline">
            Ver comparativa de precios en Chile
          </Link>
          <Link href="/empresas/portales-de-empleo-chile" className="underline underline-offset-4 hover:no-underline">
            Portales de empleo para empresas
          </Link>
          <Link href="/empresas/alternativa-a-laborum" className="underline underline-offset-4 hover:no-underline">
            Alternativa a Laborum
          </Link>
          <Link href="/empresas/alternativa-a-computrabajo" className="underline underline-offset-4 hover:no-underline">
            Alternativa a Computrabajo
          </Link>
          <Link href="/empresas/guias/como-publicar-una-oferta-de-trabajo" className="underline underline-offset-4 hover:no-underline">
            Cómo publicar una oferta de trabajo
          </Link>
          <Link href="/empresas/guias/como-redactar-un-aviso-de-trabajo" className="underline underline-offset-4 hover:no-underline">
            Cómo redactar un aviso de trabajo
          </Link>
          <Link href="/empresas/guias/como-reclutar-personal" className="underline underline-offset-4 hover:no-underline">
            Cómo reclutar personal
          </Link>
          <Link href="/herramientas/calculadora-costo-empleador" className="underline underline-offset-4 hover:no-underline">
            Calculadora de costo empleador
          </Link>
          <Link href="/sueldos" className="underline underline-offset-4 hover:no-underline">
            Sueldos de referencia INE
          </Link>
          <Link href="/empresas" className="underline underline-offset-4 hover:no-underline">
            Directorio de empresas
          </Link>
        </div>
      </section>

      <section className="mt-10 space-y-4 rounded-2xl border border-black/[0.09] bg-[#FAFAFA] p-6">
        <h2 className="text-lg font-semibold text-foreground">Cómo publicar vacantes por Excel o CSV</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Descarga la plantilla oficial, respeta los nombres de columna y listas desplegables (modalidad, jornada,
          contrato), evita fórmulas o macros y sube el archivo desde la pestaña «Carga Excel / CSV» de tu panel.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href="/api/empresas/panel/plantilla?formato=xlsx"
            className="inline-flex min-h-10 items-center rounded-full bg-[#121210] px-5 text-xs font-medium text-white hover:bg-[#121210]/85"
          >
            Descargar plantilla Excel (.xlsx)
          </a>
          <a
            href="/api/empresas/panel/plantilla?formato=csv"
            className="inline-flex min-h-10 items-center rounded-full border border-black/[0.15] bg-background px-5 text-xs font-medium text-foreground hover:border-black/25"
          >
            Descargar plantilla CSV
          </a>
        </div>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Preguntas frecuentes</h2>
        <div className="divide-y divide-black/[0.08] rounded-2xl border border-black/[0.09] bg-background">
          {FAQS.map((item) => (
            <div key={item.question} className="space-y-1.5 p-5">
              <h3 className="text-sm font-semibold text-foreground sm:text-base">{item.question}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <ContextualLinksBar excludePath="/empresas/publicar" />
    </main>
  )
}

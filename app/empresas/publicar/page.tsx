import { ArrowRightIcon, CheckCircle2Icon, Link2Icon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"

const FAQS = [
  {
    question: "¿Tiene costo publicar un aviso o conectar un ATS en MiApoyo.cl?",
    answer:
      "No. La publicación directa de vacantes y la conexión de sistemas de reclutamiento (ATS) autorizados son gratuitas para empresas en Chile.",
  },
  {
    question: "¿Qué requisitos debe cumplir mi empresa para publicar?",
    answer:
      "Debes contar con un RUT de empresa chileno válido o un correo corporativo propio, además de confirmar tu correo mediante un enlace de verificación antes de la revisión de moderación.",
  },
  {
    question: "¿Qué sistemas de reclutamiento (ATS) puedo conectar automáticamente?",
    answer:
      "Puedes conectar tableros públicos de Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR y Buk, previa autorización expresa y verificación por correo corporativo.",
  },
  {
    question: "¿Cómo gestiono postulaciones y cierres de avisos?",
    answer:
      "Desde el panel de empresas (/empresas/panel) puedes ingresar con enlace mágico a tu correo verificado para revisar postulaciones directas, descargar CV en JSON, actualizar estados, renovar o cerrar avisos.",
  },
]

const baseMeta = buildMetadata({
  title: "Publicar empleo gratis en Chile",
  description:
    "Publica vacantes gratis en Chile o conecta tu ATS autorizado en MiApoyo.cl. Moderación transparente, postulación directa y métricas reales.",
  path: "/empresas/publicar",
  ogKicker: "Empresas",
})

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: "Publicar empleo gratis en Chile · MiApoyo" },
  openGraph: {
    ...baseMeta.openGraph,
    title: "Publicar empleo gratis en Chile · MiApoyo",
  },
  twitter: {
    ...baseMeta.twitter,
    title: "Publicar empleo gratis en Chile · MiApoyo",
  },
}

const CAPABILITIES = [
  {
    title: "Publicación directa con verificación",
    description:
      "Formulario estructurado con cargo, comuna, modalidad, jornada (incluyendo Ley 21.561) y sueldo opcional. Cada aviso pasa por verificación de correo y moderación anti-estafa.",
  },
  {
    title: "Conexión automática con 8 ATS",
    description:
      "Sincroniza tus vacantes públicas desde Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Teamtailor, BambooHR o Buk con autorización versionada y revocable en 1 clic.",
  },
  {
    title: "Postulación directa y exportación JSON",
    description:
      "Las personas pueden postular en 1 clic con consentimiento explícito desde el aviso, y tú recibes notificación por correo junto con acceso al panel para descargar los datos.",
  },
  {
    title: "Perfil público con métricas medidas",
    description:
      "Cada empresa cuenta con perfil propio donde se muestran sus vacantes vigentes, comentario oficial de la empresa y métricas reales solo cuando superan el umbral mínimo de datos.",
  },
]

export default function EmpresasPublicarPage() {
  const faqLd = faqSchema(FAQS)
  const breadcrumbLd = breadcrumbSchema([
    { name: "Inicio", path: "/" },
    { name: "Empresas", path: "/empresas" },
    { name: "Publicar empleo", path: "/empresas/publicar" },
  ])

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={faqLd} />
      <JsonLd data={breadcrumbLd} />

      <header className="space-y-5 border-b border-black/[0.08] pb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
          Para empleadores en Chile
        </span>

        <h1 className="display text-[clamp(2.1rem,5vw,3.3rem)] leading-[1.02] tracking-[-0.02em] text-foreground">
          Publica empleos gratis en Chile con datos claros
        </h1>

        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Publica vacantes directamente en minutos o conecta el tablero público de tu ATS para mantener tus ofertas
          actualizadas en MiApoyo.cl sin costos ni intermediarios.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/empleos/publicar"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white hover:bg-[#121210]/85"
          >
            <span>Publicar un aviso ahora</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/empresas/conectar"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-black/[0.15] bg-background px-6 text-sm font-medium text-foreground hover:border-foreground"
          >
            <Link2Icon className="size-4" aria-hidden="true" />
            <span>Conectar mi ATS</span>
          </Link>
          <Link
            href="/empresas/panel"
            className="inline-flex min-h-11 items-center rounded-full border border-black/[0.09] px-5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Ir al panel de empresas
          </Link>
        </div>
      </header>

      <section className="mt-10 space-y-5">
        <h2 className="text-lg font-semibold text-foreground">Qué incluye la plataforma para empresas</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {CAPABILITIES.map((cap) => (
            <article
              key={cap.title}
              className="space-y-2 rounded-2xl border border-black/[0.09] bg-background p-5"
            >
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <CheckCircle2Icon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                <span>{cap.title}</span>
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{cap.description}</p>
            </article>
          ))}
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

import Link from "next/link"
import { Suspense } from "react"
import { OptoutForm } from "@/components/jobs/optout-form"
import { ContextualLinksBar } from "@/components/site/contextual-links-bar"
import { JsonLd } from "@/components/site/json-ld"
import { PageHeader } from "@/components/site/page-header"
import { breadcrumbSchema } from "@/lib/schema"
import { buildMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

export const metadata = buildMetadata({
  title: "Retirar avisos de tu empresa",
  description:
    "Solicita el retiro inmediato de las vacantes asociadas al dominio de tu empresa en MiApoyo.cl mediante verificación por correo, DNS o archivo.",
  path: "/empresas/retirar",
  ogKicker: "Empresas",
})

async function OptoutFormLoader({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; domain?: string; alcance?: string }>
}) {
  const params = await searchParams
  const initialScope = params.alcance === "logo" ? "logo" : "all"
  return <OptoutForm initialToken={params.token} initialDomain={params.domain} initialScope={initialScope} />
}

export default function RetirarEmpresaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; domain?: string; alcance?: string }>
}) {
  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Retirar avisos de tu empresa en MiApoyo.cl",
    description:
      "Formulario de retiro inmediato de vacantes por dominio para empleadores en MiApoyo.cl.",
    url: `${siteConfig.url}/empresas/retirar`,
    inLanguage: "es-CL",
    isPartOf: { "@id": `${siteConfig.url}/#website` },
    publisher: { "@id": `${siteConfig.url}/#organization` },
  }

  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd,
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "Empresas", path: "/empresas" },
            { name: "Retirar avisos", path: "/empresas/retirar" },
          ]),
        ]}
      />
      <PageHeader
        title="Retirar avisos de tu empresa"
        description="Si tu empresa prefiere no aparecer en el catálogo de MiApoyo.cl, ingresa tu dominio. Ocultamos los avisos de inmediato mientras verificas la propiedad."
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/empresas", label: "Empresas" },
        ]}
      />

      <div className="container-page max-w-3xl space-y-8 py-10">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border bg-[#FAFAFA]" />}>
          <OptoutFormLoader searchParams={searchParams} />
        </Suspense>

        <div className="rounded-xl border p-5 text-sm text-muted-foreground">
          <p>
            También puedes bloquear nuestras consultas técnicas mediante{" "}
            <code className="text-foreground">robots.txt</code>. Revisa las instrucciones en{" "}
            <Link href="/bot" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
              documentación de MiApoyoBot
            </Link>{" "}
            o consulta el{" "}
            <Link href="/fuentes" className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
              registro público de fuentes
            </Link>
            .
          </p>
        </div>
      </div>

      <ContextualLinksBar excludePath="/empresas/retirar" />
    </>
  )
}

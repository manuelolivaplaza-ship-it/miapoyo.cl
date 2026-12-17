import { ChevronDownIcon } from "lucide-react"
import Link from "next/link"
import { programbiUrl } from "@/lib/programbi"
import { siteConfig } from "@/lib/site"
import { Logo } from "./logo"

const groups = [
  {
    title: "Buscar trabajo",
    links: [
      { href: "/empleos", label: "Empleos" },
      { href: "/alertas", label: "Alertas de empleo" },
      { href: "/curriculum", label: "Creador y análisis de CV" },
      { href: "/asistente", label: "Asistente laboral" },
      { href: "/guias", label: "Guías laborales" },
      { href: "/herramientas", label: "Calculadoras laborales" },
      { href: "/herramientas/calculadora-sueldo-liquido", label: "Calculadora de sueldo líquido" },
      { href: "/herramientas/calculadora-finiquito", label: "Calculadora de finiquito" },
      { href: "/empresas", label: "Directorio de empresas" },
      { href: "/empresas/publicar", label: "Publicar empleo (empresas)" },
      { href: "/empresas/precios", label: "Precios para empresas" },
      { href: "/empresas/portales-de-empleo-chile", label: "Portales de empleo Chile" },
    ],
  },
  {
    title: "Datos del mercado",
    links: [
      { href: "/sueldos", label: "Sueldos por cargo" },
      { href: "/ruta-salarial", label: "Ruta salarial" },
      { href: "/carreras", label: "Carreras y salidas" },
      { href: "/datos/desempleo", label: "Desempleo en Chile" },
      { href: "/indice", label: "Índice MiApoyo" },
    ],
  },
  {
    title: "Transparencia",
    links: [
      { href: "/nuestra-promesa", label: "Nuestra promesa" },
      { href: "/metodologia", label: "Metodología" },
      { href: "/fuentes", label: "Fuentes y licencias" },
      { href: "/datos/descargas", label: "Descargar datos CSV" },
      { href: "/quienes-somos", label: "Quiénes somos" },
      { href: "/prensa", label: "Prensa" },
      { href: "/politica-editorial", label: "Política editorial" },
      { href: "/autores", label: "Autores" },
    ],
  },
  {
    title: "Tu cuenta",
    links: [
      { href: "/registro", label: "Crear cuenta gratis" },
      { href: "/ingresar", label: "Iniciar sesión" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer data-site-chrome className="mt-auto border-t">
      <div className="container-page grid gap-10 py-12 max-md:gap-6 max-md:py-8 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">
            Empleo, sueldos y orientación laboral para Chile. Gratis.
          </p>
          <p className="mt-6 text-sm">
            Una iniciativa de{" "}
            <a
              href={programbiUrl("footer")}
              target="_blank"
              rel="noopener"
              data-track="click_programbi"
              data-section="footer"
              className="font-medium underline underline-offset-4 hover:no-underline"
            >
              ProgramBI
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Entidad responsable: {siteConfig.legalEntity}
          </p>
          {siteConfig.contactEmail && (
            <p className="mt-1 text-xs text-muted-foreground">
              Contacto:{" "}
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="underline underline-offset-4 hover:text-foreground"
              >
                {siteConfig.contactEmail}
              </a>
            </p>
          )}
        </div>
        {/* Celular: un acordeón por grupo, cerrado por defecto. Los enlaces siguen en el HTML. */}
        <div className="border-t md:hidden">
          {groups.map((group) => (
            <details key={group.title} className="group border-b">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground [&::-webkit-details-marker]:hidden">
                {group.title}
                <ChevronDownIcon
                  className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <nav aria-label={group.title} className="pb-3">
                <ul className="space-y-0.5">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        prefetch={false}
                        className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          ))}
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title} className="max-md:hidden">
            <h2 className="text-sm font-medium">{group.title}</h2>
            <ul className="mt-3 space-y-1">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="inline-flex min-h-9 items-center text-sm text-muted-foreground hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-2 py-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
            <p>MiApoyo.cl</p>
            <p className="text-xs">Editor de CV basado en Reactive Resume (MIT)</p>
          </div>
          <ul className="flex gap-5">
            <li>
              <Link href="/privacidad" className="inline-flex min-h-9 items-center hover:text-foreground">
                Privacidad
              </Link>
            </li>
            <li>
              <Link href="/terminos" className="inline-flex min-h-9 items-center hover:text-foreground">
                Términos
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}

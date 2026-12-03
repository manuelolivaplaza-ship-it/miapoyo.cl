import Link from "next/link"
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
    ],
  },
  {
    title: "Datos del mercado",
    links: [
      { href: "/sueldos", label: "Sueldos por cargo" },
      { href: "/carreras", label: "Carreras y salidas" },
      { href: "/datos/desempleo", label: "Desempleo en Chile" },
      { href: "/indice", label: "Índice MiApoyo" },
    ],
  },
  {
    title: "Transparencia",
    links: [
      { href: "/metodologia", label: "Metodología" },
      { href: "/fuentes", label: "Fuentes y licencias" },
      { href: "/datos/descargas", label: "Descargar datos CSV" },
      { href: "/quienes-somos", label: "Quiénes somos" },
      { href: "/prensa", label: "Prensa" },
      { href: "/politica-editorial", label: "Política editorial" },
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
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">
            Empleo, sueldos y orientación laboral para Chile. Gratis.
          </p>
          <p className="mt-6 text-sm">
            Una iniciativa de{" "}
            <a
              href={siteConfig.programbi.url}
              target="_blank"
              rel="noopener nofollow"
              data-track="click_programbi"
              data-section="footer"
              className="font-medium underline underline-offset-4 hover:no-underline"
            >
              ProgramBI
              <span className="sr-only"> (abre en una pestaña nueva)</span>
            </a>
          </p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-sm font-medium">{group.title}</h2>
            <ul className="mt-3 space-y-1">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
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
          <p>MiApoyo.cl</p>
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

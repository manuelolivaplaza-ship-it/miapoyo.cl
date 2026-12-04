import Link from "next/link"

const DEFAULT_LINKS = [
  { href: "/empleos", label: "Ofertas de empleo en Chile" },
  { href: "/sueldos", label: "Sueldos por cargo y región" },
  { href: "/herramientas", label: "Calculadoras laborales" },
  { href: "/ruta-salarial", label: "Ruta de mejora salarial" },
  { href: "/guias", label: "Guías laborales" },
  { href: "/datos/desempleo", label: "Desempleo por región y sexo" },
  { href: "/indice/metodologia", label: "Metodología del Índice MiApoyo" },
  { href: "/empresas/publicar", label: "Publicar empleo gratis" },
  { href: "/nuestra-promesa", label: "Nuestra promesa" },
  { href: "/bot", label: "Rastreador MiApoyoBot" },
  { href: "/empresas/retirar", label: "Retirar avisos de empresa" },
]

export function ContextualLinksBar({
  title = "Sigue explorando MiApoyo",
  excludePath,
}: {
  title?: string
  excludePath?: string
}) {
  const links = DEFAULT_LINKS.filter((l) => l.href !== excludePath)
  return (
    <aside
      aria-label={title}
      className="mx-auto mt-10 w-full max-w-[90rem] border-t border-black/[0.08] px-4 py-8 sm:px-6 lg:px-12"
    >
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="inline-flex min-h-9 items-center rounded-full border border-black/[0.1] bg-[#FAFAFA] px-3.5 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-background"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  )
}

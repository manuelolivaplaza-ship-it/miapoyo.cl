const rawUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://miapoyo.cl"

export const siteConfig = {
  name: "MiApoyo",
  domain: "miapoyo.cl",
  url: rawUrl.endsWith("/") ? rawUrl.slice(0, -1) : rawUrl,
  description:
    "Busca empleo en Chile, revisa sueldos por cargo y región, analiza tu CV contra el cargo que buscas y recibe alertas de ofertas. Gratis.",
  locale: "es_CL",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null,
  legalEntity: process.env.NEXT_PUBLIC_LEGAL_ENTITY?.trim() || "ProgramBI",
  programbi: {
    name: "ProgramBI",
    url: "https://www.programbi.com",
  },
}

export interface NavItem {
  href: string
  label: string
}

export const mainNav: NavItem[] = [
  { href: "/empleos", label: "Empleos" },
  { href: "/curriculum", label: "Currículum" },
  { href: "/asistente", label: "Asistente IA" },
  { href: "/sueldos", label: "Sueldos" },
  { href: "/carreras", label: "Carreras" },
  { href: "/datos/desempleo", label: "Datos" },
]

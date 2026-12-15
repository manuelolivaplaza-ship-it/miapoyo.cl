import comunasData from "@/data/official/comunas.json"
import { getCargo } from "@/lib/data/official"

const FULL_REGION_NAMES: Record<string, string> = {
  "arica-y-parinacota": "Región de Arica y Parinacota",
  tarapaca: "Región de Tarapacá",
  antofagasta: "Región de Antofagasta",
  atacama: "Región de Atacama",
  coquimbo: "Región de Coquimbo",
  valparaiso: "Región de Valparaíso",
  metropolitana: "Región Metropolitana",
  santiago: "Región Metropolitana",
  ohiggins: "Región de O'Higgins",
  maule: "Región del Maule",
  nuble: "Región de Ñuble",
  biobio: "Región del Biobío",
  araucania: "Región de La Araucanía",
  "los-rios": "Región de Los Ríos",
  "los-lagos": "Región de Los Lagos",
  aysen: "Región de Aysén",
  magallanes: "Región de Magallanes",
}

const COMUNA_BY_SLUG = new Map<string, string>(
  (comunasData.comunas as Array<{ slug: string; nombre: string }>).map((c) => [c.slug, c.nombre]),
)

function titleCaseFromSlug(slug: string): string {
  return decodeURIComponent(slug)
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function fullRegionName(slugOrName: string): string {
  const key = slugOrName.trim().toLowerCase()
  return FULL_REGION_NAMES[key] ?? slugOrName
}

export function fullRegionWithArticle(slug: string): string {
  return `la ${fullRegionName(slug)}`
}

export function comunaNameBySlug(slug: string): string | null {
  const clean = decodeURIComponent(slug).trim().toLowerCase()
  return COMUNA_BY_SLUG.get(clean) ?? null
}

export function isKnownComunaSlug(slug: string): boolean {
  const clean = decodeURIComponent(slug).trim().toLowerCase()
  return COMUNA_BY_SLUG.has(clean)
}

export function humanFacetLinkLabel(path: string, companyNames?: Map<string, string>): string {
  const clean = path.split("?")[0].replace(/\/$/, "")
  if (clean === "/empresas") return "Directorio de empresas"
  if (clean.startsWith("/empresas/")) {
    const slug = decodeURIComponent(clean.slice("/empresas/".length))
    return companyNames?.get(slug) ?? titleCaseFromSlug(slug)
  }

  if (clean === "/empleos/remoto") return "Empleos remotos en Chile"
  if (clean === "/empleos/part-time") return "Empleos part-time en Chile"
  if (clean === "/empleos/sin-experiencia") return "Empleos sin experiencia"
  if (clean === "/empleos/practica-profesional") return "Prácticas profesionales"

  if (clean.startsWith("/empleos/region/")) {
    const slug = clean.slice("/empleos/region/".length)
    return `Empleos en ${fullRegionWithArticle(slug)}`
  }
  if (clean.startsWith("/empleos/comuna/")) {
    const slug = clean.slice("/empleos/comuna/".length)
    return `Empleos en ${comunaNameBySlug(slug) ?? titleCaseFromSlug(slug)}`
  }

  if (clean.startsWith("/empleos/")) {
    const parts = clean.slice("/empleos/".length).split("/").filter(Boolean)
    if (parts.length === 1) {
      const cargo = getCargo(parts[0])
      return cargo ? `${cargo.name} en Chile` : titleCaseFromSlug(parts[0])
    }
    if (parts.length === 2) {
      const cargo = getCargo(parts[0])
      const cargoLabel = cargo ? cargo.name : titleCaseFromSlug(parts[0])
      return `${cargoLabel} en ${fullRegionName(parts[1])}`
    }
    if (parts.length === 3) {
      const cargo = getCargo(parts[0])
      const cargoLabel = cargo ? cargo.name : titleCaseFromSlug(parts[0])
      const comunaLabel = comunaNameBySlug(parts[2]) ?? titleCaseFromSlug(parts[2])
      return `${cargoLabel} en ${comunaLabel}`
    }
  }

  return clean
}

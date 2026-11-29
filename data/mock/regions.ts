import type { Region } from "@/types"

// Las 16 regiones de Chile, de norte a sur. Este archivo no es de ejemplo.
export const regions: Region[] = [
  { slug: "arica-y-parinacota", name: "Arica y Parinacota", officialName: "Región de Arica y Parinacota" },
  { slug: "tarapaca", name: "Tarapacá", officialName: "Región de Tarapacá" },
  { slug: "antofagasta", name: "Antofagasta", officialName: "Región de Antofagasta" },
  { slug: "atacama", name: "Atacama", officialName: "Región de Atacama" },
  { slug: "coquimbo", name: "Coquimbo", officialName: "Región de Coquimbo" },
  { slug: "valparaiso", name: "Valparaíso", officialName: "Región de Valparaíso" },
  { slug: "metropolitana", name: "Metropolitana", officialName: "Región Metropolitana de Santiago" },
  { slug: "ohiggins", name: "O'Higgins", officialName: "Región del Libertador General Bernardo O'Higgins" },
  { slug: "maule", name: "Maule", officialName: "Región del Maule" },
  { slug: "nuble", name: "Ñuble", officialName: "Región de Ñuble" },
  { slug: "biobio", name: "Biobío", officialName: "Región del Biobío" },
  { slug: "araucania", name: "La Araucanía", officialName: "Región de La Araucanía" },
  { slug: "los-rios", name: "Los Ríos", officialName: "Región de Los Ríos" },
  { slug: "los-lagos", name: "Los Lagos", officialName: "Región de Los Lagos" },
  { slug: "aysen", name: "Aysén", officialName: "Región de Aysén del General Carlos Ibáñez del Campo" },
  { slug: "magallanes", name: "Magallanes", officialName: "Región de Magallanes y de la Antártica Chilena" },
]

export function getRegion(slug: string): Region | undefined {
  return regions.find((r) => r.slug === slug)
}

export function regionName(slug: string): string {
  return getRegion(slug)?.name ?? "Todo Chile"
}

import "server-only"
import { careers, cargos, groupName, regions } from "@/lib/data/official"
import { salaryCells } from "@/lib/data/views"
import { formatCLPShort } from "@/lib/format"
import type { SearchCareer, SearchCargo } from "@/lib/salary-search"
import { isRegionalPair } from "@/lib/seo/publicacion"

// Datos del buscador de sueldos (hero y barra inferior): cargos con su mediana de grupo y regiones publicadas.
export function searchCargos(): SearchCargo[] {
  return cargos.map((c) => {
    const p50 = salaryCells(c.dataGroup.code)?.p50
    return {
      slug: c.slug,
      name: c.name,
      synonyms: c.synonyms,
      group: groupName(c.dataGroup.code),
      median: p50 != null ? formatCLPShort(p50) : null,
      regions: regions.filter((r) => isRegionalPair(c.slug, r.slug)).map((r) => r.slug),
    }
  })
}

export const searchRegions = () => regions.map(({ slug, name }) => ({ slug, name }))

const careerAliases: Record<string, string[]> = {
  medicina: ["médicos", "médicas"],
  enfermeria: ["enfermeros", "enfermeras"],
  psicologia: ["psicólogos", "psicólogas"],
  derecho: ["abogados", "abogadas"],
  "ingenieria-comercial": ["ingeniero comercial", "ingeniera comercial", "ingenieros comerciales", "ingenieras comerciales", "ing comercial"],
  "contador-auditor": ["contadora auditora", "contadores auditores", "contadoras auditoras", "contabilidad y auditoría"],
  "ingenieria-civil-industrial": ["ingeniero civil industrial", "ingeniera civil industrial", "ingeniería industrial", "ingeniero industrial", "ingeniera industrial"],
  "ingenieria-en-computacion-e-informatica": ["ingeniería informática", "ingeniero informático", "ingeniera informática", "ingeniería en computación"],
  "tecnico-en-enfermeria": ["técnica en enfermería", "técnicos en enfermería", "técnicas en enfermería"],
}

export const searchCareers = (): SearchCareer[] =>
  careers.map(({ slug, name, cargoSlugs }) => ({ slug, name, cargoSlugs, synonyms: careerAliases[slug] ?? [] }))

// Cargos de ejemplo para atajos y el buscador vacío: uno por cada tipo de trabajo frecuente.
export const FEATURED_CARGOS = ["analista-de-datos", "administrativo", "vendedor", "enfermero", "conductor", "tecnico-en-enfermeria"]

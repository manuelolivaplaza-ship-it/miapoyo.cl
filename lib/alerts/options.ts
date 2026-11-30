import "server-only"
import type { CargoOption, RegionOption } from "@/components/alerts/types"
import { cargos, regions } from "@/lib/data/official"

// Opciones serializables para los componentes de cliente (taxonomía oficial).
export function cargoOptions(): CargoOption[] {
  return cargos.map((c) => ({ slug: c.slug, name: c.name, synonyms: c.synonyms }))
}

export function regionOptions(): RegionOption[] {
  return regions.map((r) => ({ slug: r.slug, name: r.name }))
}

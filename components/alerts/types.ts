// Props serializables que las páginas de servidor pasan a los componentes de cliente.
export interface CargoOption {
  slug: string
  name: string
  synonyms: string[]
}

export interface RegionOption {
  slug: string
  name: string
}

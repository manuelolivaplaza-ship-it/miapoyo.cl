"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { SearchCareer, SearchCargo, SearchRegion } from "@/lib/salary-search"

export interface SearchIndexValue {
  cargos: SearchCargo[]
  careers: SearchCareer[]
  regions: SearchRegion[]
}

const EMPTY_INDEX: SearchIndexValue = {
  cargos: [],
  careers: [],
  regions: [],
}

const SearchIndexContext = createContext<SearchIndexValue>(EMPTY_INDEX)

export interface SearchIndexProviderProps {
  cargos?: SearchCargo[]
  careers?: SearchCareer[]
  regions?: SearchRegion[]
  children: ReactNode
}

export function SearchIndexProvider({
  cargos = [],
  careers = [],
  regions = [],
  children,
}: SearchIndexProviderProps) {
  return (
    <SearchIndexContext.Provider value={{ cargos, careers, regions }}>
      {children}
    </SearchIndexContext.Provider>
  )
}

export function useSearchIndex(): SearchIndexValue {
  return useContext(SearchIndexContext)
}

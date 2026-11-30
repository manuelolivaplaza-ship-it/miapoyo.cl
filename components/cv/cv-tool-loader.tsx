"use client"

import dynamic from "next/dynamic"
import { Suspense } from "react"
import { LoadingRows } from "@/components/site/states"
import type { CargoOption, RegionOption } from "./cv-tool"

// La herramienta se carga después del contenido de la landing y no entra en el render inicial.
const CvTool = dynamic(() => import("./cv-tool").then((m) => m.CvTool), {
  ssr: false,
  loading: () => <LoadingRows rows={2} label="Cargando el analizador" />,
})

export function CvToolLoader(props: { cargos: CargoOption[]; regions: RegionOption[] }) {
  return (
    <Suspense fallback={<LoadingRows rows={2} label="Cargando el analizador" />}>
      <CvTool {...props} />
    </Suspense>
  )
}

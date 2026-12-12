import { SparklesIcon, type LucideIcon } from "lucide-react"
import type { ToolId } from "@/lib/assistant/cards"
import { TOOL_META } from "./chat-tool-panel"

/** Lo que se puede lanzar desde las tarjetas de inicio y el menú: las herramientas con formulario y «Mis mejores ofertas». */
export type StarterId = ToolId | "ofertas"

export interface StarterMeta {
  /** Nombre en tarjetas y menú. */
  title: string
  detail: string
  icon: LucideIcon
  /** Fondo suave y color del ícono. */
  tint: string
  ink: string
}

export const STARTER_META: Record<StarterId, StarterMeta> = {
  ofertas: {
    title: "Mis mejores ofertas",
    detail: "Busco en el radar las ofertas que mejor calzan contigo y te digo cómo postular",
    icon: SparklesIcon,
    tint: "#ffe9ec",
    ink: "#d12a43",
  },
  entrevista: { ...TOOL_META.entrevista, title: "Practicar una entrevista", tint: "#f2e9fc", ink: "#7a22d4" },
  aviso: { ...TOOL_META.aviso, title: "Analizar un aviso", tint: "#e6f4fe", ink: "#0b7fd1" },
  sueldo: { ...TOOL_META.sueldo, title: "¿Es buena mi oferta?", tint: "#e3f8f1", ink: "#0c8f68" },
  carta: { ...TOOL_META.carta, title: "Carta de presentación", tint: "#fef1e1", ink: "#c46a00" },
  empleos: { ...TOOL_META.empleos, title: "Buscar empleos", tint: "#e8edff", ink: "#3346d3" },
}

/** Tarjetas de inicio: con radar disponible, «Mis mejores ofertas» va primero. */
export function welcomeStarters(withOffers: boolean): StarterId[] {
  return withOffers ? ["ofertas", "empleos", "entrevista", "aviso"] : ["empleos", "entrevista", "aviso", "sueldo"]
}

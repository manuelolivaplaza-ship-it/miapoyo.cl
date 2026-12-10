"use client"

import { LazyMotion, MotionConfig } from "motion/react"
import type { ReactNode } from "react"

// Las funciones de animación se descargan después de la primera pintura: el HTML inicial ya trae los
// estilos de partida y las animaciones arrancan al llegar el módulo. Respeta prefers-reduced-motion.
const loadBasic = () => import("./motion-features-lite").then((module) => module.default)
const loadWithLayout = () => import("./motion-features").then((module) => module.default)

export function MotionRoot({ children, layout = false }: { children: ReactNode; layout?: boolean }) {
  return (
    <LazyMotion features={layout ? loadWithLayout : loadBasic}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}

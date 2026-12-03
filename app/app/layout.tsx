import type { Metadata } from "next"
import { Suspense } from "react"
import { AppShell } from "@/components/platform/app-shell"
import { getCargoRefOptions, getRegionRefOptions } from "@/lib/platform/salary-refs"
import { buildMetadata } from "@/lib/seo"

export const metadata: Metadata = {
  ...buildMetadata({
    title: "Mi plataforma",
    description: "Tu radar automático de empleos, seguimiento de postulaciones, currículum y simulador de entrevistas.",
    path: "/app",
    noindex: true,
  }),
  robots: { index: false, follow: false },
}

export default function PlatformLayout({ children }: LayoutProps<"/app">) {
  const cargos = getCargoRefOptions()
  const regions = getRegionRefOptions()
  return (
    <Suspense
      fallback={
        <div
          data-app-workspace
          className="flex min-h-dvh items-center justify-center bg-[#F6F6F5] px-4 text-xs font-medium text-muted-foreground"
          role="status"
        >
          Cargando espacio de trabajo…
        </div>
      }
    >
      <AppShell cargos={cargos} regions={regions}>
        {children}
      </AppShell>
    </Suspense>
  )
}

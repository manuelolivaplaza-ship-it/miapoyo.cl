"use client"

import Link from "next/link"
import { ErrorState } from "@/components/site/states"
import { Button } from "@/components/ui/button"

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page py-20">
      <ErrorState
        title="Algo falló al cargar esta página"
        description="Puede ser un problema momentáneo. Vuelve a intentarlo; si sigue fallando, prueba más tarde."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={reset}>Reintentar</Button>
            <Button asChild variant="outline">
              <Link href="/">Ir al inicio</Link>
            </Button>
          </div>
        }
      />
    </div>
  )
}

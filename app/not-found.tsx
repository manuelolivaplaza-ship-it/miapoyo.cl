import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="container-page flex flex-1 flex-col items-start justify-center py-24">
      <p className="text-sm text-muted-foreground">Error 404</p>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">No encontramos esta página</h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        Puede que la oferta ya no exista o que el enlace tenga un error.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/empleos">Buscar empleos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </div>
  )
}

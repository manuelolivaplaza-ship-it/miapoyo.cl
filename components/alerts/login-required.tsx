import Link from "next/link"
import { Button } from "@/components/ui/button"

export function LoginRequired({ what }: { what: string }) {
  return (
    <div className="rounded-xl border p-6 sm:p-8">
      <h2 className="text-lg font-semibold">Crea una cuenta gratis para {what}</h2>
      <p className="mt-2 max-w-prose text-sm text-muted-foreground">
        Accede a tu perfil y tus conversaciones guardadas desde cualquier dispositivo. Las preferencias de alertas quedan en este navegador.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/registro">Crear mi cuenta gratis</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/ingresar">Ya tengo cuenta</Link>
        </Button>
      </div>
    </div>
  )
}

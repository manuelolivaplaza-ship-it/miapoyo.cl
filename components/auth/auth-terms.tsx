import Link from "next/link"
import { cn } from "@/lib/utils"

export function AuthTerms({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      Al crear una cuenta, aceptas los{" "}
      <Link href="/terminos" className="underline underline-offset-4 hover:text-foreground">términos de uso</Link>{" "}
      y la{" "}
      <Link href="/privacidad" className="underline underline-offset-4 hover:text-foreground">política de privacidad</Link>.
    </p>
  )
}

import { redirect } from "next/navigation"

// Por ahora la única sección de datos es desempleo.
export default function DatosPage() {
  redirect("/datos/desempleo")
}

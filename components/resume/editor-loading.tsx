import { Loader2Icon } from "lucide-react"

// Única pantalla de carga del editor de CV. Se usa mientras se lee la sesión, se trae el CV guardado
// y se descarga el editor, para que esas esperas se vean como una sola y no como páginas distintas.
// `withBar` dibuja el alto de la barra superior de la plataforma para que no salte al aparecer.
export function EditorLoading({ withBar = false }: { withBar?: boolean }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {withBar && <div aria-hidden="true" className="h-14 shrink-0 border-b bg-background" />}
      <div role="status" className="grid min-h-[60dvh] flex-1 place-items-center">
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Abriendo tu currículum…
        </span>
      </div>
    </div>
  )
}

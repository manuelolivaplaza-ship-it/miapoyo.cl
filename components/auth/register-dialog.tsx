"use client"

import { LockKeyholeIcon, XIcon } from "lucide-react"
import { Dialog } from "radix-ui"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AuthForm } from "./auth-form"

interface RegisterDialogProps {
  context?: "assistant" | "cv" | "jobs"
  onClose: () => void
  onRestoreFocus?: () => void
}

export default function RegisterDialog({ context = "assistant", onClose, onRestoreFocus }: RegisterDialogProps) {
  const content = {
    cv: { source: "cv_creador", title: "Tu cuenta para guardar", detail: "Crea una cuenta gratis o ingresa. Tu borrador seguirá en el editor." },
    jobs: { source: "busqueda_empleo", title: "Guarda tu perfil de búsqueda", detail: "Crea una cuenta gratis o ingresa. Tendrás tus preferencias listas para guardar." },
    assistant: { source: "asistente", title: "Tu cuenta para conversar", detail: "Crea una cuenta gratis o ingresa. Tu borrador seguirá en el chat." },
  } as const
  const { source, title, detail } = content[context]
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[3px] motion-safe:animate-in motion-safe:fade-in-0" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            if (onRestoreFocus) {
              event.preventDefault()
              onRestoreFocus()
            }
          }}
          className="fixed inset-x-3 bottom-3 z-[61] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[1.75rem] border bg-background p-6 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] motion-safe:animate-in motion-safe:fade-in-0 sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-[27rem] sm:-translate-1/2 sm:p-8"
        >
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <LockKeyholeIcon className="size-4" aria-hidden="true" />
          </div>
          <Dialog.Title className="display mt-4 pr-8 text-[2.35rem]">
            {title}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {detail}
          </Dialog.Description>
          <Tabs defaultValue="register" className="mt-5 gap-4">
            <TabsList aria-label="Acceso a MiApoyo" className="grid h-12 w-full grid-cols-2 rounded-xl p-1 group-data-horizontal/tabs:h-12">
              <TabsTrigger value="register" className="h-full min-h-10 rounded-lg">Crear cuenta</TabsTrigger>
              <TabsTrigger value="login" className="h-full min-h-10 rounded-lg">Ingresar</TabsTrigger>
            </TabsList>
            <TabsContent value="register">
              <AuthForm mode="register" source={source} onSuccess={onClose} />
            </TabsContent>
            <TabsContent value="login">
              <AuthForm mode="login" source={source} onSuccess={onClose} />
            </TabsContent>
          </Tabs>
          <Dialog.Close className="absolute top-4 right-4 inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
            <XIcon className="size-4" aria-hidden="true" />
            <span className="sr-only">Cerrar</span>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

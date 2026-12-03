"use client"

import { DownloadIcon, LockKeyholeIcon, Trash2Icon } from "lucide-react"
import dynamic from "next/dynamic"
import { useEffect, useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useProfile } from "@/lib/alerts/use-local"
import { saveDownload } from "@/lib/resume/download"
import { fileBase, hasContent, type Resume } from "@/lib/resume/model"
import { deleteSavedCv, hasSavedCv, loadSavedCv, saveCv, type StoredCv } from "@/lib/resume/storage"

const RegisterDialog = dynamic(() => import("@/components/auth/register-dialog"), { ssr: false })

// `resume` es la vista simple del CV (contenido, nombre del archivo); `stored` es lo que se guarda y exporta
// (en el editor, los datos completos de Reactive Resume). `trigger` reemplaza el botón por defecto.
export function ResumePrivacy({ resume, stored, onLoad, onClear, trigger }: {
  resume: Resume; stored?: StoredCv; onLoad: (cv: StoredCv) => void; onClear: () => void; trigger?: React.ReactNode
}) {
  const { profile } = useProfile()
  const email = profile?.email ?? ""
  const id = useId()
  const [open, setOpen] = useState(false)
  const [auth, setAuth] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [password, setPassword] = useState("")
  const [saved, setSaved] = useState<boolean>()
  const [confirm, setConfirm] = useState<"draft" | "saved" | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const populated = Boolean(hasContent(resume))

  useEffect(() => {
    if (!open || !email) return
    let current = true
    hasSavedCv(email)
      .then((found) => { if (current) setSaved(found) })
      .catch(() => { if (current) setNotice("El guardado cifrado requiere un navegador con acceso a Web Crypto.") })
    return () => { current = false }
  }, [open, email])

  async function change(action: "save" | "load" | "delete") {
    if (!email || busy || password.length < 8) return
    setBusy(true)
    setNotice("")
    try {
      if (action === "save" && accepted && populated) {
        await saveCv(email, password, stored ?? resume)
        setSaved(true)
        setNotice("Guardamos una copia cifrada en este navegador.")
      } else if (action === "load") {
        const found = await loadSavedCv(email, password)
        if (!found) {
          setSaved(false)
          setNotice("La copia guardada ya no está disponible.")
          return
        }
        onLoad(found)
        setNotice("Recuperaste tu copia.")
      } else if (action === "delete") {
        await deleteSavedCv(email, password)
        setSaved(false)
        setConfirm(null)
        onClear()
        setNotice("Borramos la copia y el borrador abierto.")
      }
    } catch (error) {
      setNotice(error instanceof DOMException && error.name === "OperationError"
        ? "La clave del CV no coincide."
        : "No se pudo completar la operación. Revisa el almacenamiento del navegador.")
    } finally {
      setBusy(false)
    }
  }

  function setSheet(value: boolean) {
    setOpen(value)
    if (!value) {
      setPassword("")
      setAccepted(false)
      setConfirm(null)
      setSaved(undefined)
      setNotice("")
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={setSheet}>
        <SheetTrigger asChild>
          {trigger ?? <Button type="button" variant="outline" aria-label="Mis datos y guardado" className="h-10 rounded-full px-3 sm:px-4"><LockKeyholeIcon aria-hidden="true" /> <span className="hidden sm:inline">Mis datos</span></Button>}
        </SheetTrigger>
        <SheetContent side="right" className="w-full max-w-md gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b pr-12">
            <SheetTitle>Privacidad y guardado</SheetTitle>
            <SheetDescription>Tu borrador vive en esta pestaña. Puedes exportarlo, borrarlo o guardar una copia con una clave propia.</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 px-4 py-5">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={!populated} className="h-10" onClick={() => saveDownload(
                new Blob([JSON.stringify(stored && "format" in stored ? stored.data : resume, null, 2)], { type: "application/json" }), fileBase(resume.basics.name) + ".json",
              )}>
                <DownloadIcon aria-hidden="true" /> Exportar datos JSON
              </Button>
              <Button type="button" variant="ghost" disabled={!populated} className="h-10" onClick={() => setConfirm("draft")}>
                <Trash2Icon aria-hidden="true" /> Borrar borrador
              </Button>
            </div>
            {confirm === "draft" && (
              <div className="space-y-2 rounded-xl border p-3">
                <p className="text-xs">El borrador se borrará de la pestaña. Una copia guardada se borra por separado.</p>
                <div className="flex gap-2">
                  <Button type="button" className="h-10" onClick={() => { onClear(); setConfirm(null); setNotice("Borramos el borrador abierto.") }}>Borrar borrador</Button>
                  <Button type="button" variant="outline" className="h-10" onClick={() => setConfirm(null)}>Cancelar</Button>
                </div>
              </div>
            )}
            <section aria-label="Copia cifrada" className="space-y-3 border-t pt-4">
              <h3 className="font-semibold">Copia cifrada en este navegador</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">La copia vence después de 12 meses sin abrirla o guardarla. El navegador elimina las copias vencidas cuando MiApoyo está abierto.</p>
              {!email ? (
                <Button type="button" variant="outline" className="h-10" onClick={() => { setSheet(false); setAuth(true) }}>Ingresar para guardar</Button>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor={id + "-password"}>Clave de la copia cifrada</Label>
                    <Input id={id + "-password"} type="password" minLength={8} maxLength={256} autoComplete={saved ? "current-password" : "new-password"} className="h-11"
                      value={password} onChange={(event) => setPassword(event.target.value)} />
                    <p className="text-xs text-muted-foreground">Usa al menos 8 caracteres. Guarda esta clave para poder recuperar el CV.</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Checkbox id={id + "-save"} checked={accepted} onCheckedChange={(value) => setAccepted(value === true)} className="mt-0.5" />
                    <Label htmlFor={id + "-save"} className="block text-xs leading-relaxed">Acepto guardar una copia de mi CV en este navegador.</Label>
                  </div>
                  <Button type="button" className="h-10" disabled={!accepted || password.length < 8 || !populated || busy} onClick={() => void change("save")}>Guardar copia</Button>
                  {saved && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" className="h-10" disabled={password.length < 8 || busy} onClick={() => void change("load")}>
                        Recuperar y reemplazar borrador
                      </Button>
                      <Button type="button" variant="ghost" className="h-10" disabled={password.length < 8 || busy} onClick={() => setConfirm("saved")}>
                        Borrar copia guardada y borrador
                      </Button>
                    </div>
                  )}
                  {confirm === "saved" && (
                    <div className="space-y-2 rounded-xl border p-3">
                      <p className="text-xs">Se eliminarán la copia cifrada y el borrador de esta pestaña.</p>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" className="h-10" disabled={password.length < 8 || busy} onClick={() => void change("delete")}>Confirmar borrado</Button>
                        <Button type="button" variant="outline" className="h-10" onClick={() => setConfirm(null)}>Cancelar</Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
            {notice && <p role="status" className="rounded-xl border bg-muted px-3 py-2 text-sm">{notice}</p>}
          </div>
        </SheetContent>
      </Sheet>
      {auth && <RegisterDialog context="cv" onClose={() => { setAuth(false); setOpen(true) }} />}
    </>
  )
}

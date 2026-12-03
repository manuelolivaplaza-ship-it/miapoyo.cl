"use client"

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, FileUpIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import ia from "@/data/config/ia.json"
import { useProfile } from "@/lib/alerts/use-local"
import { blankGuide, guideQuestions, resumeSchema, sections, type Resume } from "@/lib/resume/model"
import { hasProfileCvContent, profileToGuide } from "@/lib/resume/profile-bridge"
import { resumeFromGuide } from "@/lib/resume/source"
import { BasicsFields } from "./resume-fields"

export function AiConsent({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-start gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} className="mt-0.5" />
      <Label htmlFor={id} className="block text-xs leading-relaxed text-muted-foreground">
        Autorizo procesar este texto con nuestro servicio externo de inteligencia artificial. Evita incluir RUT o datos de terceros.{" "}
        <Link href="/privacidad" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Privacidad</Link>
      </Label>
    </div>
  )
}

export function ResumeStart({ method, onReady, backHref }: { method: "ia" | "importar"; onReady: (resume: Resume, notice?: string) => void; backHref?: string }) {
  const id = useId()
  const { profile } = useProfile()
  const prefilled = useRef(false)
  const [guide, setGuide] = useState(blankGuide)

  useEffect(() => {
    if (prefilled.current || !profile || !hasProfileCvContent(profile)) return
    prefilled.current = true
    setGuide(profileToGuide(profile))
  }, [profile])
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const isImport = method === "importar"
  const section = sections[step - 1]
  const last = step === sections.length

  async function remote() {
    if (busy) return
    if (isImport && !file) {
      setError("Selecciona un PDF o Word para importar.")
      return
    }
    const form = new FormData()
    if (file) {
      if (!/\.(pdf|docx)$/i.test(file.name) || file.size > ia.limits.cvMaxMb * 1024 * 1024) {
        setError("Elige un PDF o Word de hasta " + ia.limits.cvMaxMb + " MB.")
        return
      }
      form.append("file", file)
      form.append("consent", String(consent))
    }
    setBusy(true)
    setError(undefined)
    try {
      const response = await fetch("/api/cv/crear", file ? { method: "POST", body: form } : {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "guide", guide, consent }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message || "No pudimos completar la solicitud.")
      onReady(resumeSchema.parse(result.resume), result.notice || (isImport ? "Revisa los campos importados antes de descargar." : undefined))
    } catch (error) {
      setError(error instanceof Error ? error.message : "No pudimos completar la solicitud.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="container-page my-8 sm:my-12">
      <div className="mx-auto max-w-2xl">
        <Link href={backHref ?? "/cv/crear"} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden="true" /> {backHref ? "Volver a la oferta" : "Formas de partir"}
        </Link>
        <h1 className="display mt-3 text-5xl sm:text-6xl">{isImport ? "Importa tu currículum" : "Cuéntanos sobre tu trayectoria"}</h1>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (isImport || last) { void remote(); return }
            if (!step && !guide.basics.name.trim()) { setError("Escribe tu nombre para seguir."); return }
            setError(undefined)
            setStep(step + 1)
          }}
          className="mt-6 space-y-5 rounded-3xl border bg-background p-5 shadow-[0_16px_50px_-34px_rgb(0_0_0/0.22)] sm:p-7"
        >
          {isImport ? (
            <div className="rounded-2xl border border-dashed bg-muted/40 p-4">
              <FileUpIcon className="mb-3 size-6" aria-hidden="true" />
              <Label htmlFor={id + "-file"}>Archivo PDF o Word</Label>
              <p className="mt-1 text-sm text-muted-foreground">Hasta {ia.limits.cvMaxMb} MB. El PDF debe tener texto seleccionable.</p>
              <Input id={id + "-file"} type="file" accept=".pdf,.docx" className="mt-3 h-10 bg-background text-sm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor={id + "-progress"}>Pregunta {step + 1} de {sections.length + 1}</Label>
                <Progress id={id + "-progress"} value={(step + 1) * 100 / (sections.length + 1)} aria-label="Progreso de preguntas" />
              </div>
              <div className="rounded-2xl border bg-muted/35 p-4">
                <h2 className="text-lg font-semibold">{section ? guideQuestions[section].question : "¿Cómo te llamas y a qué cargo apuntas?"}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{section ? guideQuestions[section].hint : "Tu nombre basta para seguir. Completa los otros datos ahora o más adelante."}</p>
              </div>
              {section ? (
                <div className="space-y-1.5">
                  <Label htmlFor={id + "-answer"}>Tu respuesta</Label>
                  <Textarea id={id + "-answer"} rows={4} value={guide.answers[section]} maxLength={1800} placeholder={guideQuestions[section].placeholder} className="field-sizing-fixed resize-y"
                    onChange={(event) => setGuide({ ...guide, answers: { ...guide.answers, [section]: event.target.value } })} />
                </div>
              ) : <BasicsFields basics={guide.basics} onChange={(basics) => setGuide({ ...guide, basics })} />}
            </>
          )}
          {(last || isImport) && <AiConsent checked={consent} onChange={setConsent} />}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!isImport && step > 0 ? (
              <Button type="button" variant="ghost" className="h-11" disabled={busy} onClick={() => { setError(undefined); setStep(step - 1) }}>
                <ArrowLeftIcon aria-hidden="true" /> Atrás
              </Button>
            ) : <span />}
            <div className="ml-auto flex flex-wrap gap-2">
              {!isImport && last && (
                <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => onReady(resumeFromGuide(guide), "Organizaste el CV sin IA. Puedes completar lo que falta en el editor.")}>
                  Organizar sin IA
                </Button>
              )}
              <Button type="submit" className="h-11 rounded-lg px-5" disabled={busy || (!isImport && last && !consent)}>
                {busy ? "Organizando…" : isImport ? "Importar CV" : last ? "Generar borrador" : "Siguiente"}
                {last ? <CheckIcon aria-hidden="true" /> : <ArrowRightIcon aria-hidden="true" />}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </section>
  )
}

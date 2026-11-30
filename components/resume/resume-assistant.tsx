"use client"

import { ArrowUpIcon, CheckIcon, SparklesIcon, XIcon } from "lucide-react"
import { useId } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import type { Proposal } from "@/lib/resume/suggestions"
import { AiConsent } from "./resume-start"

const commands = ["Hazlo más corto", "Mejora este logro", "Adáptalo a la oferta", "Tradúcelo al inglés"]

export type ChatLine = { role: "user" | "assistant"; text: string }

export function OfferField({ offer, onChange }: { offer: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">Oferta de trabajo</Label>
      <Textarea id={id} rows={4} maxLength={10_000} value={offer} onChange={(event) => onChange(event.target.value)}
        placeholder="Pega las funciones y los requisitos del aviso…" className="field-sizing-fixed resize-y text-base lg:text-sm" />
    </div>
  )
}

export function ResumeAssistant(props: {
  instruction: string
  onInstruction: (value: string) => void
  messages: ChatLine[]
  busy: boolean
  onSend: () => void
  consent: boolean
  onConsent: (value: boolean) => void
  offer: string
  onOffer: (value: string) => void
  focus: string
  onFocusField: (value: string) => void
  fields: { key: string; label: string }[]
  proposal: Proposal | null
  stale: boolean
  onAccept: () => void
  onDiscard: () => void
}) {
  const id = useId()
  const { proposal } = props
  return (
    <div className="space-y-4 p-4">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Pide un ajuste sobre lo que ya escribiste. La propuesta aparecerá aquí para que la revises.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {commands.map((command) => (
          <Button key={command} type="button" variant="outline" className="min-h-10 rounded-full px-2.5 text-xs" onClick={() => props.onInstruction(command)}>
            {command}
          </Button>
        ))}
      </div>
      <details className="rounded-xl border bg-muted/35 px-3">
        <summary className="min-h-11 py-3 text-sm font-medium">{props.offer ? "Ver oferta cargada" : "Oferta o campo a editar"}</summary>
        <div className="space-y-3 pb-3">
          <OfferField offer={props.offer} onChange={props.onOffer} />
          <div className="space-y-1.5">
            <Label htmlFor={id + "-focus"} className="text-xs">Aplicar a</Label>
            <NativeSelect id={id + "-focus"} value={props.focus} onChange={(event) => props.onFocusField(event.target.value)} className="w-full">
              <NativeSelectOption value="">Todo el CV</NativeSelectOption>
              {props.fields.map(({ key, label }) => <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>
      </details>
      {props.messages.length > 0 && (
        <div role="log" aria-label="Conversación sobre tu CV" className="max-h-40 space-y-2 overflow-y-auto text-xs">
          {props.messages.map(({ role, text }, index) => (
            <p key={index} className={role === "user" ? "ml-5 rounded-xl bg-muted px-3 py-2 wrap-anywhere" : "mr-3 px-1 py-1 leading-relaxed text-muted-foreground"}>
              <span className="sr-only">{role === "user" ? "Tú. " : "Asistente. "}</span>{text}
            </p>
          ))}
        </div>
      )}
      {proposal && (
        <section aria-label="Sugerencia pendiente" className="space-y-2.5 rounded-xl border border-foreground/20 bg-background p-3">
          <h3 className="text-sm font-semibold">Revisa la sugerencia</h3>
          {props.stale && <p role="status" className="text-xs text-muted-foreground">El CV cambió desde esta consulta. Descarta la sugerencia y vuelve a pedirla.</p>}
          {proposal.notice && <p className="text-xs leading-relaxed text-muted-foreground">{proposal.notice}</p>}
          <div className="max-h-52 overflow-y-auto divide-y">
            {proposal.changes.map(({ label, before, after }, index) => (
              <details key={index} open={index === 0} className="py-1.5">
                <summary className="cursor-pointer py-2 text-xs font-medium wrap-anywhere">{label}</summary>
                <dl className="space-y-1.5 text-xs">
                  <div className="rounded-lg border bg-muted/50 p-2"><dt className="font-semibold">Antes</dt><dd className="mt-0.5 whitespace-pre-wrap wrap-anywhere">{before}</dd></div>
                  <div className="rounded-lg border p-2"><dt className="font-semibold">Propuesta</dt><dd className="mt-0.5 whitespace-pre-wrap wrap-anywhere">{after}</dd></div>
                </dl>
              </details>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" className="h-10" disabled={props.stale} onClick={props.onAccept}><CheckIcon aria-hidden="true" /> Aceptar</Button>
            <Button type="button" variant="outline" className="h-10" onClick={props.onDiscard}><XIcon aria-hidden="true" /> Descartar</Button>
          </div>
        </section>
      )}
      <form onSubmit={(event) => { event.preventDefault(); props.onSend() }} className="space-y-2.5">
        <Label htmlFor={id + "-msg"} className="text-xs">Tu instrucción</Label>
        <Textarea
          id={id + "-msg"} value={props.instruction} maxLength={500} rows={2} placeholder="Por ejemplo, haz más breve el perfil"
          className="field-sizing-fixed resize-y text-base lg:text-sm" enterKeyHint="send" onChange={(event) => props.onInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              props.onSend()
            }
          }}
        />
        <AiConsent checked={props.consent} onChange={props.onConsent} />
        <Button type="submit" disabled={props.busy || Boolean(proposal) || !props.instruction.trim()} className="h-11 w-full rounded-xl">
          {props.consent ? <SparklesIcon aria-hidden="true" /> : <ArrowUpIcon aria-hidden="true" />}
          {props.busy ? "Preparando sugerencia…" : props.consent ? "Pedir sugerencia con IA" : "Pedir sugerencia"}
        </Button>
      </form>
    </div>
  )
}

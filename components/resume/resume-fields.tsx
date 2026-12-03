"use client"

import {
  AlignLeftIcon, ArrowDownIcon, ArrowUpIcon, AwardIcon, BriefcaseIcon, ChevronDownIcon, GraduationCapIcon, GripVerticalIcon,
  IdCardIcon, LanguagesIcon, PlusIcon, Trash2Icon, WrenchIcon, type LucideIcon,
} from "lucide-react"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { blankEntry, entryFields, moveSection, sectionLabels, sections, type Basics, type Entry, type EntrySection, type Resume, type Section } from "@/lib/resume/model"
import { cn } from "@/lib/utils"

const basicsLabels: Record<keyof Basics, string> = { name: "Nombre", role: "Cargo objetivo", email: "Correo", phone: "Teléfono", location: "Comuna o ciudad", url: "LinkedIn o portafolio" }

/** Bloques del panel izquierdo, en el orden del riel. `basics` va siempre primero. */
export type Block = "basics" | Section
export const blockIcons: Record<Block, LucideIcon> = {
  basics: IdCardIcon, profile: AlignLeftIcon, experience: BriefcaseIcon, education: GraduationCapIcon,
  skills: WrenchIcon, courses: AwardIcon, languages: LanguagesIcon,
}
export const blockLabel = (block: Block) => block === "basics" ? "Datos de contacto" : sectionLabels.es[block]
export const blockId = (block: Block) => "cv-bloque-" + block

function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      {multiline ? (
        <Textarea id={id} value={value} rows={4} maxLength={1800} onChange={(event) => onChange(event.target.value)} className="field-sizing-fixed resize-y text-base lg:text-sm" />
      ) : (
        <Input id={id} value={value} maxLength={180} onChange={(event) => onChange(event.target.value)} className="h-11 text-base lg:h-10 lg:text-sm" />
      )}
    </div>
  )
}

export function BasicsFields({ basics, onChange }: { basics: Basics; onChange: (basics: Basics) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(basicsLabels) as (keyof Basics)[]).map((field) => (
        <Field key={field} label={basicsLabels[field]} value={basics[field]} onChange={(value) => onChange({ ...basics, [field]: value })} />
      ))}
    </div>
  )
}

const listNames = { experience: "experiencia", education: "estudio", courses: "curso", languages: "idioma" }

// Una experiencia, estudio, curso o idioma: cerrada muestra el resumen; abierta, sus campos.
function EntryCard({ section, entry, index, onChange, onRemove }: {
  section: EntrySection; entry: Entry; index: number; onChange: (entry: Entry) => void; onRemove: () => void
}) {
  const [open, setOpen] = useState(() => !entry.title.trim() && !entry.organization.trim())
  const bodyId = useId()
  const period = [entry.from, entry.to].filter((value) => value.trim()).join(" – ")
  const subtitle = [entry.organization, period].filter((value) => value.trim()).join(" · ")
  return (
    <li className={cn("rounded-xl border bg-background transition-colors", open && "border-foreground/25")}>
      <div className="flex items-center gap-1 pr-1.5">
        <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{entry.title.trim() || "Sin título · " + listNames[section] + " " + (index + 1)}</span>
            {subtitle && <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>}
          </span>
          <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
        <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-lg text-muted-foreground" onClick={onRemove}
          aria-label={"Quitar " + (entry.title.trim() || listNames[section] + " " + (index + 1))}>
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
      {open && (
        <div id={bodyId} className="grid gap-3 border-t px-3.5 pt-3 pb-4 sm:grid-cols-2">
          {(Object.keys(entryFields[section]) as (keyof Entry)[]).map((field) => (
            <div key={field} className={cn((field === "description" || field === "title" || field === "organization") && "sm:col-span-2")}>
              <Field label={entryFields[section][field]} multiline={field === "description"} value={entry[field]}
                onChange={(value) => onChange({ ...entry, [field]: value })} />
            </div>
          ))}
        </div>
      )}
    </li>
  )
}

function BlockHeading({ block, children }: { block: Block; children?: React.ReactNode }) {
  const Icon = blockIcons[block]
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <h2 className="min-w-0 flex-1 text-base font-semibold tracking-tight">{blockLabel(block)}</h2>
      {children}
    </div>
  )
}

export function ResumeFields({ resume, onChange }: { resume: Resume; onChange: (resume: Resume) => void }) {
  const reorder = (source: Section, target: Section) => {
    const order = moveSection(resume.order, source, target)
    if (order !== resume.order) onChange({ ...resume, order })
  }
  const updateEntries = (section: EntrySection, entries: Entry[]) => onChange({ ...resume, [section]: entries })

  return (
    <div className="divide-y">
      <section id={blockId("basics")} aria-label={blockLabel("basics")} className="scroll-mt-4 px-5 pt-5 pb-7">
        <BlockHeading block="basics" />
        <div className="mt-4">
          <BasicsFields basics={resume.basics} onChange={(basics) => onChange({ ...resume, basics })} />
        </div>
      </section>

      {resume.order.map((section, index) => {
        const label = sectionLabels.es[section]
        return (
          <section
            key={section}
            id={blockId(section)}
            aria-label={label}
            className="scroll-mt-4 px-5 pt-5 pb-7"
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("application/x-miapoyo-cv-section")) return
              event.preventDefault()
              event.dataTransfer.dropEffect = "move"
            }}
            onDrop={(event) => {
              const source = event.dataTransfer.getData("application/x-miapoyo-cv-section")
              if (!(sections as readonly string[]).includes(source)) return
              event.preventDefault()
              reorder(source as Section, section)
            }}
          >
            <BlockHeading block={section}>
              <span
                draggable
                title={"Arrastrar " + label.toLowerCase() + " para cambiar su orden"}
                aria-hidden="true"
                onDragStart={(event) => {
                  event.dataTransfer.setData("application/x-miapoyo-cv-section", section)
                  event.dataTransfer.effectAllowed = "move"
                }}
                className="hidden size-8 shrink-0 cursor-grab place-items-center rounded-lg text-muted-foreground hover:bg-muted lg:grid"
              >
                <GripVerticalIcon className="size-4" />
              </span>
              <Button type="button" variant="ghost" size="icon-sm" className="size-10 rounded-lg text-muted-foreground lg:size-8" aria-label={"Subir " + label.toLowerCase()} disabled={!index} onClick={() => reorder(section, resume.order[index - 1])}>
                <ArrowUpIcon aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" className="size-10 rounded-lg text-muted-foreground lg:size-8" aria-label={"Bajar " + label.toLowerCase()} disabled={index === resume.order.length - 1} onClick={() => reorder(section, resume.order[index + 1])}>
                <ArrowDownIcon aria-hidden="true" />
              </Button>
            </BlockHeading>

            <div className="mt-4">
              {section === "profile" ? (
                <Field label="Dos o tres líneas sobre qué haces y qué aportas" multiline value={resume.profile} onChange={(profile) => onChange({ ...resume, profile })} />
              ) : section === "skills" ? (
                <Field
                  label="Una habilidad por línea"
                  multiline
                  value={resume.skills.join("\n")}
                  onChange={(value) => onChange({ ...resume, skills: value.split("\n").slice(0, 36).map((skill) => skill.slice(0, 180)) })}
                />
              ) : (
                <>
                  {resume[section].length > 0 && (
                    <ul className="space-y-2">
                      {resume[section].map((entry, itemIndex) => (
                        <EntryCard
                          key={itemIndex}
                          section={section}
                          entry={entry}
                          index={itemIndex}
                          onChange={(next) => updateEntries(section, resume[section].map((item, current) => current === itemIndex ? next : item))}
                          onRemove={() => updateEntries(section, resume[section].filter((_, current) => current !== itemIndex))}
                        />
                      ))}
                    </ul>
                  )}
                  <Button
                    type="button" variant="outline" className={cn("h-11 w-full rounded-xl border-dashed", resume[section].length > 0 && "mt-2")}
                    disabled={resume[section].length >= 16}
                    onClick={() => updateEntries(section, [...resume[section], { ...blankEntry }])}
                  >
                    <PlusIcon aria-hidden="true" /> Agregar {listNames[section]}
                  </Button>
                </>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}

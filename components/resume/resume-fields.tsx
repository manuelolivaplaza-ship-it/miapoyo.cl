"use client"

import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useId } from "react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { blankEntry, entryFields, moveSection, sectionLabels, sections, type Basics, type Entry, type Resume, type Section } from "@/lib/resume/model"

const basicsLabels: Record<keyof Basics, string> = { name: "Nombre", role: "Cargo objetivo", email: "Correo", phone: "Teléfono", location: "Comuna o ciudad", url: "LinkedIn o portafolio" }

function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      {multiline ? (
        <Textarea id={id} value={value} rows={3} maxLength={1800} onChange={(event) => onChange(event.target.value)} className="field-sizing-fixed resize-y text-base lg:text-sm" />
      ) : (
        <Input id={id} value={value} maxLength={180} onChange={(event) => onChange(event.target.value)} className="h-11 text-base lg:h-10 lg:text-sm" />
      )}
    </div>
  )
}

export function BasicsFields({ basics, onChange }: { basics: Basics; onChange: (basics: Basics) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      {(Object.keys(basicsLabels) as (keyof Basics)[]).map((field) => (
        <Field key={field} label={basicsLabels[field]} value={basics[field]} onChange={(value) => onChange({ ...basics, [field]: value })} />
      ))}
    </div>
  )
}

const listNames = { experience: "experiencia", education: "estudio", courses: "curso", languages: "idioma" }

export function ResumeFields({ resume, onChange }: { resume: Resume; onChange: (resume: Resume) => void }) {
  const reorder = (source: Section, target: Section) => {
    const order = moveSection(resume.order, source, target)
    if (order !== resume.order) onChange({ ...resume, order })
  }
  return (
    <div className="space-y-4">
      <section aria-labelledby="cv-datos" className="rounded-2xl border bg-background p-4">
        <h2 id="cv-datos" className="mb-3 text-sm font-semibold">Datos de contacto</h2>
        <BasicsFields basics={resume.basics} onChange={(basics) => onChange({ ...resume, basics })} />
      </section>
      <section aria-labelledby="cv-secciones" className="rounded-2xl border bg-background px-3.5 pb-1">
        <h2 id="cv-secciones" className="px-0.5 pt-4 text-sm font-semibold">Secciones</h2>
        <p className="mt-1 px-0.5 text-xs text-muted-foreground"><span className="sm:hidden">Usa las flechas para reordenar las secciones.</span><span className="hidden sm:inline">Arrástralas o usa las flechas para ordenarlas.</span></p>
        <Accordion type="multiple" defaultValue={["profile"]} className="mt-2">
          {resume.order.map((section, index) => {
            const label = sectionLabels.es[section]
            return (
              <AccordionItem
                key={section}
                value={section}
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
                <div className="flex items-center gap-0.5">
                  <span
                    draggable
                    title={"Arrastrar " + label.toLowerCase()}
                    aria-hidden="true"
                    onDragStart={(event) => {
                      event.dataTransfer.setData("application/x-miapoyo-cv-section", section)
                      event.dataTransfer.effectAllowed = "move"
                    }}
                    className="hidden size-8 shrink-0 cursor-grab place-items-center rounded-lg text-muted-foreground hover:bg-muted sm:grid"
                  >
                    <GripVerticalIcon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <AccordionTrigger className="min-h-12 px-1 text-left text-sm">{label}</AccordionTrigger>
                  </div>
                  <Button type="button" variant="ghost" size="icon-sm" className="size-11 rounded-lg lg:size-10" aria-label={"Subir " + label.toLowerCase()} disabled={!index} onClick={() => reorder(section, resume.order[index - 1])}>
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon-sm" className="size-11 rounded-lg lg:size-10" aria-label={"Bajar " + label.toLowerCase()} disabled={index === resume.order.length - 1} onClick={() => reorder(section, resume.order[index + 1])}>
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                </div>
                <AccordionContent className="space-y-3 px-0.5">
                  {section === "profile" ? (
                    <Field label="Perfil profesional" multiline value={resume.profile} onChange={(profile) => onChange({ ...resume, profile })} />
                  ) : section === "skills" ? (
                    <Field
                      label="Una habilidad por línea"
                      multiline
                      value={resume.skills.join("\n")}
                      onChange={(value) => onChange({ ...resume, skills: value.split("\n").slice(0, 36).map((skill) => skill.slice(0, 180)) })}
                    />
                  ) : (
                    <>
                      {resume[section].map((entry, itemIndex) => (
                        <fieldset key={itemIndex} className="grid gap-3 rounded-xl border p-3">
                          <legend className="px-1 text-xs font-medium">{entry.title || label + " " + (itemIndex + 1)}</legend>
                          {(Object.keys(entryFields[section]) as (keyof Entry)[]).map((field) => (
                            <Field
                              key={field}
                              label={entryFields[section][field]}
                              multiline={field === "description"}
                              value={entry[field]}
                              onChange={(value) => onChange({
                                ...resume,
                                [section]: resume[section].map((item, current) => current === itemIndex ? { ...item, [field]: value } : item),
                              })}
                            />
                          ))}
                          <Button
                            type="button" variant="ghost" className="h-10 justify-self-start text-muted-foreground"
                            onClick={() => onChange({ ...resume, [section]: resume[section].filter((_, current) => current !== itemIndex) })}
                          >
                            <Trash2Icon aria-hidden="true" /> Quitar {listNames[section]}
                          </Button>
                        </fieldset>
                      ))}
                      <Button
                        type="button" variant="outline" className="h-10" disabled={resume[section].length >= 16}
                        onClick={() => onChange({ ...resume, [section]: [...resume[section], { ...blankEntry }] })}
                      >
                        <PlusIcon aria-hidden="true" /> Agregar {listNames[section]}
                      </Button>
                    </>
                  )}
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      </section>
    </div>
  )
}

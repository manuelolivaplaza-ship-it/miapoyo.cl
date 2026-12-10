"use client"

import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  KeyRoundIcon,
  Link2Icon,
  LogOutIcon,
  MailIcon,
  MessagesSquareIcon,
  PhoneIcon,
  PlusIcon,
  Trash2Icon,
  UserRoundIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useState } from "react"
import { ConfirmDialog } from "@/components/alerts/confirm-dialog"
import { LoginRequired } from "@/components/alerts/login-required"
import type { RegionOption } from "@/components/alerts/types"
import { SourceLine } from "@/components/cv/source-line"
import { LoadingRows } from "@/components/site/states"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  ACCOUNT_LEVELS,
  completedLevelsCount,
  currentLevel,
  EDUCATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  isLevelComplete,
  MODALITY_OPTIONS,
  normalizeChileanPhone,
} from "@/lib/account/levels"
import { accountRequest, getAccount, setAccount, updateAccountProfile } from "@/lib/account/session"
import type { SourceLine as SourceLineData } from "@/lib/ai/cv-types"
import { clearLocalData, clearOpenWorkspace, exportLocalData } from "@/lib/alerts/store"
import type { LocalProfile } from "@/lib/alerts/types"
import { useProfile } from "@/lib/alerts/use-local"
import { track } from "@/lib/analytics"
import { formatCLP } from "@/lib/format"
import { normalizeText } from "@/lib/jobs/match"
import { accountKey, readStoredJobsFor, updateStoredJobs } from "@/lib/jobs/personal-store"
import { hydratePlatformForUser, updateResumeSummaryInStore } from "@/lib/platform/client-store"
import {
  defaultRadarPreferences,
  educationStatuses,
  type EducationStatus,
  type ProfileEducationEntry,
  type ProfileWorkEntry,
  type RadarPreferences,
} from "@/lib/platform/types"
import { profileToResume } from "@/lib/resume/profile-bridge"
import { toReactiveResume } from "@/lib/resume/rr-bridge"
import { exportEncryptedCv, removeAccountCv } from "@/lib/resume/storage"
import { cn } from "@/lib/utils"
import { CargoSearchSelect } from "./rich-pickers"
import { TalentConsentCard } from "./talent-consent-card"
import { WorkspaceHeader } from "./workspace-header"

export interface ProfileCargoOption {
  slug: string
  name: string
  groupCode: string
  groupName: string
}

export interface SalaryBenchmark {
  scopeLabel: string
  groupCode: string
  groupName: string
  pricesMonthLabel: string
  p25: number | null
  p50: number | null
  p75: number | null
  hasRange: boolean
  source: SourceLineData
}

interface ProfileWorkspaceProps {
  cargos: ProfileCargoOption[]
  regions: RegionOption[]
  salaryBenchmarks: Record<string, SalaryBenchmark>
}

const EXPERIENCE_YEARS: Record<string, number> = {
  "Sin experiencia": 0,
  "Menos de 1 año": 0.5,
  "1 a 2 años": 1.5,
  "1 a 3 años": 2,
  "3 a 5 años": 4,
  "Más de 5 años": 6,
}

function modalityToLocationMode(modality: string): RadarPreferences["locationMode"] {
  const norm = normalizeText(modality)
  if (norm.includes("presencial")) return "local"
  if (norm.includes("remoto") || norm.includes("remota")) return "remoto"
  return "ambas"
}

function newEntryId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function ProfileWorkspace(props: ProfileWorkspaceProps) {
  const { ready, profile } = useProfile()

  useEffect(() => {
    hydratePlatformForUser(profile?.id, profile?.email)
  }, [profile?.id, profile?.email])

  if (!ready) {
    return (
      <div className="flex flex-1 flex-col">
        <WorkspaceHeader
          section="Configuración"
          title="Perfil progresivo"
          subtitle="Completa tus niveles a tu ritmo para alimentar tu CV, tu Radar y tu Asistente IA"
        />
        <div className="p-4 sm:p-6 lg:p-7">
          <LoadingRows rows={3} label="Cargando tu perfil" />
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="flex flex-1 flex-col">
        <WorkspaceHeader section="Configuración" title="Perfil progresivo" />
        <div className="max-w-xl p-4 sm:p-6 lg:p-7">
          <LoginRequired what="editar tu perfil y administrar tu cuenta" />
        </div>
      </div>
    )
  }

  return <ProfileEditor key={profile.id} {...props} profile={profile} />
}

function ProfileEditor({
  cargos,
  regions,
  salaryBenchmarks,
  profile,
}: ProfileWorkspaceProps & { profile: LocalProfile }) {
  const router = useRouter()
  const baseId = useId()

  // ?seccion=cuenta (menú «+» de la barra móvil) abre directo esa pestaña. El editor solo se dibuja
  // en el navegador (necesita el perfil cargado), así que leer la URL aquí no descuadra la hidratación.
  const [tab, setTab] = useState<string>(() => {
    const section = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("seccion")
    if (section === "cuenta" || section === "trayectoria" || section === "identidad") return section
    return !profile.name || !profile.cargo ? "identidad" : "trayectoria"
  })

  // Nivel 2 & 3
  const [name, setName] = useState(profile.name ?? "")
  const [phone, setPhone] = useState(profile.phone ?? "")
  const [region, setRegion] = useState(profile.region ?? "")
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl ?? "")
  const [cargo, setCargo] = useState(profile.cargo ?? "")
  const [headline, setHeadline] = useState(profile.headline ?? "")
  const [experience, setExperience] = useState(profile.experience ?? "")
  const [education, setEducation] = useState(profile.education ?? "")
  const [modality, setModality] = useState(profile.modality ?? "")
  const [skills, setSkills] = useState<string[]>(profile.radar?.skills ?? [])
  const [skillDraft, setSkillDraft] = useState("")

  // Nivel 4: Resumen, historial laboral y estudios
  const [summary, setSummary] = useState(profile.summary ?? "")
  const [workHistory, setWorkHistory] = useState<ProfileWorkEntry[]>(profile.workHistory ?? [])
  const [educationHistory, setEducationHistory] = useState<ProfileEducationEntry[]>(
    profile.educationHistory ?? [],
  )

  // Formularios rápidos para sumar un ítem de trayectoria
  const [addingWork, setAddingWork] = useState((profile.workHistory?.length ?? 0) === 0)
  const [workDraft, setWorkDraft] = useState<Omit<ProfileWorkEntry, "id">>({
    role: "",
    company: "",
    from: "",
    to: "",
    current: false,
    achievements: "",
  })

  const [addingEdu, setAddingEdu] = useState(false)
  const [eduDraft, setEduDraft] = useState<Omit<ProfileEducationEntry, "id">>({
    degree: "",
    institution: "",
    year: "",
    status: "Titulado",
  })

  const [saving, setSaving] = useState(false)
  const [syncingCv, setSyncingCv] = useState(false)
  const [formStatus, setFormStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const [accountAction, setAccountAction] = useState(false)
  const [accountMessage, setAccountMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)
  const [askDelete, setAskDelete] = useState(false)

  const selectedCargo = useMemo(() => cargos.find((c) => c.slug === cargo) ?? null, [cargos, cargo])
  const selectedRegionName = useMemo(
    () => regions.find((r) => r.slug === region)?.name ?? null,
    [regions, region],
  )

  const salaryView = useMemo(() => {
    if (!selectedCargo) return null
    const national = salaryBenchmarks[`${selectedCargo.groupCode}:nacional`] ?? null
    const regional = region ? (salaryBenchmarks[`${selectedCargo.groupCode}:${region}`] ?? null) : null
    return { cargo: selectedCargo, national, regional }
  }, [region, salaryBenchmarks, selectedCargo])

  const doneCount = completedLevelsCount(profile)

  function addSkillChip() {
    const clean = skillDraft.trim()
    if (!clean || skills.length >= 30) return
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills([...skills, clean])
    }
    setSkillDraft("")
  }

  function buildUpdatedPayload(
    nextWork = workHistory,
    nextEdu = educationHistory,
    nextSummary = summary,
  ):
    | { ok: true; changes: Partial<Omit<LocalProfile, "id" | "createdAt" | "updatedAt" | "email">> }
    | { ok: false; error: string } {
    const cleanName = name.trim()
    const rawPhone = phone.trim()
    let cleanPhone = ""
    if (cleanName && cleanName.length < 2) {
      return { ok: false, error: "Escribe al menos 2 caracteres para tu nombre." }
    }
    if (rawPhone) {
      const normalized = normalizeChileanPhone(rawPhone)
      if (!normalized) {
        return { ok: false, error: "Revisa el celular: en Chile tiene 9 dígitos y parte con 9." }
      }
      cleanPhone = normalized
      setPhone(normalized)
    }

    const baseRadar = { ...defaultRadarPreferences(), ...(profile.radar ?? {}) }
    const prevCargoName = cargos.find((c) => c.slug === profile.cargo)?.name
    let nextRoles = [...baseRadar.roles]
    if (selectedCargo) {
      const filtered = prevCargoName
        ? nextRoles.filter((r) => normalizeText(r) !== normalizeText(prevCargoName))
        : nextRoles
      const deduped = filtered.filter((r) => normalizeText(r) !== normalizeText(selectedCargo.name))
      nextRoles = [selectedCargo.name, ...deduped].slice(0, 6)
    }

    const nextRadar: RadarPreferences = {
      ...baseRadar,
      roles: nextRoles,
      region: region || "",
      locationMode: modality ? modalityToLocationMode(modality) : baseRadar.locationMode,
      years: experience && experience in EXPERIENCE_YEARS ? EXPERIENCE_YEARS[experience] : baseRadar.years,
      skills,
    }

    return {
      ok: true,
      changes: {
        name: cleanName,
        phone: cleanPhone,
        region,
        linkedinUrl: linkedinUrl.trim(),
        cargo,
        headline: headline.trim(),
        experience,
        education,
        modality,
        summary: nextSummary.trim(),
        workHistory: nextWork,
        educationHistory: nextEdu,
        radar: nextRadar,
        onboardingCompleted: Boolean(selectedCargo || nextRoles.length > 0 || profile.onboardingCompleted),
      },
    }
  }

  async function saveAllChanges(
    nextWork = workHistory,
    nextEdu = educationHistory,
    nextSummary = summary,
    customMessage?: string,
  ) {
    if (saving) return null
    const built = buildUpdatedPayload(nextWork, nextEdu, nextSummary)
    if (!built.ok) {
      setFormStatus({ kind: "error", text: built.error })
      return null
    }

    setSaving(true)
    setFormStatus(null)
    try {
      await updateAccountProfile(built.changes)
      const savedProfile: LocalProfile = getAccount() ?? { ...profile, ...built.changes }
      track("profile_level", { level: currentLevel(savedProfile) })
      setFormStatus({
        kind: "ok",
        text: customMessage ?? "Guardamos tus datos. Tu Radar y tu Asistente IA ya usan esta información.",
      })
      return savedProfile
    } catch (error) {
      setFormStatus({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos guardar tu perfil.",
      })
      return null
    } finally {
      setSaving(false)
    }
  }

  function handleAddWorkEntry() {
    if (!workDraft.role.trim() || !workDraft.company.trim()) {
      setFormStatus({ kind: "error", text: "Indica el cargo y la empresa para agregar la experiencia." })
      return
    }
    const nextEntry: ProfileWorkEntry = {
      id: newEntryId("exp"),
      role: workDraft.role.trim(),
      company: workDraft.company.trim(),
      from: workDraft.from.trim(),
      to: workDraft.current ? "" : workDraft.to.trim(),
      current: workDraft.current,
      achievements: workDraft.achievements.trim(),
    }
    const nextList = [nextEntry, ...workHistory].slice(0, 12)
    setWorkHistory(nextList)
    setWorkDraft({ role: "", company: "", from: "", to: "", current: false, achievements: "" })
    setAddingWork(false)
    void saveAllChanges(nextList, educationHistory, summary, "Experiencia agregada y guardada en tu perfil.")
  }

  function handleRemoveWorkEntry(id: string) {
    const nextList = workHistory.filter((w) => w.id !== id)
    setWorkHistory(nextList)
    void saveAllChanges(nextList, educationHistory, summary, "Actualizamos tu historial laboral.")
  }

  function handleAddEduEntry() {
    if (!eduDraft.degree.trim() || !eduDraft.institution.trim()) {
      setFormStatus({ kind: "error", text: "Indica la carrera o curso y la institución." })
      return
    }
    const nextEntry: ProfileEducationEntry = {
      id: newEntryId("edu"),
      degree: eduDraft.degree.trim(),
      institution: eduDraft.institution.trim(),
      year: eduDraft.year.trim(),
      status: eduDraft.status,
    }
    const nextList = [nextEntry, ...educationHistory].slice(0, 10)
    setEducationHistory(nextList)
    setEduDraft({ degree: "", institution: "", year: "", status: "Titulado" })
    setAddingEdu(false)
    void saveAllChanges(workHistory, nextList, summary, "Formación agregada y guardada en tu perfil.")
  }

  function handleRemoveEduEntry(id: string) {
    const nextList = educationHistory.filter((e) => e.id !== id)
    setEducationHistory(nextList)
    void saveAllChanges(workHistory, nextList, summary, "Actualizamos tu formación académica.")
  }

  async function handlePushProfileToCv(openEditorAfter = false) {
    if (syncingCv || saving) return
    setSyncingCv(true)
    setFormStatus(null)
    try {
      const savedProfile = await saveAllChanges(workHistory, educationHistory, summary)
      if (!savedProfile) return

      const resume = profileToResume(savedProfile, {
        cargoName: selectedCargo?.name,
        regionName: selectedRegionName ?? undefined,
      })
      const rrData = toReactiveResume(resume)
      const cvTitle = (savedProfile.name?.trim() || "Mi currículum").slice(0, 64)

      try {
        window.sessionStorage.setItem(
          "miapoyo:cv-borrador",
          JSON.stringify({ name: cvTitle, data: rrData }),
        )
      } catch {
        // Almacenamiento de sesión opcional.
      }

      const res = await accountRequest<{
        savedInCloud: boolean
        updatedAt?: string
        extractedSkills: string[]
        extractedYears: number | null
      }>("/api/app/cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: {
            format: "reactive-resume" as const,
            name: cvTitle,
            data: rrData,
          },
        }),
      })

      updateResumeSummaryInStore({
        hasResume: true,
        updatedAt: res.updatedAt ?? new Date().toISOString(),
        extractedSkills: res.extractedSkills,
        extractedYears: res.extractedYears,
      })

      if (openEditorAfter) {
        router.push("/app/cv/editor")
      } else {
        setFormStatus({
          kind: "ok",
          text: "Volcamos tus datos de contacto, especialidad e historial directo en tu Currículum.",
        })
      }
    } catch (error) {
      setFormStatus({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos sincronizar tu perfil con el currículum.",
      })
    } finally {
      setSyncingCv(false)
    }
  }

  async function handleExport() {
    if (accountAction) return
    setAccountAction(true)
    setAccountMessage(null)
    try {
      const cloud = await accountRequest<object>("/api/cuenta/datos")
      if (getAccount()?.id !== profile.id) return
      const owner = accountKey(profile.email)
      const cvCifrado = owner ? await exportEncryptedCv(owner) : null
      if (getAccount()?.id !== profile.id) return
      const records = {
        exportadoEl: new Date().toISOString(),
        ...cloud,
        navegador: {
          ...exportLocalData(),
          empleo: readStoredJobsFor(owner),
          cvCifrado,
        },
      }
      const blob = new Blob([JSON.stringify(records, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "miapoyo-mis-datos.json"
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setAccountMessage({ kind: "ok", text: "Descargamos tus datos en miapoyo-mis-datos.json." })
    } catch (error) {
      setAccountMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos exportar tus datos.",
      })
    } finally {
      setAccountAction(false)
    }
  }

  async function handleSignOut() {
    if (accountAction) return
    setAccountAction(true)
    setAccountMessage(null)
    try {
      await accountRequest("/api/cuenta", { method: "DELETE" })
      clearOpenWorkspace()
      hydratePlatformForUser(null)
      if (getAccount()?.id === profile.id) setAccount(null, true)
      router.push("/ingresar")
    } catch (error) {
      setAccountMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos cerrar tu sesión.",
      })
    } finally {
      setAccountAction(false)
    }
  }

  async function handleDeleteAccount() {
    if (accountAction) return
    setAskDelete(false)
    setAccountAction(true)
    setAccountMessage(null)
    try {
      await accountRequest("/api/cuenta/datos", { method: "DELETE" })
      if (getAccount()?.id === profile.id) {
        clearLocalData()
        const owner = accountKey(profile.email)
        if (owner) {
          updateStoredJobs(owner, () => null)
          await removeAccountCv(owner).catch(() => undefined)
        }
        hydratePlatformForUser(null)
        try {
          window.localStorage.removeItem(`miapoyo:app-workspace:v1:${profile.id}`)
          window.sessionStorage.removeItem("miapoyo:cv-borrador")
        } catch {
          // Almacenamiento opcional.
        }
        if (getAccount()?.id === profile.id) setAccount(null, true)
      }
      router.push("/")
    } catch (error) {
      setAccountMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos eliminar tu cuenta.",
      })
    } finally {
      setAccountAction(false)
    }
  }

  const primaryBenchmark =
    salaryView?.regional && salaryView.regional.p50 !== null ? salaryView.regional : salaryView?.national ?? null

  // Hay cambios sin guardar en «Datos»: se compara lo escrito con el perfil guardado.
  const savedSkills = profile.radar?.skills ?? []
  const identityDirty =
    name.trim() !== (profile.name ?? "").trim() ||
    phone.trim() !== (profile.phone ?? "").trim() ||
    region !== (profile.region ?? "") ||
    linkedinUrl.trim() !== (profile.linkedinUrl ?? "").trim() ||
    cargo !== (profile.cargo ?? "") ||
    headline.trim() !== (profile.headline ?? "").trim() ||
    experience !== (profile.experience ?? "") ||
    education !== (profile.education ?? "") ||
    modality !== (profile.modality ?? "") ||
    skills.join("\u0000") !== savedSkills.join("\u0000")
  const summaryDirty = summary.trim() !== (profile.summary ?? "").trim()

  /** Cambia de pestaña y lleva el foco al campo que falta. */
  function goTo(target: string, field?: string) {
    setTab(target)
    if (field === "w-role") setAddingWork(true)
    if (!field) return
    window.setTimeout(() => {
      const el = document.getElementById(`${baseId}-${field}`)
      if (!el) return
      el.scrollIntoView({ behavior: "smooth", block: "center" })
      el.focus({ preventScroll: true })
    }, 80)
  }

  const nextLevel = ACCOUNT_LEVELS.find((l) => !isLevelComplete(profile, l)) ?? null
  const nextStep = (() => {
    if (!nextLevel) return null
    if (nextLevel.level === 4) {
      return {
        title: "Suma tu primera experiencia laboral",
        tab: "trayectoria",
        field: workHistory.length === 0 ? "w-role" : "summary",
      }
    }
    const missing = nextLevel.fields.filter((f) => !String(profile[f] ?? "").trim())
    const labels = missing.map((f) => FIELD_LABELS[f] ?? f)
    return {
      title: `Agrega ${joinList(labels)}`,
      tab: "identidad",
      field: missing[0],
    }
  })()

  const roleLine = selectedCargo?.name ?? (headline.trim() || null)
  const workCountLabel = workHistory.length + educationHistory.length

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex flex-1 flex-col gap-0 bg-[var(--app-frame)]">
      <div className="mx-auto w-full max-w-[76rem] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-12 sm:px-6 lg:px-10 lg:pt-20">
        {/* Cabecera: quién eres, qué te falta y el siguiente paso */}
        <header className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-end lg:gap-10">
          <div className="min-w-0 pr-12 lg:pr-0">
            <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
              <span className="font-medium text-foreground">Mi perfil</span>
              <span aria-hidden="true" className="h-3.5 w-px bg-black/15" />
              <span className="truncate">Lo usan tu CV, tu Radar y el Asistente</span>
            </p>
            <div className="mt-5 flex items-center gap-4">
              <Avatar name={name} />
              <div className="min-w-0">
                <h1
                  id="perfil-titulo"
                  className="text-[1.875rem] leading-[1.04] font-medium tracking-[-0.03em] text-foreground sm:text-[2.5rem] lg:text-[2.75rem]"
                >
                  {name.trim() || "Tu perfil"}
                </h1>
                <p className="mt-1.5 text-[15px] leading-snug">
                  {roleLine ? (
                    <>
                      <span className="text-foreground">{roleLine}</span>
                      {selectedRegionName ? (
                        <span className="block text-muted-foreground sm:inline">
                          <span className="hidden sm:inline"> · </span>
                          {selectedRegionName}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-muted-foreground">Cuéntanos a qué te dedicas y dónde buscas trabajo.</span>
                  )}
                </p>
              </div>
            </div>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tus datos de contacto">
              <ContactChip icon={<MailIcon className="size-3.5" aria-hidden="true" />} value={profile.email} empty="Correo" onAdd={() => goTo("cuenta")} />
              <ContactChip icon={<PhoneIcon className="size-3.5" aria-hidden="true" />} value={phone.trim()} empty="Agregar celular" onAdd={() => goTo("identidad", "phone")} />
              <ContactChip icon={<Link2Icon className="size-3.5" aria-hidden="true" />} value={linkedinUrl.trim().replace(/^https?:\/\/(www\.)?/, "")} empty="Agregar LinkedIn" onAdd={() => goTo("identidad", "linkedin")} />
            </ul>
          </div>

          <ProgressCard
            profile={profile}
            doneCount={doneCount}
            nextStep={nextStep}
            onGo={goTo}
            onOpenCv={() => void handlePushProfileToCv(true)}
            syncingCv={syncingCv}
          />
        </header>

        <TabsList className="mt-8 flex h-auto w-full gap-1 rounded-full bg-black/[0.05] p-1 group-data-horizontal/tabs:h-auto sm:w-fit lg:mt-10">
          <TabsTrigger value="identidad" className={TAB_TRIGGER}>
            <span className="sm:hidden">Datos</span>
            <span className="hidden sm:inline">Datos y especialidad</span>
          </TabsTrigger>
          <TabsTrigger value="trayectoria" className={TAB_TRIGGER}>
            Experiencia
            {workCountLabel > 0 ? <span className="tabular-nums opacity-60">{workCountLabel}</span> : null}
          </TabsTrigger>
          <TabsTrigger value="cuenta" className={TAB_TRIGGER}>
            Cuenta
          </TabsTrigger>
        </TabsList>

        <div aria-live="polite">
          {formStatus && (
            <p
              role={formStatus.kind === "error" ? "alert" : "status"}
              className={cn(
                "mt-4 flex items-center gap-2 rounded-2xl px-4 py-3 text-[13.5px]",
                formStatus.kind === "error" ? "bg-white text-destructive ring-1 ring-destructive/30" : "bg-white text-foreground",
              )}
            >
              {formStatus.kind === "ok" && <CheckCircle2Icon className="size-4 shrink-0 text-[#12b886]" aria-hidden="true" />}
              <span>{formStatus.text}</span>
            </p>
          )}
        </div>

        {/* PESTAÑA 1: DATOS Y ESPECIALIDAD */}
        <TabsContent value="identidad" className="mt-5 lg:mt-6">
          <div className={CONTENT_GRID}>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveAllChanges()
              }}
              noValidate
              className="space-y-4 lg:space-y-5"
            >
              <Panel
                id="perfil-contacto"
                title="Contacto"
                description="Va en el encabezado de tu CV y nos dice en qué región mostrarte avisos."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id={`${baseId}-name`} label="Nombre completo" className="sm:col-span-2">
                    <Input
                      id={`${baseId}-name`}
                      name="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      placeholder="Ej. Camila Rojas Soto"
                      className={INPUT}
                    />
                  </Field>
                  <Field id={`${baseId}-phone`} label="Celular" hint="9 dígitos, parte con 9">
                    <Input
                      id={`${baseId}-phone`}
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+56 9 1234 5678"
                      className={INPUT}
                    />
                  </Field>
                  <Field id={`${baseId}-region`} label="Región donde vives">
                    <NativeSelect
                      id={`${baseId}-region`}
                      name="region"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className={SELECT}
                    >
                      <NativeSelectOption value="">Todo Chile</NativeSelectOption>
                      {regions.map((r) => (
                        <NativeSelectOption key={r.slug} value={r.slug}>
                          {r.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field id={`${baseId}-linkedin`} label="LinkedIn o portafolio" hint="Opcional" className="sm:col-span-2">
                    <Input
                      id={`${baseId}-linkedin`}
                      name="linkedinUrl"
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="linkedin.com/in/tu-perfil"
                      className={INPUT}
                    />
                  </Field>
                </div>
              </Panel>

              <Panel
                id="perfil-especialidad"
                title="Qué haces y qué buscas"
                description="Con esto calculamos tu compatibilidad con cada aviso y tu sueldo de referencia."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id={`${baseId}-cargo`} label="Cargo principal">
                    <CargoSearchSelect id={`${baseId}-cargo`} value={cargo} onChange={setCargo} cargos={cargos} />
                  </Field>
                  <Field id={`${baseId}-headline`} label="Titular para tu CV" hint="Opcional">
                    <Input
                      id={`${baseId}-headline`}
                      name="headline"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="Ej. Analista de datos comerciales y BI"
                      className={INPUT}
                    />
                  </Field>
                  <Field id={`${baseId}-experience`} label="Años de experiencia">
                    <NativeSelect
                      id={`${baseId}-experience`}
                      name="experience"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className={SELECT}
                    >
                      <NativeSelectOption value="">Elige una opción</NativeSelectOption>
                      {EXPERIENCE_OPTIONS.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field id={`${baseId}-education`} label="Nivel de estudios">
                    <NativeSelect
                      id={`${baseId}-education`}
                      name="education"
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      className={SELECT}
                    >
                      <NativeSelectOption value="">Elige una opción</NativeSelectOption>
                      {EDUCATION_OPTIONS.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field id={`${baseId}-modality`} label="Modalidad que buscas" className="sm:col-span-2">
                    <NativeSelect
                      id={`${baseId}-modality`}
                      name="modality"
                      value={modality}
                      onChange={(e) => setModality(e.target.value)}
                      className={SELECT}
                    >
                      <NativeSelectOption value="">Elige una opción</NativeSelectOption>
                      {MODALITY_OPTIONS.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field
                    id={`${baseId}-skill`}
                    label="Herramientas y habilidades"
                    className="sm:col-span-2"
                  >
                    <div className="flex gap-2">
                      <Input
                        id={`${baseId}-skill`}
                        value={skillDraft}
                        onChange={(e) => setSkillDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            addSkillChip()
                          }
                        }}
                        placeholder="Ej. Excel, SQL, SAP, atención a clientes…"
                        className={INPUT}
                      />
                      <button type="button" onClick={addSkillChip} className={cn(PILL_SECONDARY, "h-11 shrink-0")}>
                        <PlusIcon className="size-3.5" aria-hidden="true" />
                        Agregar
                      </button>
                    </div>
                    {skills.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tus habilidades">
                        {skills.map((s) => (
                          <li key={s}>
                            <button
                              type="button"
                              onClick={() => setSkills(skills.filter((x) => x !== s))}
                              aria-label={`Quitar ${s}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-black/[0.05] pr-2.5 pl-3 text-[13px] font-medium text-foreground transition-colors hover:bg-black/[0.09]"
                            >
                              {s}
                              <XIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Field>
                </div>
              </Panel>

              {/* Barra de guardado: se queda a la vista mientras haya cambios sin guardar. En el teléfono
                  la página entera hace scroll, así que va fija sobre la barra de navegación inferior;
                  en escritorio el panel hace scroll y basta con sticky. */}
              {identityDirty && <div aria-hidden="true" className="h-[3.25rem] lg:hidden" />}
              <div
                className={cn(
                  "z-30",
                  identityDirty &&
                    "fixed inset-x-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] lg:sticky lg:inset-x-auto lg:bottom-6",
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-full p-1.5 pl-5",
                    identityDirty ? "bg-[#181716] text-white shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)]" : "bg-transparent pl-1",
                  )}
                >
                  {identityDirty ? (
                    <>
                      <p className="text-[13.5px] whitespace-nowrap">Cambios sin guardar</p>
                      <button type="submit" disabled={saving} className={cn(PILL_ON_DARK, "shrink-0")}>
                        {saving ? "Guardando…" : "Guardar cambios"}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="flex items-center gap-1.5 text-[13.5px] whitespace-nowrap text-muted-foreground">
                        <CheckIcon className="size-4" aria-hidden="true" />
                        Todo guardado
                      </p>
                      <button type="button" onClick={() => goTo("trayectoria")} className={cn(PILL_SECONDARY, "shrink-0")}>
                        Ir a experiencia
                        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>

            <SideColumn
              name={name}
              roleLine={roleLine}
              email={profile.email}
              phone={phone}
              regionName={selectedRegionName}
              linkedinUrl={linkedinUrl}
              skills={skills}
              workHistory={workHistory}
              educationHistory={educationHistory}
              salaryView={salaryView}
              primaryBenchmark={primaryBenchmark}
              selectedRegionName={selectedRegionName}
              syncingCv={syncingCv}
              onPushToCv={handlePushProfileToCv}
              onChooseCargo={() => goTo("identidad", "cargo")}
            />
          </div>
        </TabsContent>

        {/* PESTAÑA 2: EXPERIENCIA Y ESTUDIOS */}
        <TabsContent value="trayectoria" className="mt-5 lg:mt-6">
          <div className={CONTENT_GRID}>
            <div className="space-y-4 lg:space-y-5">
              <Panel
                id="resumen-profesional-titulo"
                title="Resumen profesional"
                description="En 2 a 4 líneas: qué haces y qué aportas. Abre tu CV y orienta al Asistente."
              >
                <Label htmlFor={`${baseId}-summary`} className="sr-only">
                  Resumen profesional
                </Label>
                <Textarea
                  id={`${baseId}-summary`}
                  rows={4}
                  maxLength={900}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Ej. Analista con 3 años de experiencia transformando datos operativos y comerciales en reportes accionables con SQL, Excel y Python."
                  className="min-h-28 rounded-2xl px-4 py-3 text-[15px] leading-relaxed"
                />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-muted-foreground tabular-nums">{summary.length}/900</span>
                  <button
                    type="button"
                    disabled={saving || !summaryDirty}
                    onClick={() => void saveAllChanges(workHistory, educationHistory, summary, "Resumen profesional guardado.")}
                    className={summaryDirty ? PILL_PRIMARY : PILL_SECONDARY}
                  >
                    {saving ? "Guardando…" : summaryDirty ? "Guardar resumen" : "Guardado"}
                  </button>
                </div>
              </Panel>

              <Panel
                id="historial-laboral-titulo"
                title="Experiencia laboral"
                description="Trabajos, prácticas o proyectos. Tu CV las incluye y el Asistente las usa en tus entrevistas."
                action={
                  !addingWork && workHistory.length < 12 ? (
                    <button type="button" onClick={() => goTo("trayectoria", "w-role")} className={PILL_SECONDARY}>
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      Agregar
                    </button>
                  ) : null
                }
              >
                {addingWork && (
                  <div className={cn(INSET, "mb-4 space-y-4")}>
                    <p className="text-[14px] font-medium text-foreground">Nueva experiencia</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id={`${baseId}-w-role`} label="Cargo o rol">
                        <Input
                          id={`${baseId}-w-role`}
                          value={workDraft.role}
                          onChange={(e) => setWorkDraft({ ...workDraft, role: e.target.value })}
                          placeholder="Ej. Analista de operaciones"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                      <Field id={`${baseId}-w-company`} label="Empresa o proyecto">
                        <Input
                          id={`${baseId}-w-company`}
                          value={workDraft.company}
                          onChange={(e) => setWorkDraft({ ...workDraft, company: e.target.value })}
                          placeholder="Ej. Falabella Retail"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                      <Field id={`${baseId}-w-from`} label="Desde" hint="Año o mes y año">
                        <Input
                          id={`${baseId}-w-from`}
                          value={workDraft.from}
                          onChange={(e) => setWorkDraft({ ...workDraft, from: e.target.value })}
                          placeholder="Ej. Mar 2023"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                      <Field id={`${baseId}-w-to`} label="Hasta">
                        <Input
                          id={`${baseId}-w-to`}
                          disabled={workDraft.current}
                          value={workDraft.current ? "Actualidad" : workDraft.to}
                          onChange={(e) => setWorkDraft({ ...workDraft, to: e.target.value })}
                          placeholder="Ej. Dic 2025"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`${baseId}-w-current`}
                        checked={workDraft.current}
                        onCheckedChange={(v) => setWorkDraft({ ...workDraft, current: v === true })}
                      />
                      <Label htmlFor={`${baseId}-w-current`} className="text-[13.5px] font-normal text-muted-foreground">
                        Trabajo aquí actualmente
                      </Label>
                    </div>
                    <Field id={`${baseId}-w-ach`} label="Qué hiciste y qué lograste" hint="Una idea por línea">
                      <Textarea
                        id={`${baseId}-w-ach`}
                        rows={3}
                        value={workDraft.achievements}
                        onChange={(e) => setWorkDraft({ ...workDraft, achievements: e.target.value })}
                        placeholder="Qué hiciste, con qué herramientas y qué resultado lograste."
                        className="rounded-2xl bg-white px-4 py-3 text-[15px]"
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={handleAddWorkEntry} disabled={saving} className={PILL_PRIMARY}>
                        Guardar experiencia
                      </button>
                      {workHistory.length > 0 && (
                        <button type="button" onClick={() => setAddingWork(false)} className={PILL_GHOST}>
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {workHistory.length === 0 && !addingWork ? (
                  <EmptyState text="Aún no registras experiencias. Suma al menos una y tu CV se arma solo." />
                ) : workHistory.length > 0 ? (
                  <ul className="divide-y divide-black/[0.06]">
                    {workHistory.map((item) => (
                      <EntryRow
                        key={item.id}
                        title={item.role}
                        meta={[item.company, [item.from, item.current ? "Actualidad" : item.to].filter(Boolean).join(" – ")]
                          .filter(Boolean)
                          .join(" · ")}
                        body={item.achievements}
                        current={item.current}
                        removeLabel={`Eliminar experiencia en ${item.company}`}
                        onRemove={() => handleRemoveWorkEntry(item.id)}
                      />
                    ))}
                  </ul>
                ) : null}
              </Panel>

              <Panel
                id="estudios-titulo"
                title="Estudios y certificaciones"
                description="Carreras técnicas o universitarias, bootcamps y cursos relevantes."
                action={
                  !addingEdu && educationHistory.length < 10 ? (
                    <button type="button" onClick={() => setAddingEdu(true)} className={PILL_SECONDARY}>
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      Agregar
                    </button>
                  ) : null
                }
              >
                {addingEdu && (
                  <div className={cn(INSET, "mb-4 space-y-4")}>
                    <p className="text-[14px] font-medium text-foreground">Nuevo estudio</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id={`${baseId}-e-degree`} label="Carrera, título o certificación">
                        <Input
                          id={`${baseId}-e-degree`}
                          value={eduDraft.degree}
                          onChange={(e) => setEduDraft({ ...eduDraft, degree: e.target.value })}
                          placeholder="Ej. Ingeniería en Administración"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                      <Field id={`${baseId}-e-inst`} label="Institución">
                        <Input
                          id={`${baseId}-e-inst`}
                          value={eduDraft.institution}
                          onChange={(e) => setEduDraft({ ...eduDraft, institution: e.target.value })}
                          placeholder="Ej. Duoc UC"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                      <Field id={`${baseId}-e-year`} label="Periodo o año">
                        <Input
                          id={`${baseId}-e-year`}
                          value={eduDraft.year}
                          onChange={(e) => setEduDraft({ ...eduDraft, year: e.target.value })}
                          placeholder="Ej. 2020 – 2024"
                          className={cn(INPUT, "bg-white")}
                        />
                      </Field>
                      <Field id={`${baseId}-e-status`} label="Estado">
                        <NativeSelect
                          id={`${baseId}-e-status`}
                          value={eduDraft.status}
                          onChange={(e) => setEduDraft({ ...eduDraft, status: e.target.value as EducationStatus })}
                          className={cn(SELECT, "[&_select]:bg-white")}
                        >
                          {educationStatuses.map((st) => (
                            <NativeSelectOption key={st} value={st}>
                              {st}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </Field>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={handleAddEduEntry} disabled={saving} className={PILL_PRIMARY}>
                        Guardar estudio
                      </button>
                      <button type="button" onClick={() => setAddingEdu(false)} className={PILL_GHOST}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {educationHistory.length === 0 && !addingEdu ? (
                  <EmptyState text="Sin estudios todavía. Agrégalos para que aparezcan en tu CV." />
                ) : educationHistory.length > 0 ? (
                  <ul className="divide-y divide-black/[0.06]">
                    {educationHistory.map((edu) => (
                      <EntryRow
                        key={edu.id}
                        title={edu.degree}
                        meta={[edu.institution, edu.year, edu.status].filter(Boolean).join(" · ")}
                        removeLabel={`Eliminar ${edu.degree}`}
                        onRemove={() => handleRemoveEduEntry(edu.id)}
                      />
                    ))}
                  </ul>
                ) : null}
              </Panel>
            </div>

            <SideColumn
              name={name}
              roleLine={roleLine}
              email={profile.email}
              phone={phone}
              regionName={selectedRegionName}
              linkedinUrl={linkedinUrl}
              skills={skills}
              workHistory={workHistory}
              educationHistory={educationHistory}
              salaryView={salaryView}
              primaryBenchmark={primaryBenchmark}
              selectedRegionName={selectedRegionName}
              syncingCv={syncingCv}
              onPushToCv={handlePushProfileToCv}
              onChooseCargo={() => goTo("identidad", "cargo")}
            />
          </div>
        </TabsContent>

        {/* PESTAÑA 3: CUENTA */}
        <TabsContent value="cuenta" className="mt-5 lg:mt-6">
          <div className="max-w-3xl space-y-4 lg:space-y-5">
            <Panel id="nivel1-cuenta" title="Acceso">
              <div className="divide-y divide-black/[0.06]">
                <SettingRow title="Correo" description={profile.email}>
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <span className="size-1.5 rounded-full bg-[#12b886]" aria-hidden="true" />
                    Cuenta activa
                  </span>
                </SettingRow>
                <PasswordRow />
              </div>
            </Panel>

            <Panel id="tus-datos-titulo" title="Tus datos">
              <div className="divide-y divide-black/[0.06]">
                <SettingRow
                  title="Descargar mis datos"
                  description="Perfil, experiencia, conversaciones, postulaciones y CV en un archivo JSON."
                >
                  <button type="button" onClick={() => void handleExport()} disabled={accountAction} className={PILL_SECONDARY}>
                    <DownloadIcon className="size-3.5" aria-hidden="true" />
                    Descargar
                  </button>
                </SettingRow>
                <SettingRow title="Cerrar sesión" description="Sales de tu cuenta en este navegador.">
                  <button type="button" onClick={() => void handleSignOut()} disabled={accountAction} className={PILL_SECONDARY}>
                    <LogOutIcon className="size-3.5" aria-hidden="true" />
                    Cerrar sesión
                  </button>
                </SettingRow>
                <SettingRow title="Eliminar cuenta" description="Borra tu cuenta y todos tus datos. No se puede deshacer.">
                  <button
                    type="button"
                    onClick={() => setAskDelete(true)}
                    disabled={accountAction}
                    className={cn(PILL_SECONDARY, "text-destructive hover:text-destructive")}
                  >
                    <Trash2Icon className="size-3.5" aria-hidden="true" />
                    Eliminar
                  </button>
                </SettingRow>
              </div>
              <div aria-live="polite">
                {accountMessage && (
                  <p
                    className={cn(
                      "mt-4 rounded-2xl px-4 py-3 text-[13.5px]",
                      accountMessage.kind === "error" ? "text-destructive ring-1 ring-destructive/30" : "bg-[#f6f6f5] text-foreground",
                    )}
                  >
                    {accountMessage.text}
                  </p>
                )}
              </div>
            </Panel>

            <TalentConsentCard
              defaultHeadline={profile.headline || profile.cargo || ""}
              defaultRegion={profile.region || ""}
              defaultSkills={profile.radar?.skills ?? []}
              defaultYears={typeof profile.experience === "string" ? EXPERIENCE_YEARS[profile.experience] ?? null : null}
            />
          </div>
        </TabsContent>
      </div>

      <ConfirmDialog
        open={askDelete}
        title="¿Eliminar tu cuenta y tus datos?"
        description="Se borrarán tu cuenta, tu perfil, tu historial laboral, tu currículum guardado, tus postulaciones y tus conversaciones, además de los datos en este navegador. Descarga antes una copia si quieres conservarlos."
        confirmLabel="Eliminar cuenta y datos"
        onConfirm={() => void handleDeleteAccount()}
        onCancel={() => setAskDelete(false)}
      />
    </Tabs>
  )
}

/* ─── Estilos compartidos ─────────────────────────────────────────────────────────────────────── */

const PILL =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50"
const PILL_PRIMARY = cn(PILL, "bg-[#181716] text-white hover:bg-[#2b2927]")
const PILL_SECONDARY = cn(PILL, "bg-white text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] hover:bg-black/[0.03]")
const PILL_GHOST = cn(PILL, "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground")
const PILL_ON_DARK = cn(PILL, "bg-white text-[#201f1d] hover:bg-white/90")
const PILL_ON_DARK_GHOST = cn(PILL, "text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] hover:bg-white/[0.06]")

const INPUT = "h-11 rounded-xl px-3.5 text-[15px]"
const SELECT = "w-full! [&_select]:h-11 [&_select]:rounded-xl [&_select]:bg-transparent [&_select]:text-[15px]"
const INSET = "rounded-2xl bg-[#f6f6f5] p-4 sm:p-5"
const CARD = "rounded-[1.75rem] bg-white shadow-[0_1px_2px_rgb(16_24_40/0.04)]"
const CONTENT_GRID = "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start lg:gap-6"
const TAB_TRIGGER =
  "h-10 flex-1 gap-1.5 rounded-full px-4 text-[13.5px] font-medium text-muted-foreground data-active:bg-white data-active:text-foreground data-active:shadow-[0_1px_2px_rgb(0_0_0/0.08)] sm:flex-none"

const FIELD_LABELS: Record<string, string> = {
  name: "tu nombre",
  phone: "tu celular",
  region: "tu región",
  cargo: "tu cargo",
  experience: "tus años de experiencia",
  education: "tus estudios",
  modality: "la modalidad que buscas",
}

function joinList(items: string[]) {
  if (items.length <= 1) return items[0] ?? ""
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`
}

/* ─── Piezas de la página ─────────────────────────────────────────────────────────────────────── */

function Panel({
  id,
  title,
  description,
  action,
  children,
}: {
  id: string
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className={cn(CARD, "p-5 sm:p-7")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 max-w-xl">
          <h2 id={id} className="text-lg font-medium tracking-[-0.015em] text-foreground sm:text-xl">
            {title}
          </h2>
          {description && <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5 sm:mt-6">{children}</div>
    </section>
  )
}

function Field({
  id,
  label,
  hint,
  className,
  children,
}: {
  id: string
  label: string
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className="flex items-baseline justify-between gap-2 text-[13px] font-medium text-foreground">
        {label}
        {hint && <span className="text-[12px] font-normal text-muted-foreground">{hint}</span>}
      </Label>
      {children}
    </div>
  )
}

function EmptyState({ text }: { text: string }) {
  return <p className={cn(INSET, "text-[14px] leading-relaxed text-muted-foreground")}>{text}</p>
}

function EntryRow({
  title,
  meta,
  body,
  current,
  removeLabel,
  onRemove,
}: {
  title: string
  meta: string
  body?: string
  current?: boolean
  removeLabel: string
  onRemove: () => void
}) {
  return (
    <li className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-medium text-foreground">
          {title}
          {current && (
            <span className="rounded-full bg-[#e3f8f0] px-2 py-0.5 text-[11.5px] font-medium text-[#0b7a59]">Actual</span>
          )}
        </p>
        {meta && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{meta}</p>}
        {body && <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-foreground/75">{body}</p>}
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-destructive"
      >
        <Trash2Icon className="size-4" aria-hidden="true" />
      </button>
    </li>
  )
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-[14.5px] font-medium text-foreground">{title}</p>
        {description && <p className="mt-0.5 text-[13.5px] break-words text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  )
}

/** Iniciales del nombre en un círculo de tinta; sin nombre, el ícono de persona. */
function Avatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
  return (
    <span
      aria-hidden="true"
      className="grid size-14 shrink-0 place-items-center rounded-full bg-[#181716] text-lg font-medium tracking-tight text-white sm:size-16 sm:text-xl"
    >
      {initials || <UserRoundIcon className="size-6" />}
    </span>
  )
}

/** Progreso en cuatro tramos y una sola acción: lo siguiente que conviene completar. */
function ProgressCard({
  profile,
  doneCount,
  nextStep,
  onGo,
  onOpenCv,
  syncingCv,
}: {
  profile: LocalProfile
  doneCount: number
  nextStep: { title: string; tab: string; field?: string } | null
  onGo: (tab: string, field?: string) => void
  onOpenCv: () => void
  syncingCv: boolean
}) {
  const pct = Math.round((Math.min(4, doneCount) / 4) * 100)
  return (
    <section aria-labelledby="progreso-titulo" className={cn(CARD, "p-5 sm:p-6")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="progreso-titulo" className="text-[15px] font-medium text-foreground">
          {doneCount >= 4 ? "Perfil completo" : `Tu perfil va en ${pct}%`}
        </h2>
        <span className="text-[13px] text-muted-foreground tabular-nums">{doneCount} de 4</span>
      </div>
      <ol className="mt-3 grid grid-cols-4 gap-1.5">
        {ACCOUNT_LEVELS.map((lvl) => {
          const complete = isLevelComplete(profile, lvl)
          const target = lvl.level === 1 ? "cuenta" : lvl.level === 4 ? "trayectoria" : "identidad"
          return (
            <li key={lvl.level}>
              <button
                type="button"
                onClick={() => onGo(target)}
                className="group block w-full pt-1 text-left"
                aria-label={`${lvl.shortTitle}: ${complete ? "completo" : "pendiente"}`}
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-colors",
                    complete ? "bg-[#181716]" : "bg-black/[0.08] group-hover:bg-black/[0.16]",
                  )}
                />
                <span
                  className={cn(
                    "mt-2 block truncate text-[12px]",
                    complete ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  {lvl.shortTitle}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-black/[0.06] pt-4">
        {nextStep ? (
          <>
            <div className="min-w-0">
              <p className="text-[12.5px] text-muted-foreground">Siguiente paso</p>
              <p className="text-[14.5px] leading-snug font-medium text-foreground">{nextStep.title}</p>
            </div>
            <button type="button" onClick={() => onGo(nextStep.tab, nextStep.field)} className={cn(PILL_PRIMARY, "shrink-0")}>
              Completar
            </button>
          </>
        ) : (
          <>
            <p className="min-w-0 text-[13.5px] leading-snug text-muted-foreground">
              <span className="text-foreground">Todo listo.</span> Tu CV, tu Radar y el Asistente usan tus datos.
            </p>
            <button type="button" onClick={onOpenCv} disabled={syncingCv} className={cn(PILL_PRIMARY, "shrink-0")}>
              {syncingCv ? "Abriendo…" : "Ver mi CV"}
            </button>
          </>
        )}
      </div>
    </section>
  )
}

interface SalaryView {
  cargo: ProfileCargoOption
  national: SalaryBenchmark | null
  regional: SalaryBenchmark | null
}

/** Columna derecha (abajo en el teléfono): el CV en vivo y el sueldo de referencia. */
function SideColumn({
  salaryView,
  primaryBenchmark,
  selectedRegionName,
  syncingCv,
  onPushToCv,
  onChooseCargo,
  ...cv
}: CvPreviewProps & {
  salaryView: SalaryView | null
  primaryBenchmark: SalaryBenchmark | null
  selectedRegionName: string | null
  syncingCv: boolean
  onPushToCv: (openEditorAfter: boolean) => Promise<void>
  onChooseCargo: () => void
}) {
  return (
    <div className="space-y-4 lg:space-y-5">
      <CvPreviewCard {...cv} syncingCv={syncingCv} onOpen={() => void onPushToCv(true)} />
      <SalaryCard
        salaryView={salaryView}
        primaryBenchmark={primaryBenchmark}
        selectedRegionName={selectedRegionName}
        onChooseCargo={onChooseCargo}
      />
    </div>
  )
}

interface CvPreviewProps {
  name: string
  roleLine: string | null
  email?: string
  phone: string
  regionName: string | null
  linkedinUrl: string
  skills: string[]
  workHistory: ProfileWorkEntry[]
  educationHistory: ProfileEducationEntry[]
}

/** Encabezado del CV dibujado con lo que se va escribiendo: muestra qué ve una empresa y qué falta. */
function CvPreviewCard({
  name,
  roleLine,
  email,
  phone,
  regionName,
  linkedinUrl,
  skills,
  workHistory,
  educationHistory,
  syncingCv,
  onOpen,
}: CvPreviewProps & { syncingCv: boolean; onOpen: () => void }) {
  const firstWork = workHistory[0]
  const firstEdu = educationHistory[0]
  const linkedin = linkedinUrl.trim().replace(/^https?:\/\/(www\.)?/, "")
  return (
    <aside aria-labelledby="cv-preview-titulo" className="rounded-[1.75rem] bg-[#181716] p-5 text-white sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="cv-preview-titulo" className="text-[15px] font-medium">
          Así se ve tu CV
        </h2>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-white/55">
          <span className="size-1.5 rounded-full bg-[#3ecf8e]" aria-hidden="true" />
          En vivo
        </span>
      </div>
      <p className="mt-1 text-[13.5px] leading-relaxed text-white/60">
        Lo que completas aquí llena tu currículum. Lo marcado en gris aún falta.
      </p>

      <div className="mt-4 rounded-2xl bg-white p-4 text-[#181716] sm:p-5">
        <p className="text-[17px] leading-tight font-semibold tracking-[-0.01em]">
          {name.trim() || <Missing>Tu nombre</Missing>}
        </p>
        <p className="mt-1 text-[12.5px] text-black/60">{roleLine || <Missing>Tu cargo</Missing>}</p>
        <p className="mt-2.5 flex flex-wrap gap-x-2 gap-y-1 text-[11.5px] text-black/55">
          {email ? (
            <>
              <span className="max-w-full truncate">{email}</span>
              <span aria-hidden="true">·</span>
            </>
          ) : null}
          {phone.trim() ? <span>{phone.trim()}</span> : <Missing>celular</Missing>}
          <span aria-hidden="true">·</span>
          {regionName ? <span>{regionName}</span> : <Missing>región</Missing>}
          {linkedin ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="max-w-full truncate">{linkedin}</span>
            </>
          ) : null}
        </p>

        <div className="my-3.5 h-px bg-black/[0.08]" />

        <p className="text-[11px] font-semibold tracking-wide text-black/45">Experiencia</p>
        {firstWork ? (
          <div className="mt-1.5">
            <p className="text-[12.5px] font-medium">
              {firstWork.role} <span className="font-normal text-black/55">· {firstWork.company}</span>
            </p>
            <p className="text-[11.5px] text-black/45">
              {[firstWork.from, firstWork.current ? "Actualidad" : firstWork.to].filter(Boolean).join(" – ")}
              {workHistory.length > 1 ? ` · y ${workHistory.length - 1} más` : ""}
            </p>
          </div>
        ) : (
          <div className="mt-2 space-y-1.5" aria-label="Sin experiencia todavía">
            <span className="block h-2 w-3/4 rounded-full bg-black/[0.07]" />
            <span className="block h-2 w-1/2 rounded-full bg-black/[0.07]" />
          </div>
        )}

        {firstEdu && (
          <>
            <p className="mt-3 text-[11px] font-semibold tracking-wide text-black/45">Estudios</p>
            <p className="mt-1.5 text-[12.5px] font-medium">
              {firstEdu.degree} <span className="font-normal text-black/55">· {firstEdu.institution}</span>
            </p>
          </>
        )}

        <p className="mt-3 text-[11px] font-semibold tracking-wide text-black/45">Habilidades</p>
        {skills.length > 0 ? (
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {skills.slice(0, 6).map((s) => (
              <li key={s} className="rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[11.5px]">
                {s}
              </li>
            ))}
            {skills.length > 6 && <li className="px-1 py-0.5 text-[11.5px] text-black/45">+{skills.length - 6}</li>}
          </ul>
        ) : (
          <div className="mt-2 flex gap-1" aria-label="Sin habilidades todavía">
            <span className="h-4 w-12 rounded-md bg-black/[0.07]" />
            <span className="h-4 w-16 rounded-md bg-black/[0.07]" />
            <span className="h-4 w-10 rounded-md bg-black/[0.07]" />
          </div>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          { n: workHistory.length, label: "Experiencias" },
          { n: educationHistory.length, label: "Estudios" },
          { n: skills.length, label: "Habilidades" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-white/[0.06] px-2 py-2.5">
            <dd className="text-lg leading-none font-medium tabular-nums">{s.n}</dd>
            <dt className="mt-1 text-[11.5px] text-white/55">{s.label}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <button type="button" onClick={onOpen} disabled={syncingCv} className={PILL_ON_DARK}>
          <FileTextIcon className="size-3.5" aria-hidden="true" />
          {syncingCv ? "Armando tu CV…" : "Abrir en el editor"}
        </button>
        <Link href="/app/asistente" className={PILL_ON_DARK_GHOST}>
          <MessagesSquareIcon className="size-3.5" aria-hidden="true" />
          Preguntar al Asistente
        </Link>
      </div>
    </aside>
  )
}

function Missing({ children }: { children: React.ReactNode }) {
  return <span className="rounded bg-black/[0.06] px-1.5 font-normal text-black/40">{children}</span>
}

/** Sueldo líquido de referencia del INE para el cargo elegido, con el rango donde está la mitad. */
function SalaryCard({
  salaryView,
  primaryBenchmark,
  selectedRegionName,
  onChooseCargo,
}: {
  salaryView: SalaryView | null
  primaryBenchmark: SalaryBenchmark | null
  selectedRegionName: string | null
  onChooseCargo: () => void
}) {
  const b = primaryBenchmark
  const hasRange = Boolean(b?.hasRange && b.p25 !== null && b.p50 !== null && b.p75 !== null && b.p75 > b.p25)
  const medianPos =
    hasRange && b && b.p25 !== null && b.p50 !== null && b.p75 !== null
      ? 12 + ((b.p50 - b.p25) / (b.p75 - b.p25)) * 76
      : 50

  return (
    <aside aria-labelledby="sueldo-ine-titulo" className={cn(CARD, "p-5 sm:p-6")}>
      <p className="text-[13px] text-muted-foreground">Sueldo de referencia · INE</p>
      {!salaryView ? (
        <>
          <h2 id="sueldo-ine-titulo" className="mt-1 text-[17px] font-medium tracking-[-0.01em] text-foreground">
            ¿Cuánto se gana en tu cargo?
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">
            Elige tu cargo y te mostramos el sueldo líquido mediano y su rango oficial.
          </p>
          <button type="button" onClick={onChooseCargo} className={cn(PILL_SECONDARY, "mt-4")}>
            Elegir mi cargo
          </button>
        </>
      ) : (
        <>
          <h2 id="sueldo-ine-titulo" className="mt-1 text-[15px] font-medium text-foreground">
            {salaryView.cargo.name}
            <span className="font-normal text-muted-foreground"> · {b?.scopeLabel ?? selectedRegionName ?? "Chile"}</span>
          </h2>
          {b && b.p50 !== null ? (
            <>
              <p className="mt-3 text-[2.25rem] leading-none font-medium tracking-[-0.03em] text-foreground tabular-nums">
                {formatCLP(b.p50)}
              </p>
              <p className="mt-1.5 text-[13px] text-muted-foreground">líquido al mes · mediana</p>

              {hasRange && b.p25 !== null && b.p75 !== null && (
                <div className="mt-5">
                  <div className="relative h-2 rounded-full bg-black/[0.06]" aria-hidden="true">
                    <div className="absolute inset-y-0 right-[12%] left-[12%] rounded-full bg-black/[0.18]" />
                    <div
                      className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-full bg-[#181716]"
                      style={{ left: `${medianPos}%` }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-[12.5px] text-muted-foreground tabular-nums">
                    <span>{formatCLP(b.p25)}</span>
                    <span>{formatCLP(b.p75)}</span>
                  </div>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                    <span className="text-foreground">La mitad gana entre {formatCLP(b.p25)} y {formatCLP(b.p75)}.</span>{" "}
                    Un cuarto gana menos y otro cuarto gana más.
                  </p>
                </div>
              )}
            </>
          ) : (
            <p className="mt-2 text-[14px] text-muted-foreground">Sin dato suficiente para este cargo.</p>
          )}

          {salaryView.regional && salaryView.regional.p50 === null && salaryView.national?.p50 !== null && (
            <p className={cn(INSET, "mt-4 text-[13px] leading-relaxed text-muted-foreground")}>
              En {selectedRegionName} no hay muestra suficiente según el estándar del INE. Mostramos la cifra nacional.
            </p>
          )}

          <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
            Grupo «{salaryView.cargo.groupName}» (CIUO {salaryView.cargo.groupCode})
            {b ? `, pesos líquidos de ${b.pricesMonthLabel}` : ""}.
          </p>
          {b && (
            <div className="mt-2">
              <SourceLine note={b.source} />
            </div>
          )}

          <Link href={`/sueldos/${salaryView.cargo.slug}`} className={cn(PILL_SECONDARY, "mt-4")}>
            Ver ficha de sueldos
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </>
      )}
    </aside>
  )
}

/** Fila de contraseña: se despliega el formulario solo cuando se pide. */
function PasswordRow() {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setStatus(null)

    if (password.length < 8) {
      setStatus({ kind: "error", text: "Usa al menos 8 caracteres para tu nueva contraseña." })
      document.getElementById(`${id}-password`)?.focus()
      return
    }
    if (confirmPassword !== password) {
      setStatus({ kind: "error", text: "Las contraseñas no coinciden." })
      document.getElementById(`${id}-confirm`)?.focus()
      return
    }

    setSaving(true)
    try {
      await accountRequest<{ updated: boolean }>("/api/cuenta/clave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      })
      setPassword("")
      setConfirmPassword("")
      setShowPassword(false)
      setShowConfirm(false)
      setOpen(false)
      setStatus({ kind: "ok", text: "Actualizamos tu contraseña." })
    } catch (error) {
      setStatus({
        kind: "error",
        text: error instanceof Error ? error.message : "No pudimos actualizar tu contraseña.",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="py-4 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <p className="text-[14.5px] font-medium text-foreground">Contraseña</p>
          <p className="mt-0.5 text-[13.5px] text-muted-foreground">Mínimo 8 caracteres.</p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => {
              setOpen(true)
              setStatus(null)
              window.setTimeout(() => document.getElementById(`${id}-password`)?.focus(), 30)
            }}
            className={cn(PILL_SECONDARY, "self-start sm:self-auto")}
          >
            <KeyRoundIcon className="size-3.5" aria-hidden="true" />
            Cambiar
          </button>
        )}
      </div>

      {open && (
        <form onSubmit={onSubmit} noValidate aria-busy={saving} className={cn(INSET, "mt-4 grid gap-4 sm:grid-cols-2")}>
          <PasswordInput id={`${id}-password`} label="Nueva contraseña" name="newPassword" value={password} onChange={setPassword} shown={showPassword} onToggle={() => setShowPassword(!showPassword)} />
          <PasswordInput id={`${id}-confirm`} label="Repítela" name="confirmPassword" value={confirmPassword} onChange={setConfirmPassword} shown={showConfirm} onToggle={() => setShowConfirm(!showConfirm)} />
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" className={PILL_PRIMARY} disabled={saving}>
              {saving ? "Guardando…" : "Guardar contraseña"}
            </button>
            <button
              type="button"
              className={PILL_GHOST}
              onClick={() => {
                setOpen(false)
                setPassword("")
                setConfirmPassword("")
                setStatus(null)
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div aria-live="polite">
        {status && (
          <p
            className={cn(
              "mt-3 flex items-center gap-2 text-[13.5px]",
              status.kind === "error" ? "text-destructive" : "text-foreground",
            )}
          >
            {status.kind === "ok" && <CheckCircle2Icon className="size-4 shrink-0 text-[#12b886]" aria-hidden="true" />}
            <span>{status.text}</span>
          </p>
        )}
      </div>
    </div>
  )
}

function PasswordInput({
  id,
  label,
  name,
  value,
  onChange,
  shown,
  onToggle,
}: {
  id: string
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  shown: boolean
  onToggle: () => void
}) {
  return (
    <Field id={id} label={label}>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          maxLength={128}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(INPUT, "bg-white pr-11")}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={shown ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-1.5 my-auto inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
        >
          {shown ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
        </button>
      </div>
    </Field>
  )
}

/** Dato de contacto en píldora; si falta, es un botón que lleva a completarlo. */
function ContactChip({
  icon,
  value,
  empty,
  onAdd,
}: {
  icon: React.ReactNode
  value?: string | null
  empty: string
  onAdd: () => void
}) {
  if (value) {
    return (
      <li className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-white px-3 text-[13px] text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.04)]">
        <span className="text-muted-foreground">{icon}</span>
        <span className="truncate">{value}</span>
      </li>
    )
  }
  return (
    <li>
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-colors hover:bg-white"
      >
        <PlusIcon className="size-3.5" aria-hidden="true" />
        {empty}
      </button>
    </li>
  )
}

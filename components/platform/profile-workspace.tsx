"use client"

import {
  ArrowRightIcon,
  BanknoteIcon,
  KeyRoundIcon,
  Link2Icon,
  MailIcon,
  PhoneIcon,
  UserRoundIcon,
  BriefcaseBusinessIcon,
  CheckCircle2Icon,
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  GraduationCapIcon,
  LogOutIcon,
  MessagesSquareIcon,
  PlusIcon,
  Trash2Icon,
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
import { Button } from "@/components/ui/button"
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

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex flex-1 flex-col gap-0">
      <div className="space-y-6 p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6 lg:p-7">
        {/* Ficha del perfil: en el teléfono es una tarjeta con borde negro; en escritorio, la cabecera plana de la sección */}
        <section
          aria-labelledby="perfil-titulo"
          className="relative overflow-hidden rounded-[1.75rem] border border-foreground bg-[radial-gradient(120%_100%_at_100%_0%,#ffffff_0%,#f4f4f2_55%,#ebebe8_100%)] lg:-mx-7 lg:-mt-7 lg:rounded-none lg:border-0 lg:border-b lg:border-black/[0.07] lg:bg-none"
        >
          <div className="relative flex flex-col gap-5 p-5 pr-16 sm:flex-row sm:items-center sm:gap-7 sm:p-7 lg:gap-6 lg:px-10 lg:pt-8 lg:pb-7">
            <div className="relative shrink-0 self-start sm:self-center">
              <ProfileRing done={doneCount} />
              <span className="absolute -right-1 -bottom-1 rounded-full border-2 border-white bg-foreground px-2 py-0.5 text-[0.6875rem] font-semibold text-white tabular-nums">
                {doneCount}/4
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-brand lg:hidden">Perfil y cuenta</p>
              <h1
                id="perfil-titulo"
                className="display mt-1 text-[2rem] leading-[1.02] text-foreground sm:text-[2.75rem] lg:mt-0 lg:font-sans lg:text-[1.75rem] lg:leading-tight lg:font-semibold lg:tracking-[-0.035em]"
              >
                {name.trim() || "Tu perfil profesional"}
              </h1>
              <p className="mt-1.5 text-[0.8125rem] text-foreground/70">
                {[selectedCargo?.name ?? (headline.trim() || null), selectedRegionName || null].filter(Boolean).join(" · ") ||
                  "Cuéntanos a qué te dedicas y dónde buscas trabajo"}
              </p>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tus datos de contacto">
                <ContactChip icon={<MailIcon className="size-3.5" aria-hidden="true" />} value={profile.email} empty="Correo" onAdd={() => setTab("cuenta")} />
                <ContactChip icon={<PhoneIcon className="size-3.5" aria-hidden="true" />} value={phone.trim()} empty="Agregar celular" onAdd={() => setTab("identidad")} />
                <ContactChip icon={<Link2Icon className="size-3.5" aria-hidden="true" />} value={linkedinUrl.trim().replace(/^https?:\/\/(www\.)?/, "")} empty="Agregar LinkedIn" onAdd={() => setTab("identidad")} />
              </ul>
            </div>
          </div>
        </section>

        {/* Los 4 niveles, cada uno en su tarjeta: tocar lleva a la pestaña donde se completa */}
        <section aria-labelledby="niveles-titulo">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="niveles-titulo" className="text-base font-semibold tracking-tight text-foreground">
              {doneCount >= 4 ? "Perfil completo" : `Te ${4 - doneCount === 1 ? "falta 1 nivel" : `faltan ${4 - doneCount} niveles`}`}
            </h2>
            <p className="hidden text-xs text-muted-foreground sm:block">Al registrarte solo pedimos tu correo</p>
          </div>
          <ol className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {ACCOUNT_LEVELS.map((lvl) => {
              const complete = isLevelComplete(profile, lvl)
              const current = !complete && ACCOUNT_LEVELS.find((l) => !isLevelComplete(profile, l))?.level === lvl.level
              const targetTab = lvl.level === 1 ? "cuenta" : lvl.level === 4 ? "trayectoria" : "identidad"
              const Icon = LEVEL_ICONS[lvl.level - 1]
              return (
                <li key={lvl.level} className="flex">
                  <button
                    type="button"
                    onClick={() => setTab(targetTab)}
                    aria-current={current ? "step" : undefined}
                    className={cn("card-pop flex w-full flex-col p-3.5 text-left", current && "border-brand ring-1 ring-brand")}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "tile size-9",
                          complete ? "border-foreground bg-foreground text-white" : current ? "border-brand bg-white text-brand" : "",
                        )}
                      >
                        {complete ? <CheckIcon className="size-4" aria-hidden="true" /> : <Icon className="size-4" aria-hidden="true" />}
                      </span>
                      <span className="text-[0.6875rem] font-medium text-muted-foreground tabular-nums">Nivel {lvl.level}</span>
                    </span>
                    <span className="mt-2.5 block text-[0.8125rem] font-semibold text-foreground">{lvl.shortTitle}</span>
                    <span className={cn("mt-auto block pt-1.5 text-[0.6875rem] font-medium", current ? "text-brand" : "text-muted-foreground")}>
                      {complete ? "Completo" : current ? "Completar →" : "Pendiente"}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>

        <TabsList className="no-scrollbar h-auto w-full justify-start gap-1 overflow-x-auto rounded-full border border-foreground bg-white p-1 sm:w-fit">
          <TabsTrigger value="identidad" className="h-9 flex-none rounded-full px-4 text-xs data-active:bg-foreground data-active:text-white data-active:shadow-none">
            Contacto y especialidad
          </TabsTrigger>
          <TabsTrigger value="trayectoria" className="h-9 flex-none rounded-full px-4 text-xs data-active:bg-foreground data-active:text-white data-active:shadow-none">
            Historial laboral
            {workHistory.length + educationHistory.length > 0 ? (
              <span className="ml-1 opacity-70 tabular-nums">({workHistory.length + educationHistory.length})</span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="cuenta" className="h-9 flex-none rounded-full px-4 text-xs data-active:bg-foreground data-active:text-white data-active:shadow-none">
            Cuenta y datos
          </TabsTrigger>
        </TabsList>

        {formStatus && (
          <p
            role={formStatus.kind === "error" ? "alert" : "status"}
            className={
              formStatus.kind === "error"
                ? "rounded-xl border border-destructive/40 bg-background px-4 py-3 text-xs text-destructive"
                : "flex items-center gap-2 rounded-xl border border-black/[0.08] bg-[#FAFAFA] px-4 py-3 text-xs text-foreground"
            }
          >
            {formStatus.kind === "ok" && <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />}
            <span>{formStatus.text}</span>
          </p>
        )}

        {/* PESTAÑA 1: CONTACTO Y ESPECIALIDAD (NIVELES 2 Y 3) */}
        <TabsContent value="identidad" className="mt-0">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.88fr)] lg:items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveAllChanges()
              }}
              noValidate
              className="space-y-6"
            >
              <section
                aria-labelledby="nivel2-contacto"
                className="card-pop overflow-hidden"
              >
                <div className="border-b border-dashed border-black/15 px-5 py-4">
                  <span className="tile mb-2.5 size-9" aria-hidden="true">
                    <PhoneIcon className="size-4" />
                  </span>
                  <h2 id="nivel2-contacto" className="text-[0.9375rem] font-semibold text-foreground">
                    Nivel 2 · Identidad y contacto
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Se usa para rellenar el encabezado de tu Currículum y ubicar ofertas en tu región.
                  </p>
                </div>

                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label htmlFor={`${baseId}-name`} className="text-xs font-medium">
                      Nombre completo
                    </Label>
                    <Input
                      id={`${baseId}-name`}
                      name="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      placeholder="Ej. Camila Rojas Soto"
                      className="h-11 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor={`${baseId}-phone`} className="text-xs font-medium">
                      Número de contacto (Chile)
                    </Label>
                    <Input
                      id={`${baseId}-phone`}
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+56 9 1234 5678"
                      className="h-11 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor={`${baseId}-region`} className="text-xs font-medium">
                      Región donde resides
                    </Label>
                    <NativeSelect
                      id={`${baseId}-region`}
                      name="region"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full! [&_select]:h-11 [&_select]:rounded-xl"
                    >
                      <NativeSelectOption value="">Todo Chile</NativeSelectOption>
                      {regions.map((r) => (
                        <NativeSelectOption key={r.slug} value={r.slug}>
                          {r.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>

                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label htmlFor={`${baseId}-linkedin`} className="text-xs font-medium">
                      LinkedIn o portafolio (opcional)
                    </Label>
                    <Input
                      id={`${baseId}-linkedin`}
                      name="linkedinUrl"
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="linkedin.com/in/tu-perfil"
                      className="h-11 rounded-xl text-sm"
                    />
                  </div>
                </div>
              </section>

              <section
                aria-labelledby="nivel3-especialidad"
                className="card-pop overflow-hidden"
              >
                <div className="border-b border-dashed border-black/15 px-5 py-4">
                  <span className="tile mb-2.5 size-9" aria-hidden="true">
                    <BriefcaseBusinessIcon className="size-4" />
                  </span>
                  <h2 id="nivel3-especialidad" className="text-[0.9375rem] font-semibold text-foreground">
                    Nivel 3 · A qué te dedicas y qué buscas
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Calibra el porcentaje de compatibilidad de empleos, tu sueldo de referencia INE y las respuestas del Asistente IA.
                  </p>
                </div>

                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor={`${baseId}-cargo`} className="text-xs font-medium">
                      Cargo principal de referencia
                    </Label>
                    <CargoSearchSelect id={`${baseId}-cargo`} value={cargo} onChange={setCargo} cargos={cargos} />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor={`${baseId}-headline`} className="text-xs font-medium">
                      Titular profesional para tu CV (opcional)
                    </Label>
                    <Input
                      id={`${baseId}-headline`}
                      name="headline"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="Ej. Analista de datos comerciales y BI"
                      className="h-11 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor={`${baseId}-experience`} className="text-xs font-medium">
                      Años de experiencia
                    </Label>
                    <NativeSelect
                      id={`${baseId}-experience`}
                      name="experience"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="w-full! [&_select]:h-11 [&_select]:rounded-xl"
                    >
                      <NativeSelectOption value="">Elige una opción</NativeSelectOption>
                      {EXPERIENCE_OPTIONS.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor={`${baseId}-education`} className="text-xs font-medium">
                      Nivel de estudios
                    </Label>
                    <NativeSelect
                      id={`${baseId}-education`}
                      name="education"
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      className="w-full! [&_select]:h-11 [&_select]:rounded-xl"
                    >
                      <NativeSelectOption value="">Elige una opción</NativeSelectOption>
                      {EDUCATION_OPTIONS.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>

                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label htmlFor={`${baseId}-modality`} className="text-xs font-medium">
                      Modalidad preferida
                    </Label>
                    <NativeSelect
                      id={`${baseId}-modality`}
                      name="modality"
                      value={modality}
                      onChange={(e) => setModality(e.target.value)}
                      className="w-full! [&_select]:h-11 [&_select]:rounded-xl"
                    >
                      <NativeSelectOption value="">Elige una opción</NativeSelectOption>
                      {MODALITY_OPTIONS.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>

                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label htmlFor={`${baseId}-skill`} className="text-xs font-medium">
                      Herramientas y habilidades que manejas
                    </Label>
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
                        className="h-11 rounded-xl text-sm"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addSkillChip}
                        className="min-h-10 shrink-0 rounded-lg px-3.5 text-xs"
                      >
                        <PlusIcon className="size-3.5" aria-hidden="true" />
                        Agregar
                      </Button>
                    </div>
                    {skills.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {skills.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSkills(skills.filter((x) => x !== s))}
                            className="inline-flex min-h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-[#FAFAFA] px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {s}
                            <XIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] bg-[#FAFAFA] px-5 py-3.5">
                  <Button type="submit" size="sm" className="min-h-11 rounded-xl px-4 text-xs" disabled={saving}>
                    {saving ? "Guardando…" : "Guardar contacto y especialidad"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void saveAllChanges().then((ok) => {
                        if (ok) setTab("trayectoria")
                      })
                    }}
                    disabled={saving}
                    className="min-h-11 rounded-xl bg-background px-3.5 text-xs"
                  >
                    Continuar al Nivel 4 (Historial laboral)
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </section>
            </form>

            <RightProfileColumn
              profile={profile}
              salaryView={salaryView}
              primaryBenchmark={primaryBenchmark}
              selectedRegionName={selectedRegionName}
              workCount={workHistory.length}
              eduCount={educationHistory.length}
              skillsCount={skills.length}
              syncingCv={syncingCv}
              onPushToCv={handlePushProfileToCv}
            />
          </div>
        </TabsContent>

        {/* PESTAÑA 2: HISTORIAL LABORAL Y FORMACIÓN (NIVEL 4) */}
        <TabsContent value="trayectoria" className="mt-0">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.88fr)] lg:items-start">
            <div className="space-y-6">
              {/* Resumen profesional */}
              <section
                aria-labelledby="resumen-profesional-titulo"
                className="card-pop overflow-hidden"
              >
                <div className="border-b border-dashed border-black/15 px-5 py-4">
                  <span className="tile mb-2.5 size-9" aria-hidden="true">
                    <FileTextIcon className="size-4" />
                  </span>
                  <h2 id="resumen-profesional-titulo" className="text-[0.9375rem] font-semibold text-foreground">
                    Resumen profesional
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    En 2 a 4 líneas, cuenta qué haces y qué aportas. Aparecerá en el inicio de tu CV y orientará al Asistente IA.
                  </p>
                </div>
                <div className="space-y-3 p-5">
                  <Label htmlFor={`${baseId}-summary`} className="sr-only">
                    Resumen profesional
                  </Label>
                  <Textarea
                    id={`${baseId}-summary`}
                    rows={3}
                    maxLength={900}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Ej. Analista con 3 años de experiencia transformando datos operativos y comerciales en reportes accionables con SQL, Excel y Python."
                    className="rounded-lg text-sm"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                      {summary.length}/900 caracteres
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void saveAllChanges(workHistory, educationHistory, summary, "Resumen profesional guardado.")}
                      className="min-h-9 rounded-lg text-xs"
                    >
                      {saving ? "Guardando…" : "Guardar resumen"}
                    </Button>
                  </div>
                </div>
              </section>

              {/* Historial laboral */}
              <section
                aria-labelledby="historial-laboral-titulo"
                className="card-pop overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-black/15 px-5 py-4">
                  <div>
                    <span className="tile mb-2.5 size-9" aria-hidden="true">
                      <BriefcaseBusinessIcon className="size-4" />
                    </span>
                    <h2 id="historial-laboral-titulo" className="text-[0.9375rem] font-semibold text-foreground">
                      Experiencias laborales y proyectos
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      El Asistente IA las usa para personalizar entrevistas y respuestas; tu CV las incorpora directo.
                    </p>
                  </div>
                  {!addingWork && workHistory.length < 12 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAddingWork(true)}
                      className="min-h-9 rounded-lg text-xs"
                    >
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      Agregar experiencia
                    </Button>
                  )}
                </div>

                <div className="divide-y divide-black/[0.06]">
                  {addingWork && (
                    <div className="space-y-3.5 bg-[#FAFAFA] p-5">
                      <p className="text-xs font-semibold text-foreground">Nueva experiencia laboral</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-w-role`} className="text-xs">
                            Cargo o rol
                          </Label>
                          <Input
                            id={`${baseId}-w-role`}
                            value={workDraft.role}
                            onChange={(e) => setWorkDraft({ ...workDraft, role: e.target.value })}
                            placeholder="Ej. Analista de operaciones"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-w-company`} className="text-xs">
                            Empresa o proyecto
                          </Label>
                          <Input
                            id={`${baseId}-w-company`}
                            value={workDraft.company}
                            onChange={(e) => setWorkDraft({ ...workDraft, company: e.target.value })}
                            placeholder="Ej. Falabella Retail"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-w-from`} className="text-xs">
                            Desde (año o mes/año)
                          </Label>
                          <Input
                            id={`${baseId}-w-from`}
                            value={workDraft.from}
                            onChange={(e) => setWorkDraft({ ...workDraft, from: e.target.value })}
                            placeholder="Ej. Mar 2023"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-w-to`} className="text-xs">
                            Hasta
                          </Label>
                          <Input
                            id={`${baseId}-w-to`}
                            disabled={workDraft.current}
                            value={workDraft.current ? "Actualidad" : workDraft.to}
                            onChange={(e) => setWorkDraft({ ...workDraft, to: e.target.value })}
                            placeholder="Ej. Dic 2025"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Checkbox
                          id={`${baseId}-w-current`}
                          checked={workDraft.current}
                          onCheckedChange={(v) => setWorkDraft({ ...workDraft, current: v === true })}
                        />
                        <Label htmlFor={`${baseId}-w-current`} className="text-xs text-muted-foreground">
                          Trabajo aquí actualmente
                        </Label>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor={`${baseId}-w-ach`} className="text-xs">
                          Principales responsabilidades o logros comprobables
                        </Label>
                        <Textarea
                          id={`${baseId}-w-ach`}
                          rows={3}
                          value={workDraft.achievements}
                          onChange={(e) => setWorkDraft({ ...workDraft, achievements: e.target.value })}
                          placeholder="Una idea por línea: qué hiciste, con qué herramientas y qué resultado lograste."
                          className="rounded-lg bg-background text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddWorkEntry}
                          disabled={saving}
                          className="min-h-9 rounded-lg px-3.5 text-xs"
                        >
                          Guardar experiencia
                        </Button>
                        {workHistory.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setAddingWork(false)}
                            className="min-h-9 rounded-lg text-xs"
                          >
                            Cancelar
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {workHistory.length === 0 && !addingWork ? (
                    <div className="p-5 text-xs text-muted-foreground">
                      Aún no registras experiencias laborales. Suma al menos una para completar el Nivel 4.
                    </div>
                  ) : (
                    workHistory.map((item) => (
                      <div key={item.id} className="flex items-start justify-between gap-3 p-5">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA]">
                            <BriefcaseBusinessIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              {item.role} · <span className="font-normal text-muted-foreground">{item.company}</span>
                            </p>
                            {(item.from || item.to || item.current) && (
                              <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                                {[item.from, item.current ? "Actualidad" : item.to].filter(Boolean).join(" - ")}
                              </p>
                            )}
                            {item.achievements && (
                              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                                {item.achievements}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveWorkEntry(item.id)}
                          aria-label={`Eliminar experiencia en ${item.company}`}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2Icon className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Estudios y certificaciones */}
              <section
                aria-labelledby="estudios-titulo"
                className="card-pop overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-black/15 px-5 py-4">
                  <div>
                    <span className="tile mb-2.5 size-9" aria-hidden="true">
                      <GraduationCapIcon className="size-4" />
                    </span>
                    <h2 id="estudios-titulo" className="text-[0.9375rem] font-semibold text-foreground">
                      Estudios, carreras y certificaciones
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Carreras técnicas, universitarias, bootcamps o cursos relevantes.
                    </p>
                  </div>
                  {!addingEdu && educationHistory.length < 10 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAddingEdu(true)}
                      className="min-h-9 rounded-lg text-xs"
                    >
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      Agregar estudio
                    </Button>
                  )}
                </div>

                <div className="divide-y divide-black/[0.06]">
                  {addingEdu && (
                    <div className="space-y-3.5 bg-[#FAFAFA] p-5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-e-degree`} className="text-xs">
                            Carrera, título o certificación
                          </Label>
                          <Input
                            id={`${baseId}-e-degree`}
                            value={eduDraft.degree}
                            onChange={(e) => setEduDraft({ ...eduDraft, degree: e.target.value })}
                            placeholder="Ej. Ingeniería en Administración"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-e-inst`} className="text-xs">
                            Institución
                          </Label>
                          <Input
                            id={`${baseId}-e-inst`}
                            value={eduDraft.institution}
                            onChange={(e) => setEduDraft({ ...eduDraft, institution: e.target.value })}
                            placeholder="Ej. Duoc UC"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-e-year`} className="text-xs">
                            Periodo o año
                          </Label>
                          <Input
                            id={`${baseId}-e-year`}
                            value={eduDraft.year}
                            onChange={(e) => setEduDraft({ ...eduDraft, year: e.target.value })}
                            placeholder="Ej. 2020 - 2024"
                            className="h-9 rounded-lg bg-background text-sm"
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${baseId}-e-status`} className="text-xs">
                            Estado
                          </Label>
                          <NativeSelect
                            id={`${baseId}-e-status`}
                            value={eduDraft.status}
                            onChange={(e) => setEduDraft({ ...eduDraft, status: e.target.value as EducationStatus })}
                            className="w-full! [&_select]:h-9 [&_select]:bg-background"
                          >
                            {educationStatuses.map((st) => (
                              <NativeSelectOption key={st} value={st}>
                                {st}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddEduEntry}
                          disabled={saving}
                          className="min-h-9 rounded-lg px-3.5 text-xs"
                        >
                          Guardar estudio
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setAddingEdu(false)}
                          className="min-h-9 rounded-lg text-xs"
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  )}

                  {educationHistory.length === 0 && !addingEdu ? (
                    <div className="p-5 text-xs text-muted-foreground">
                      Sin estudios o certificaciones detalladas aún. Puedes agregarlas para que aparezcan en tu Currículum.
                    </div>
                  ) : (
                    educationHistory.map((edu) => (
                      <div key={edu.id} className="flex items-start justify-between gap-3 p-5">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-black/[0.08] bg-[#FAFAFA]">
                            <GraduationCapIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">{edu.degree}</p>
                            <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">
                              {[edu.institution, edu.year, edu.status].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveEduEntry(edu.id)}
                          aria-label={`Eliminar ${edu.degree}`}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2Icon className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            <RightProfileColumn
              profile={profile}
              salaryView={salaryView}
              primaryBenchmark={primaryBenchmark}
              selectedRegionName={selectedRegionName}
              workCount={workHistory.length}
              eduCount={educationHistory.length}
              skillsCount={skills.length}
              syncingCv={syncingCv}
              onPushToCv={handlePushProfileToCv}
            />
          </div>
        </TabsContent>

        {/* PESTAÑA 3: CUENTA Y PRIVACIDAD */}
        <TabsContent value="cuenta" className="mt-0">
          <div className="max-w-2xl space-y-6">
            <section
              aria-labelledby="nivel1-cuenta"
              className="card-pop overflow-hidden p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="tile mb-2.5 size-9" aria-hidden="true">
                    <MailIcon className="size-4" />
                  </span>
                  <h2 id="nivel1-cuenta" className="text-[0.9375rem] font-semibold text-foreground">
                    Nivel 1 · Credenciales de acceso
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Correo registrado: <strong className="font-medium text-foreground">{profile.email}</strong>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground">
                  <CheckIcon className="size-3.5" aria-hidden="true" />
                  Activa
                </span>
              </div>
            </section>

            <ChangePasswordCard />

            <section
              aria-labelledby="tus-datos-titulo"
              className="card-pop overflow-hidden p-5 sm:p-6"
            >
              <span className="tile mb-2.5 size-9" aria-hidden="true">
                <DownloadIcon className="size-4" />
              </span>
              <h2 id="tus-datos-titulo" className="text-[0.9375rem] font-semibold text-foreground">
                Portabilidad, sesión y borrado
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Descarga en JSON tu perfil completo, historial laboral, conversaciones, postulaciones y currículum guardado, cierra sesión o elimina tu cuenta de forma definitiva.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 rounded-lg px-3.5 text-xs"
                  onClick={() => void handleExport()}
                  disabled={accountAction}
                >
                  <DownloadIcon className="size-3.5" aria-hidden="true" />
                  Exportar mis datos
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 rounded-lg px-3.5 text-xs"
                  onClick={() => void handleSignOut()}
                  disabled={accountAction}
                >
                  <LogOutIcon className="size-3.5" aria-hidden="true" />
                  Cerrar sesión
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 rounded-lg px-3.5 text-xs text-destructive hover:text-destructive"
                  onClick={() => setAskDelete(true)}
                  disabled={accountAction}
                >
                  <Trash2Icon className="size-3.5" aria-hidden="true" />
                  Eliminar cuenta y datos
                </Button>
              </div>

              <div aria-live="polite">
                {accountMessage && (
                  <p
                    className={
                      accountMessage.kind === "error"
                        ? "mt-3 rounded-lg border border-destructive/40 px-3.5 py-2.5 text-xs text-destructive"
                        : "mt-3 rounded-lg border bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                    }
                  >
                    {accountMessage.text}
                  </p>
                )}
              </div>
            </section>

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

function ChangePasswordCard() {
  const id = useId()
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
    <section
      aria-labelledby="cambiar-clave-titulo"
      className="card-pop overflow-hidden p-5 sm:p-6"
    >
      <span className="tile mb-2.5 size-9" aria-hidden="true">
        <KeyRoundIcon className="size-4" />
      </span>
      <h2 id="cambiar-clave-titulo" className="text-[0.9375rem] font-semibold text-foreground">
        Cambiar contraseña
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Define una nueva contraseña de al menos 8 caracteres para acceder a tu cuenta.
      </p>

      <form onSubmit={onSubmit} noValidate aria-busy={saving} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-password`} className="text-xs font-medium">
            Nueva contraseña
          </Label>
          <div className="relative">
            <Input
              id={`${id}-password`}
              name="newPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 rounded-xl pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              className="absolute inset-y-0 right-1 my-auto inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-confirm`} className="text-xs font-medium">
            Confirmar contraseña
          </Label>
          <div className="relative">
            <Input
              id={`${id}-confirm`}
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              maxLength={128}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 rounded-xl pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              aria-label={showConfirm ? "Ocultar confirmación" : "Mostrar confirmación"}
              className="absolute inset-y-0 right-1 my-auto inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              {showConfirm ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div className="sm:col-span-2">
          <Button type="submit" variant="outline" size="sm" className="min-h-9 rounded-lg px-4 text-xs" disabled={saving}>
            {saving ? "Guardando…" : "Guardar contraseña"}
          </Button>
        </div>
      </form>

      <div aria-live="polite">
        {status && (
          <p
            className={
              status.kind === "error"
                ? "mt-3 rounded-lg border border-destructive/40 px-3.5 py-2.5 text-xs text-destructive"
                : "mt-3 flex items-center gap-2 rounded-lg border bg-[#FAFAFA] px-3.5 py-2.5 text-xs text-foreground"
            }
          >
            {status.kind === "ok" && <CheckCircle2Icon className="size-3.5 shrink-0" aria-hidden="true" />}
            <span>{status.text}</span>
          </p>
        )}
      </div>
    </section>
  )
}

function RightProfileColumn({
  salaryView,
  primaryBenchmark,
  selectedRegionName,
  workCount,
  eduCount,
  skillsCount,
  syncingCv,
  onPushToCv,
}: {
  profile: LocalProfile
  salaryView: {
    cargo: ProfileCargoOption
    national: SalaryBenchmark | null
    regional: SalaryBenchmark | null
  } | null
  primaryBenchmark: SalaryBenchmark | null
  selectedRegionName: string | null
  workCount: number
  eduCount: number
  skillsCount: number
  syncingCv: boolean
  onPushToCv: (openEditorAfter: boolean) => Promise<void>
}) {
  return (
    <div className="space-y-6">
      {/* Tarjeta de sincronización viva con Currículum y Asistente IA */}
      <aside
        aria-labelledby="conexiones-perfil"
        className="card-pop overflow-hidden p-5"
      >
        <span className="tile mb-2.5 size-9" aria-hidden="true">
          <Link2Icon className="size-4" />
        </span>
        <h2 id="conexiones-perfil" className="text-[0.9375rem] font-semibold text-foreground">
          Conectado con tus herramientas
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Lo que guardas aquí alimenta tu Currículum y le da contexto real al Asistente IA para orientarte según tu experiencia.
        </p>

        <div className="mt-3.5 grid grid-cols-3 divide-x overflow-hidden rounded-lg border border-black/[0.07] bg-[#FAFAFA] text-center">
          <div className="p-2.5">
            <p className="text-sm font-semibold text-foreground tabular-nums">{workCount}</p>
            <p className="text-[0.6875rem] text-muted-foreground">Experiencias</p>
          </div>
          <div className="p-2.5">
            <p className="text-sm font-semibold text-foreground tabular-nums">{eduCount}</p>
            <p className="text-[0.6875rem] text-muted-foreground">Estudios</p>
          </div>
          <div className="p-2.5">
            <p className="text-sm font-semibold text-foreground tabular-nums">{skillsCount}</p>
            <p className="text-[0.6875rem] text-muted-foreground">Habilidades</p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            size="sm"
            disabled={syncingCv}
            onClick={() => void onPushToCv(true)}
            className={cn("min-h-10 w-full justify-center rounded-lg text-xs")}
          >
            <FileTextIcon className="size-3.5" aria-hidden="true" />
            {syncingCv ? "Armando tu CV…" : "Llevar mis datos al editor de CV"}
          </Button>
          <Button asChild variant="outline" size="sm" className="min-h-9 w-full justify-center rounded-lg text-xs">
            <Link href="/app/asistente">
              <MessagesSquareIcon className="size-3.5" aria-hidden="true" />
              Abrir Asistente IA con mi contexto
            </Link>
          </Button>
        </div>
      </aside>

      {/* Referencia salarial INE */}
      <aside aria-labelledby="sueldo-ine-titulo" className="card-pop overflow-hidden">
        <div className="border-b border-dashed border-black/15 px-5 py-4">
          <span className="tile mb-2.5 size-9" aria-hidden="true">
            <BanknoteIcon className="size-4" />
          </span>
          <h2 id="sueldo-ine-titulo" className="text-[0.9375rem] font-semibold text-foreground">
            Referencia de sueldo líquido (INE)
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Encuesta Suplementaria de Ingresos según tu cargo y región.
          </p>
        </div>

        <div className="p-5">
          {!salaryView ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Elige un cargo en el Nivel 3 para ver el sueldo líquido mediano y el rango oficial del INE.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-black/[0.07] bg-[#FAFAFA] p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {salaryView.cargo.name} · {primaryBenchmark?.scopeLabel ?? selectedRegionName ?? "Chile"}
                </p>
                {primaryBenchmark && primaryBenchmark.p50 !== null ? (
                  <>
                    <p className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                      {formatCLP(primaryBenchmark.p50)}
                    </p>
                    {primaryBenchmark.hasRange && primaryBenchmark.p25 !== null && primaryBenchmark.p75 !== null ? (
                      <div className="mt-3 space-y-1.5">
                        <div className="relative h-1.5 rounded-full bg-black/8" aria-hidden="true">
                          <div className="absolute inset-y-0 right-[22%] left-[22%] rounded-full bg-black/25" />
                          <div className="absolute -top-0.5 left-1/2 h-2.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground" />
                        </div>
                        <div className="flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums">
                          <span>P25: {formatCLP(primaryBenchmark.p25)}</span>
                          <span>P75: {formatCLP(primaryBenchmark.p75)}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Mediana mensual líquida del grupo ocupacional.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">Sin dato suficiente</p>
                )}
              </div>

              {salaryView.regional && salaryView.regional.p50 === null && salaryView.national?.p50 !== null && (
                <p className="rounded-lg border border-dashed border-black/15 p-3 text-xs text-muted-foreground">
                  En {selectedRegionName} no hay muestra suficiente según el estándar del INE. Se muestra la cifra nacional.
                </p>
              )}

              <p className="text-xs leading-relaxed text-muted-foreground">
                Gran grupo ocupacional <strong className="font-medium text-foreground">«{salaryView.cargo.groupName}»</strong>{" "}
                (CIUO {salaryView.cargo.groupCode})
                {primaryBenchmark ? `, pesos líquidos de ${primaryBenchmark.pricesMonthLabel}` : ""}.
              </p>

              {primaryBenchmark && <SourceLine note={primaryBenchmark.source} />}

              <Button asChild variant="outline" size="sm" className="min-h-9 rounded-lg px-3.5 text-xs">
                <Link href={`/sueldos/${salaryView.cargo.slug}`}>
                  Ver ficha completa de sueldos
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}

const LEVEL_ICONS = [MailIcon, PhoneIcon, BriefcaseBusinessIcon, GraduationCapIcon]

/** Avatar con el ícono de persona en vidrio y un anillo azul que marca cuántos niveles van. */
function ProfileRing({ done }: { done: number }) {
  const size = 96
  const stroke = 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="relative inline-grid size-24 place-items-center" role="img" aria-label={`Perfil ${done} de 4 niveles`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-black/10" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(4, done) / 4)}
          className="text-brand-bright"
        />
      </svg>
      <span className="glass glass-dense grid size-[4.75rem] place-items-center rounded-full text-foreground">
        <UserRoundIcon className="size-9" aria-hidden="true" />
      </span>
    </span>
  )
}

/** Dato de contacto en píldora; si falta, queda punteado y lleva a completarlo. */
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
      <li className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-foreground bg-white px-3 text-xs font-medium text-foreground">
        {icon}
        <span className="truncate">{value}</span>
      </li>
    )
  }
  return (
    <li>
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-dashed border-black/30 bg-white/70 px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-white"
      >
        <PlusIcon className="size-3.5" aria-hidden="true" />
        {empty}
      </button>
    </li>
  )
}

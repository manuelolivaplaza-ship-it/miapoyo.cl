"use client"

import { ArrowRightIcon, CheckCircle2Icon, ShieldAlertIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { getTurnstileToken, turnstileSiteKey } from "@/lib/ai/turnstile-client"
import { track } from "@/lib/analytics"
import {
  catalogScheduleLabels,
  contractLabels,
  modalities,
  schedules,
  type CatalogContract,
  type CatalogSchedule,
} from "@/lib/jobs/catalog-model"
import { extractEmailDomain, isCorporateEmailDomain, validateChileanRut } from "@/lib/jobs/scam-filter"
import { modalityLabels, type Modality } from "@/lib/jobs/types"

const CHILE_CONTRACTS: CatalogContract[] = ["indefinido", "plazo-fijo", "obra", "honorarios", "practica"]

interface Props {
  regions: { slug: string; name: string }[]
}

export function EmployerPublishForm({ regions }: Props) {
  const baseId = useId()
  const [title, setTitle] = useState("")
  const [company, setCompany] = useState("")
  const [employerRut, setEmployerRut] = useState("")
  const [employerEmail, setEmployerEmail] = useState("")
  const [employerWebsite, setEmployerWebsite] = useState("")
  const [employerIndustry, setEmployerIndustry] = useState("")
  const [employerSize, setEmployerSize] = useState("")
  const [regionSlug, setRegionSlug] = useState("metropolitana")
  const [comuna, setComuna] = useState("")
  const [modality, setModality] = useState<Modality>("hibrido")
  const [schedule, setSchedule] = useState<CatalogSchedule>("completa")
  const [contract, setContract] = useState<CatalogContract>("indefinido")
  const [weeklyHours, setWeeklyHours] = useState("42")
  const [salaryMin, setSalaryMin] = useState("")
  const [salaryMax, setSalaryMax] = useState("")
  const [salaryBasis, setSalaryBasis] = useState<"liquido" | "bruto">("liquido")
  const [minYears, setMinYears] = useState("")
  const [skillsText, setSkillsText] = useState("")
  const [inclusionLaw21015, setInclusionLaw21015] = useState(false)
  const [noExperience, setNoExperience] = useState(false)
  const [firstJob, setFirstJob] = useState(false)
  const [url, setUrl] = useState("")
  const [description, setDescription] = useState("")
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [websiteHp, setWebsiteHp] = useState("")
  const startedAtRef = useRef<number>(0)
  const botRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    startedAtRef.current = Date.now()
  }, [])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const [previewUrl, setPreviewUrl] = useState("")

  const rutStatus = employerRut.trim() ? validateChileanRut(employerRut) : null
  const emailDomain = extractEmailDomain(employerEmail)
  const hasCorpDomain = isCorporateEmailDomain(emailDomain)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSuccessMsg("")

    if (rutStatus && !rutStatus.valid) {
      setError("El RUT ingresado no es válido. Verifica el dígito verificador.")
      return
    }
    if (!rutStatus?.valid && !hasCorpDomain) {
      setError("Ingresa un RUT de empresa válido o un correo con dominio corporativo propio.")
      return
    }
    if (!termsAccepted) {
      setError("Debes aceptar los términos para empleadores antes de enviar el aviso.")
      return
    }

    setBusy(true)
    try {
      let turnstileToken: string | null = null
      if (turnstileSiteKey && botRef.current) {
        turnstileToken = await getTurnstileToken(botRef.current).catch(() => null)
      }

      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 24)

      const res = await fetch("/api/empleos/publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          company,
          employerRut: rutStatus?.valid ? rutStatus.formatted : "",
          employerEmail,
          employerWebsite,
          employerIndustry,
          employerSize,
          regionSlug: modality === "remoto" && !regionSlug ? "" : regionSlug,
          comuna,
          modality,
          schedule,
          contract,
          weeklyHours: weeklyHours ? Number(weeklyHours) : null,
          salaryMin: salaryMin ? Number(salaryMin) : null,
          salaryMax: salaryMax ? Number(salaryMax) : null,
          salaryBasis,
          minYears: minYears ? Number(minYears) : null,
          skills,
          inclusionLaw21015,
          noExperience,
          firstJob,
          url,
          description,
          termsAccepted: true,
          website_hp: websiteHp,
          startedAt: startedAtRef.current,
          turnstileToken,
        }),
      })

      const data = (await res.json().catch(() => ({}))) as { message?: string; previewUrl?: string }
      if (!res.ok) {
        setError(data.message ?? "No pudimos enviar el aviso. Revisa los campos e intenta de nuevo.")
        return
      }
      track("employer_publish_submit", { section: "empleos-publicar" })
      setPreviewUrl(data.previewUrl ?? "")
      setSuccessMsg(
        data.message ??
          "Aviso recibido. Revisa tu correo para confirmar la publicación y enviarla a moderación.",
      )
    } catch {
      setError("Error de conexión al enviar el formulario. Intenta nuevamente.")
    } finally {
      setBusy(false)
    }
  }

  if (successMsg) {
    return (
      <div className="rounded-2xl border border-black/[0.1] bg-[#FAFAFA] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2Icon className="mt-0.5 size-6 shrink-0 text-emerald-800" aria-hidden="true" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Confirma tu correo electrónico</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{successMsg}</p>
            {previewUrl && (
              <p className="rounded-lg border border-dashed border-black/[0.15] bg-background px-3 py-2 text-xs text-muted-foreground">
                Entorno local sin servicio de correo:{" "}
                <a href={previewUrl} className="font-medium text-foreground underline underline-offset-4">
                  abrir enlace de verificación
                </a>
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/empleos"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#121210] px-5 text-sm font-medium text-white hover:bg-[#121210]/85"
              >
                Volver a empleos
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSuccessMsg("")
                  setPreviewUrl("")
                  setTitle("")
                  setDescription("")
                  setUrl("")
                  startedAtRef.current = Date.now()
                }}
                className="inline-flex min-h-11 items-center rounded-full border border-black/[0.12] bg-background px-5 text-sm font-medium text-foreground hover:border-black/25"
              >
                Publicar otro aviso
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const inputClass =
    "h-11 w-full rounded-xl border border-black/[0.12] bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-foreground focus:ring-2 focus:ring-foreground/15"
  const labelClass = "text-xs font-medium text-foreground"

  return (
    <form onSubmit={handleSubmit} className="space-y-8 rounded-2xl border border-black/[0.09] bg-background p-5 sm:p-8">
      <div aria-hidden="true" className="sr-only">
        <label htmlFor={`${baseId}-website-hp`}>Sitio adicional</label>
        <input
          id={`${baseId}-website-hp`}
          name="website_hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHp}
          onChange={(e) => setWebsiteHp(e.target.value)}
        />
      </div>
      <div ref={botRef} aria-hidden="true" className="hidden" />
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-foreground">1. Datos de la empresa</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-company`} className={labelClass}>
              Nombre de la empresa *
            </label>
            <input
              id={`${baseId}-company`}
              type="text"
              required
              maxLength={160}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Ej. Servicios Industriales del Sur SpA"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-rut`} className={labelClass}>
              RUT empresa (recomendado, validación módulo 11)
            </label>
            <input
              id={`${baseId}-rut`}
              type="text"
              maxLength={20}
              value={employerRut}
              onChange={(e) => setEmployerRut(e.target.value)}
              placeholder="Ej. 76.123.456-K"
              className={inputClass}
            />
            {rutStatus && (
              <span className={`text-xs ${rutStatus.valid ? "text-emerald-800" : "text-red-700"}`}>
                {rutStatus.valid ? `RUT válido (${rutStatus.formatted})` : "RUT inválido: revisa el dígito verificador"}
              </span>
            )}
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-email`} className={labelClass}>
              Correo de contacto corporativo *
            </label>
            <input
              id={`${baseId}-email`}
              type="email"
              required
              maxLength={160}
              value={employerEmail}
              onChange={(e) => setEmployerEmail(e.target.value)}
              placeholder="seleccion@empresa.cl"
              className={inputClass}
            />
            {employerEmail && emailDomain && !hasCorpDomain && !rutStatus?.valid && (
              <span className="text-xs text-muted-foreground">
                Si usas correo gratuito, debes ingresar un RUT de empresa válido.
              </span>
            )}
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-web`} className={labelClass}>
              Sitio web de la empresa (opcional, HTTPS)
            </label>
            <input
              id={`${baseId}-web`}
              type="url"
              maxLength={300}
              value={employerWebsite}
              onChange={(e) => setEmployerWebsite(e.target.value)}
              placeholder="https://empresa.cl"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-industry`} className={labelClass}>
              Rubro o industria (opcional)
            </label>
            <input
              id={`${baseId}-industry`}
              type="text"
              maxLength={100}
              value={employerIndustry}
              onChange={(e) => setEmployerIndustry(e.target.value)}
              placeholder="Ej. Tecnología, Logística, Salud"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-size`} className={labelClass}>
              Tamaño de equipo (opcional)
            </label>
            <select
              id={`${baseId}-size`}
              value={employerSize}
              onChange={(e) => setEmployerSize(e.target.value)}
              className={inputClass}
            >
              <option value="">Sin especificar</option>
              <option value="1-10 personas">1 a 10 personas</option>
              <option value="11-50 personas">11 a 50 personas</option>
              <option value="51-200 personas">51 a 200 personas</option>
              <option value="Más de 200 personas">Más de 200 personas</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-4 border-t border-black/[0.08] pt-6">
        <h2 className="text-base font-semibold text-foreground">2. Detalles de la vacante</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <label htmlFor={`${baseId}-title`} className={labelClass}>
              Nombre del cargo *
            </label>
            <input
              id={`${baseId}-title`}
              type="text"
              required
              minLength={3}
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Analista de Control de Gestión"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-modality`} className={labelClass}>
              Modalidad *
            </label>
            <select
              id={`${baseId}-modality`}
              value={modality}
              onChange={(e) => setModality(e.target.value as Modality)}
              className={inputClass}
            >
              {modalities.map((m) => (
                <option key={m} value={m}>
                  {modalityLabels[m]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-region`} className={labelClass}>
              Región {modality === "remoto" ? "(opcional si es todo Chile)" : "*"}
            </label>
            <select
              id={`${baseId}-region`}
              value={regionSlug}
              onChange={(e) => setRegionSlug(e.target.value)}
              className={inputClass}
            >
              <option value="">Todo Chile (remoto)</option>
              {regions.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-comuna`} className={labelClass}>
              Comuna (opcional)
            </label>
            <input
              id={`${baseId}-comuna`}
              type="text"
              maxLength={140}
              value={comuna}
              onChange={(e) => setComuna(e.target.value)}
              placeholder="Ej. Providencia, Concepción, Antofagasta"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-schedule`} className={labelClass}>
              Jornada *
            </label>
            <select
              id={`${baseId}-schedule`}
              value={schedule}
              onChange={(e) => setSchedule(e.target.value as CatalogSchedule)}
              className={inputClass}
            >
              {schedules.map((s) => (
                <option key={s} value={s}>
                  {catalogScheduleLabels[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-contract`} className={labelClass}>
              Tipo de contrato *
            </label>
            <select
              id={`${baseId}-contract`}
              value={contract}
              onChange={(e) => setContract(e.target.value as CatalogContract)}
              className={inputClass}
            >
              {CHILE_CONTRACTS.map((c) => (
                <option key={c} value={c}>
                  {contractLabels[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-hours`} className={labelClass}>
              Horas semanales (Ley 21.561, opcional)
            </label>
            <input
              id={`${baseId}-hours`}
              type="number"
              min={1}
              max={60}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(e.target.value)}
              placeholder="Ej. 42 o 40"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-years`} className={labelClass}>
              Años de experiencia mínima (opcional)
            </label>
            <input
              id={`${baseId}-years`}
              type="number"
              min={0}
              max={40}
              value={minYears}
              onChange={(e) => setMinYears(e.target.value)}
              placeholder="Ej. 0, 2, 5"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-smin`} className={labelClass}>
              Sueldo mensual mínimo CLP (opcional)
            </label>
            <input
              id={`${baseId}-smin`}
              type="number"
              min={100000}
              max={50000000}
              step={10000}
              value={salaryMin}
              onChange={(e) => setSalaryMin(e.target.value)}
              placeholder="Ej. 950000"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-smax`} className={labelClass}>
              Sueldo mensual máximo CLP (opcional)
            </label>
            <input
              id={`${baseId}-smax`}
              type="number"
              min={100000}
              max={50000000}
              step={10000}
              value={salaryMax}
              onChange={(e) => setSalaryMax(e.target.value)}
              placeholder="Ej. 1250000"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={`${baseId}-basis`} className={labelClass}>
              Tipo de sueldo
            </label>
            <select
              id={`${baseId}-basis`}
              value={salaryBasis}
              onChange={(e) => setSalaryBasis(e.target.value as "liquido" | "bruto")}
              className={inputClass}
            >
              <option value="liquido">Líquido</option>
              <option value="bruto">Bruto</option>
            </select>
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <label htmlFor={`${baseId}-skills`} className={labelClass}>
              Habilidades o herramientas clave (separadas por coma)
            </label>
            <input
              id={`${baseId}-skills`}
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Ej. Excel, Power BI, SQL, Contabilidad"
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap gap-5 sm:col-span-2">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={inclusionLaw21015}
                onChange={(e) => setInclusionLaw21015(e.target.checked)}
                className="size-4 accent-[#121210]"
              />
              <span>Apto Ley 21.015 (Inclusión laboral)</span>
            </label>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={noExperience}
                onChange={(e) => setNoExperience(e.target.checked)}
                className="size-4 accent-[#121210]"
              />
              <span>Sin experiencia previa</span>
            </label>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={firstJob}
                onChange={(e) => setFirstJob(e.target.checked)}
                className="size-4 accent-[#121210]"
              />
              <span>Primer empleo</span>
            </label>
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <label htmlFor={`${baseId}-url`} className={labelClass}>
              URL de postulación directa (HTTPS) *
            </label>
            <input
              id={`${baseId}-url`}
              type="url"
              required
              maxLength={900}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://empresa.cl/postular/analista"
              className={inputClass}
            />
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <label htmlFor={`${baseId}-desc`} className={labelClass}>
              Descripción completa del cargo, requisitos y condiciones (mínimo 80 caracteres) *
            </label>
            <textarea
              id={`${baseId}-desc`}
              required
              minLength={80}
              maxLength={5000}
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe funciones principales, requisitos excluyentes, condiciones de jornada y beneficios."
              className="w-full rounded-xl border border-black/[0.12] bg-background p-3 text-sm text-foreground outline-none transition-colors focus:border-foreground focus:ring-2 focus:ring-foreground/15"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4 border-t border-black/[0.08] pt-6">
        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[#121210]"
          />
          <span>
            Confirmo que represento a la empresa indicada, que la vacante es real y gratuita para quien postula, y
            acepto los{" "}
            <Link href="/terminos#empleadores" className="font-medium text-foreground underline underline-offset-4">
              términos para empleadores de MiApoyo.cl
            </Link>
            .
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 sm:text-sm"
          >
            <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            Todos los avisos pasan por filtro anti-estafa y moderación previa antes de publicarse.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#121210] px-6 text-sm font-medium text-white transition-colors hover:bg-[#121210]/85 disabled:opacity-50"
          >
            <span>{busy ? "Enviando..." : "Enviar aviso a moderación"}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </form>
  )
}

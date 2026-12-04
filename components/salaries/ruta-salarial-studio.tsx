"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { programbiUrl } from "@/lib/programbi"

export interface GroupSalarySummary {
  code: string
  name: string
  n: number
  gdl: number
  p25: number | null
  p50: number | null
  p75: number | null
  cv: number | null
  publishable: boolean
  pricesMonthLabel: string
  period: string
  downloadedAt: string
}

export interface CargoOption {
  slug: string
  name: string
  groupCode: string
  groupName: string
}

export interface CargoSkillStat {
  offerCount: number
  topSkills: Array<{ skill: string; count: number }>
}

export interface ProgramBiCourseItem {
  id: string
  title: string
  path: string
  skill: string
  useCase: string
  roles: string[]
}

interface RutaSalarialStudioProps {
  groups: GroupSalarySummary[]
  cargos: CargoOption[]
  cargoSkillStats: Record<string, CargoSkillStat>
  minOffersForSkillCount: number
  courses: ProgramBiCourseItem[]
}

const formatClp = (amount: number | null) =>
  amount === null
    ? "Sin dato suficiente"
    : new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0,
      }).format(amount)

const normalizeSkill = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()

function readBrowserSkills(): { skills: string[]; roleHint?: string } {
  if (typeof window === "undefined") return { skills: [] }
  const found = new Set<string>()
  let roleHint: string | undefined

  try {
    const radarRaw = window.localStorage.getItem("miapoyo:radar:v1") ?? window.localStorage.getItem("miapoyo_radar")
    if (radarRaw) {
      const parsed = JSON.parse(radarRaw) as { skills?: unknown; roles?: unknown }
      if (Array.isArray(parsed.skills)) {
        for (const s of parsed.skills) {
          if (typeof s === "string" && s.trim()) found.add(s.trim())
        }
      }
      if (Array.isArray(parsed.roles) && typeof parsed.roles[0] === "string") {
        roleHint = parsed.roles[0]
      }
    }
  } catch {
    // Ignorar almacenamiento local malformado.
  }

  try {
    const cvRaw = window.localStorage.getItem("miapoyo:cv:v1") ?? window.localStorage.getItem("miapoyo_cv")
    if (cvRaw) {
      const parsed = JSON.parse(cvRaw) as { skills?: unknown; targetRole?: unknown }
      if (Array.isArray(parsed.skills)) {
        for (const s of parsed.skills) {
          if (typeof s === "string" && s.trim()) found.add(s.trim())
        }
      }
      if (!roleHint && typeof parsed.targetRole === "string" && parsed.targetRole.trim()) {
        roleHint = parsed.targetRole.trim()
      }
    }
  } catch {
    // Ignorar almacenamiento local malformado.
  }

  return { skills: [...found].slice(0, 20), roleHint }
}

export function RutaSalarialStudio({
  groups,
  cargos,
  cargoSkillStats,
  minOffersForSkillCount,
  courses,
}: RutaSalarialStudioProps) {
  const defaultCurrentGroup = groups.find((g) => g.code === "4")?.code ?? groups[0]?.code ?? "4"
  const defaultTargetGroup = groups.find((g) => g.code === "2")?.code ?? groups[0]?.code ?? "2"

  const [currentGroupCode, setCurrentGroupCode] = useState(defaultCurrentGroup)
  const [targetGroupCode, setTargetGroupCode] = useState(defaultTargetGroup)
  const [targetCargoSlug, setTargetCargoSlug] = useState(
    cargos.find((c) => c.groupCode === defaultTargetGroup)?.slug ?? cargos[0]?.slug ?? "",
  )
  const [skillsInput, setSkillsInput] = useState("Excel, SQL")
  const [browserNotice, setBrowserNotice] = useState<string | null>(null)

  const currentGroup = useMemo(
    () => groups.find((g) => g.code === currentGroupCode) ?? groups[0],
    [groups, currentGroupCode],
  )
  const targetGroup = useMemo(
    () => groups.find((g) => g.code === targetGroupCode) ?? groups[0],
    [groups, targetGroupCode],
  )

  const targetGroupCargos = useMemo(
    () => cargos.filter((c) => c.groupCode === targetGroupCode),
    [cargos, targetGroupCode],
  )

  const userSkills = useMemo(
    () =>
      skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [skillsInput],
  )
  const userSkillKeys = useMemo(() => new Set(userSkills.map(normalizeSkill)), [userSkills])

  const selectedCargo = useMemo(
    () => cargos.find((c) => c.slug === targetCargoSlug) ?? targetGroupCargos[0] ?? cargos[0],
    [cargos, targetCargoSlug, targetGroupCargos],
  )

  const skillStat = selectedCargo ? cargoSkillStats[selectedCargo.slug] : undefined
  const activeOfferCount = skillStat?.offerCount ?? 0
  const meetsOfferThreshold = activeOfferCount >= minOffersForSkillCount

  const progressionGroups = useMemo(() => {
    return groups
      .filter((g) => g.publishable && g.code !== currentGroup?.code)
      .sort((a, b) => (b.p50 ?? 0) - (a.p50 ?? 0))
  }, [groups, currentGroup])

  const recommendedCourses = useMemo(() => {
    const cargoSlug = selectedCargo?.slug ?? ""
    return courses.filter((course) => {
      const skillMatch = !userSkillKeys.has(normalizeSkill(course.skill))
      const roleMatch = !cargoSlug || course.roles.includes(cargoSlug)
      return skillMatch && roleMatch
    })
  }, [courses, selectedCargo, userSkillKeys])

  function handleLoadFromBrowser() {
    const { skills, roleHint } = readBrowserSkills()
    if (!skills.length && !roleHint) {
      setBrowserNotice("No encontramos un CV o radar guardado en este navegador. Puedes escribir tus habilidades abajo.")
      return
    }
    if (skills.length) {
      setSkillsInput(skills.join(", "))
    }
    if (roleHint) {
      const hintNorm = normalizeSkill(roleHint)
      const matched = cargos.find((c) => normalizeSkill(c.name).includes(hintNorm) || c.slug === hintNorm)
      if (matched) {
        setCurrentGroupCode(matched.groupCode)
      }
    }
    setBrowserNotice("Cargamos tus habilidades desde este navegador (sin enviarlas al servidor).")
  }

  return (
    <div className="space-y-10">
      <div className="rounded-xl border border-amber-300/60 bg-zinc-50 p-4 text-sm text-zinc-900">
        <p className="font-medium">
          Esto no garantiza un aumento. El INE no mide cuánto sube el sueldo por aprender una habilidad; mostramos
          rangos de grupos y lo que piden los avisos.
        </p>
      </div>

      <section aria-labelledby="config-ruta" className="rounded-2xl border bg-background p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="config-ruta" className="text-xl font-semibold tracking-tight">
              Tu punto de partida y grupo objetivo
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Compara tu gran grupo ocupacional actual con otros grupos de la ESI del INE.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadFromBrowser}
            className="min-h-11 rounded-full border border-foreground/20 px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Cargar habilidades de mi CV local
          </button>
        </div>

        {browserNotice && (
          <p className="mt-3 text-sm text-muted-foreground" role="status">
            {browserNotice}
          </p>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="grupo-actual" className="block text-sm font-medium">
              Grupo ocupacional actual (CIUO-08.CL)
            </label>
            <select
              id="grupo-actual"
              value={currentGroupCode}
              onChange={(e) => setCurrentGroupCode(e.target.value)}
              className="min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm"
            >
              {groups.map((g) => (
                <option key={g.code} value={g.code}>
                  Grupo {g.code}: {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="grupo-objetivo" className="block text-sm font-medium">
              Grupo objetivo de progresión
            </label>
            <select
              id="grupo-objetivo"
              value={targetGroupCode}
              onChange={(e) => {
                const nextCode = e.target.value
                setTargetGroupCode(nextCode)
                const firstCargo = cargos.find((c) => c.groupCode === nextCode)
                if (firstCargo) setTargetCargoSlug(firstCargo.slug)
              }}
              className="min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm"
            >
              {groups.map((g) => (
                <option key={g.code} value={g.code}>
                  Grupo {g.code}: {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="cargo-objetivo" className="block text-sm font-medium">
              Cargo de referencia en el grupo objetivo
            </label>
            <select
              id="cargo-objetivo"
              value={selectedCargo?.slug ?? ""}
              onChange={(e) => setTargetCargoSlug(e.target.value)}
              className="min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm"
            >
              {(targetGroupCargos.length ? targetGroupCargos : cargos).map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="habilidades-actuales" className="block text-sm font-medium">
              Tus habilidades actuales (separadas por coma)
            </label>
            <input
              id="habilidades-actuales"
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="Ej: Excel, Power BI, SQL"
              className="min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="comparacion-grupos" className="grid gap-6 md:grid-cols-2">
        {currentGroup && (
          <div className="rounded-2xl border p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Grupo actual · CIUO {currentGroup.code}
            </p>
            <h3 id="comparacion-grupos" className="mt-1 text-lg font-semibold">
              {currentGroup.name}
            </h3>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Percentil 25</dt>
                <dd className="mt-1 font-semibold">
                  {currentGroup.publishable ? formatClp(currentGroup.p25) : "Sin dato suficiente"}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Mediana (p50)</dt>
                <dd className="mt-1 font-semibold">
                  {currentGroup.publishable ? formatClp(currentGroup.p50) : "Sin dato suficiente"}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Percentil 75</dt>
                <dd className="mt-1 font-semibold">
                  {currentGroup.publishable ? formatClp(currentGroup.p75) : "Sin dato suficiente"}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Fuente: INE, Encuesta Suplementaria de Ingresos {currentGroup.period}, en pesos de{" "}
              {currentGroup.pricesMonthLabel}. Nivel: grupo-ciuo1 (n = {currentGroup.n}, gdl = {currentGroup.gdl}
              {currentGroup.cv !== null ? `, CV ${currentGroup.cv}%` : ""}). Descarga: {currentGroup.downloadedAt}.{" "}
              <Link href="/metodologia#sueldos" className="underline underline-offset-4">
                Ver metodología
              </Link>
              .
            </p>
          </div>
        )}

        {targetGroup && (
          <div className="rounded-2xl border border-foreground/30 p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Grupo objetivo · CIUO {targetGroup.code}
            </p>
            <h3 className="mt-1 text-lg font-semibold">{targetGroup.name}</h3>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Percentil 25</dt>
                <dd className="mt-1 font-semibold">
                  {targetGroup.publishable ? formatClp(targetGroup.p25) : "Sin dato suficiente"}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Mediana (p50)</dt>
                <dd className="mt-1 font-semibold">
                  {targetGroup.publishable ? formatClp(targetGroup.p50) : "Sin dato suficiente"}
                </dd>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">Percentil 75</dt>
                <dd className="mt-1 font-semibold">
                  {targetGroup.publishable ? formatClp(targetGroup.p75) : "Sin dato suficiente"}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Fuente: INE, Encuesta Suplementaria de Ingresos {targetGroup.period}, en pesos de{" "}
              {targetGroup.pricesMonthLabel}. Nivel: grupo-ciuo1 (n = {targetGroup.n}, gdl = {targetGroup.gdl}
              {targetGroup.cv !== null ? `, CV ${targetGroup.cv}%` : ""}). Descarga: {targetGroup.downloadedAt}.{" "}
              <Link href="/metodologia#sueldos" className="underline underline-offset-4">
                Ver metodología
              </Link>
              .
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="grupos-progresion" className="space-y-4">
        <h2 id="grupos-progresion" className="text-xl font-semibold tracking-tight">
          Rangos de otros grupos ocupacionales (INE ESI)
        </h2>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Gran grupo CIUO-08.CL</th>
                <th className="px-4 py-3 font-medium">p25</th>
                <th className="px-4 py-3 font-medium">Mediana (p50)</th>
                <th className="px-4 py-3 font-medium">p75</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {progressionGroups.map((g) => (
                <tr key={g.code} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/sueldos/grupo/${g.code}`} className="underline underline-offset-4 hover:no-underline">
                      Grupo {g.code}: {g.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{formatClp(g.p25)}</td>
                  <td className="px-4 py-3 font-semibold">{formatClp(g.p50)}</td>
                  <td className="px-4 py-3">{formatClp(g.p75)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="habilidades-avisos" className="space-y-4">
        <h2 id="habilidades-avisos" className="text-xl font-semibold tracking-tight">
          Habilidades pedidas en avisos activos para {selectedCargo?.name ?? "el cargo"}
        </h2>
        {meetsOfferThreshold && skillStat ? (
          <div className="rounded-2xl border p-6">
            <p className="text-sm text-muted-foreground">
              Frecuencia observada en {skillStat.offerCount} avisos activos de {selectedCargo?.name} (umbral mínimo:{" "}
              {minOffersForSkillCount} ofertas).
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {skillStat.topSkills.map((item) => {
                const hasIt = userSkillKeys.has(normalizeSkill(item.skill))
                return (
                  <li
                    key={item.skill}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{item.skill}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.count} avisos · {hasIt ? "La tienes" : "Por reforzar"}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div className="rounded-2xl border p-6 text-sm text-muted-foreground">
            <p>
              Sin dato suficiente en avisos activos para {selectedCargo?.name ?? "este cargo"} ({activeOfferCount} de{" "}
              {minOffersForSkillCount} ofertas activas requeridas). No inventamos porcentajes ni conteos cuando la
              muestra es menor al umbral.
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="cursos-programbi" className="space-y-4">
        <h2 id="cursos-programbi" className="text-xl font-semibold tracking-tight">
          Cursos de ProgramBI relacionados
        </h2>
        <p className="text-sm text-muted-foreground">
          MiApoyo es una iniciativa de ProgramBI. Si quieres reforzar alguna herramienta técnica, estos cursos tienen
          relación directa 1:1 con habilidades pedidas en áreas analíticas y administrativas.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {(recommendedCourses.length ? recommendedCourses : courses).map((course) => (
            <div key={course.id} className="flex flex-col justify-between rounded-2xl border p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{course.skill}</p>
                <h3 className="mt-1 text-base font-semibold">{course.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{course.useCase}</p>
              </div>
              <div className="mt-4">
                <a
                  href={programbiUrl("ruta-salarial", course.path, course.id)}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 items-center rounded-full border border-foreground/20 px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Ver curso en ProgramBI
                  <span className="sr-only"> (abre en una pestaña nueva)</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

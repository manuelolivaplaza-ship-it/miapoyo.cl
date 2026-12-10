"use client"

import { useSyncExternalStore } from "react"
import { accountRequest } from "@/lib/account/session"
import { accountKey, readStoredJobsFor } from "@/lib/jobs/personal-store"
import {
  applicationRecordSchema,
  type ApplicationRecord,
  type ApplicationStatus,
  type OfferSnapshot,
  type PlatformBootstrap,
  type SyncedResumeSummary,
} from "./types"

const LOCAL_MIRROR_PREFIX = "miapoyo:app-workspace:v1:"

interface StoreState {
  ownerId: string | null
  ready: boolean
  applications: Record<string, ApplicationRecord>
  resumeSummary: SyncedResumeSummary
  persistedInCloud: boolean
}

const emptySummary: SyncedResumeSummary = {
  hasResume: false,
  updatedAt: null,
  extractedSkills: [],
  extractedYears: null,
}

let state: StoreState = {
  ownerId: null,
  ready: false,
  applications: {},
  resumeSummary: emptySummary,
  persistedInCloud: false,
}

const listeners = new Set<() => void>()
let inflightOwner: string | null = null

function emit() {
  listeners.forEach((fn) => fn())
}

function readLocalMirror(userId: string): Record<string, ApplicationRecord> {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_MIRROR_PREFIX}${userId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const out: Record<string, ApplicationRecord> = {}
    for (const [k, v] of Object.entries(parsed)) {
      const check = applicationRecordSchema.safeParse(v)
      if (check.success) out[k] = check.data
    }
    return out
  } catch {
    return {}
  }
}

function writeLocalMirror(userId: string, applications: Record<string, ApplicationRecord>) {
  try {
    window.localStorage.setItem(`${LOCAL_MIRROR_PREFIX}${userId}`, JSON.stringify(applications))
  } catch {
    // Almacenamiento lleno o bloqueado: la cuenta sigue funcionando en memoria y nube.
  }
}

function migrateLegacyJobs(email: string | undefined): Record<string, ApplicationRecord> {
  const key = accountKey(email)
  if (!key) return {}
  const legacy = readStoredJobsFor(key)
  if (!legacy?.applications) return {}
  const now = new Date().toISOString()
  const out: Record<string, ApplicationRecord> = {}
  for (const [offerId, saved] of Object.entries(legacy.applications)) {
    const check = applicationRecordSchema.safeParse({
      offerId,
      status: saved.status,
      snapshot: {
        id: offerId,
        title: saved.title,
        company: saved.company,
        skills: [],
        excerpt: "",
        sourceName: saved.source || "Fuente autorizada",
        url: saved.url,
      },
      notes: "",
      pitch: null,
      appliedAt: saved.status === "postule" ? now : null,
      followUpAt: null,
      updatedAt: now,
    })
    if (check.success) out[offerId] = check.data
  }
  return out
}

// El estado de la plataforma se pide junto con la sesión (sin esperar a /api/cuenta). La respuesta trae su
// dueño y solo se usa si coincide con la cuenta que luego confirma la sesión; si no, se vuelve a pedir.
const EARLY_STATE_TTL_MS = 15_000
let earlyState: { at: number; promise: Promise<PlatformBootstrap | null> } | null = null

export function prefetchPlatformState() {
  if (earlyState && Date.now() - earlyState.at < EARLY_STATE_TTL_MS) return
  earlyState = {
    at: Date.now(),
    promise: fetch("/api/app/estado", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<PlatformBootstrap>) : null))
      .catch(() => null),
  }
}

function takeEarlyPlatformState() {
  const early = earlyState && Date.now() - earlyState.at < EARLY_STATE_TTL_MS ? earlyState.promise : null
  earlyState = null
  return early
}

export function hydratePlatformForUser(userId: string | null | undefined, email?: string) {
  if (!userId) {
    if (state.ownerId !== null || state.ready) {
      state = { ownerId: null, ready: false, applications: {}, resumeSummary: emptySummary, persistedInCloud: false }
      inflightOwner = null
      emit()
    }
    return
  }
  if (state.ownerId === userId && (state.ready || inflightOwner === userId)) return

  const localApps = readLocalMirror(userId)
  const legacyApps = Object.keys(localApps).length === 0 ? migrateLegacyJobs(email) : {}
  const initialApps = { ...legacyApps, ...localApps }

  state = {
    ownerId: userId,
    ready: false,
    applications: initialApps,
    resumeSummary: emptySummary,
    persistedInCloud: false,
  }
  inflightOwner = userId
  emit()

  const early = takeEarlyPlatformState()
  const request = early
    ? early.then((body) => (body?.ownerId === userId ? body : accountRequest<PlatformBootstrap>("/api/app/estado")))
    : accountRequest<PlatformBootstrap>("/api/app/estado")

  void request
    .then((remote) => {
      if (state.ownerId !== userId) return
      const merged = { ...initialApps, ...remote.applications }
      writeLocalMirror(userId, merged)
      state = {
        ownerId: userId,
        ready: true,
        applications: merged,
        resumeSummary: remote.resumeSummary,
        persistedInCloud: remote.persistedInCloud,
      }
      emit()

      // Sube en segundo plano cualquier postulación heredada del navegador que aún no esté en Supabase.
      if (remote.persistedInCloud) {
        for (const [id, record] of Object.entries(initialApps)) {
          if (!remote.applications[id]) {
            void accountRequest("/api/app/postulaciones", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(record),
            }).catch(() => undefined)
          }
        }
      }
    })
    .catch(() => {
      if (state.ownerId !== userId) return
      state = { ...state, ready: true }
      emit()
    })
    .finally(() => {
      if (inflightOwner === userId) inflightOwner = null
    })
}

export async function saveApplication(params: {
  offerId: string
  status: ApplicationStatus
  snapshot: OfferSnapshot
  notes?: string
  pitch?: string | null
}) {
  const userId = state.ownerId
  if (!userId) return
  const prev = state.applications[params.offerId]
  const nowIso = new Date().toISOString()
  const appliedAt =
    params.status === "postule"
      ? (prev?.appliedAt ?? nowIso)
      : (prev?.appliedAt ?? null)
  const followUpAt =
    params.status === "postule"
      ? (prev?.followUpAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString())
      : null

  const optimistic: ApplicationRecord = {
    offerId: params.offerId,
    status: params.status,
    snapshot: params.snapshot,
    notes: params.notes ?? prev?.notes ?? "",
    pitch: params.pitch !== undefined ? params.pitch : (prev?.pitch ?? null),
    appliedAt,
    followUpAt,
    updatedAt: nowIso,
  }

  const nextApps = { ...state.applications, [params.offerId]: optimistic }
  state = { ...state, applications: nextApps }
  writeLocalMirror(userId, nextApps)
  emit()

  try {
    const res = await accountRequest<{ savedInCloud: boolean; record?: ApplicationRecord }>("/api/app/postulaciones", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        offerId: optimistic.offerId,
        status: optimistic.status,
        snapshot: optimistic.snapshot,
        notes: optimistic.notes,
        pitch: optimistic.pitch,
        appliedAt: optimistic.appliedAt,
        followUpAt: optimistic.followUpAt,
      }),
    })
    if (res.record && state.ownerId === userId) {
      const updated = { ...state.applications, [params.offerId]: res.record }
      state = { ...state, applications: updated, persistedInCloud: true }
      writeLocalMirror(userId, updated)
      emit()
    }
  } catch {
    // Mantiene la copia local espejo para no interrumpir a la persona.
  }
}

export async function removeApplication(offerId: string) {
  const userId = state.ownerId
  if (!userId || !state.applications[offerId]) return
  const nextApps = { ...state.applications }
  delete nextApps[offerId]
  state = { ...state, applications: nextApps }
  writeLocalMirror(userId, nextApps)
  emit()

  await accountRequest("/api/app/postulaciones", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ offerId }),
  }).catch(() => undefined)
}

export function updateResumeSummaryInStore(summary: Partial<SyncedResumeSummary>) {
  state = {
    ...state,
    resumeSummary: { ...state.resumeSummary, ...summary },
  }
  emit()
}

const serverSnapshot: StoreState = {
  ownerId: null,
  ready: false,
  applications: {},
  resumeSummary: emptySummary,
  persistedInCloud: false,
}

export function usePlatformStore() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
    () => serverSnapshot,
  )
}

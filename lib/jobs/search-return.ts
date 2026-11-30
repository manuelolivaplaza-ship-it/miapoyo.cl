import type { JobStatus, SavedJob, SearchProfile } from "./catalog-model"

export type SearchView = "todas" | JobStatus

interface SearchReturn {
  offerId: string
  noticeId?: string
  owner: string
  profile: SearchProfile
  view: SearchView
  query: string
  schedule: string
  highOnly: boolean
  expanded?: boolean
  limit: number
  volatile: Record<string, SavedJob>
}

let current: (SearchReturn & { expires: number }) | undefined

export function rememberSearch(search: SearchReturn) {
  const snapshot = { ...search, expires: Date.now() + 30 * 60_000 }
  current = snapshot
  window.setTimeout(() => { if (current === snapshot) forgetSearchReturn() }, 30 * 60_000)
}

export function readSearchReturn(offerId: string | undefined, owner: string) {
  return current && current.offerId === offerId && current.owner === owner && current.expires > Date.now() ? current : undefined
}

export function forgetSearchReturn() {
  current = undefined
}

export function jobSearchReturnHref(offerId: string, noticeId?: string) {
  const query = new URLSearchParams({ volver: offerId })
  if (noticeId) query.set("aviso", noticeId)
  return "/empleos/mis-ofertas?" + query.toString()
}

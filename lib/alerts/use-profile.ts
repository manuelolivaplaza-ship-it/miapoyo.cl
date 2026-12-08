"use client"

import { useMemo, useSyncExternalStore } from "react"
import { getAccount, serverAccount, subscribeAccount } from "@/lib/account/session"
import type { LocalProfile } from "./types"

/**
 * Perfil de la cuenta activa. Lee el mismo estado que actualiza updateAccountProfile, así que un cambio
 * guardado (por ejemplo, el cargo que buscas) se ve al instante en toda la plataforma, no al volver a la pestaña.
 */
export function useProfile(): { ready: boolean; profile: LocalProfile | null } {
  const account = useSyncExternalStore(subscribeAccount, getAccount, serverAccount)
  return useMemo(() => ({ ready: account !== undefined, profile: account ?? null }), [account])
}

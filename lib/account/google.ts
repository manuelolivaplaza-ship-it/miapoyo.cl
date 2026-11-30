import "server-only"

import { supabaseConfigured } from "@/lib/supabase/server"

export function googleAuthEnabled() {
  return process.env.MIAPOYO_GOOGLE_AUTH_ENABLED === "true" && supabaseConfigured()
}

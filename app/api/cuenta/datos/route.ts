import { connection } from "next/server"
import { clearDevSession } from "@/lib/account/dev-store"
import { acceptsMutation, authenticatedAccount, fetchAccountProfile, privateJson } from "@/lib/account/server"
import { clearSessionCookies } from "@/lib/supabase/server"

export async function GET(request: Request) {
  await connection()
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  if (auth.devUser) {
    const { profile } = await fetchAccountProfile(auth.supabase, auth.user)
    return privateJson({ perfil: profile, conversaciones: [], postulaciones: [], curriculum: null })
  }
  const { profile, error } = await fetchAccountProfile(auth.supabase, auth.user)
  if (error) return privateJson({ message: "No pudimos exportar tu perfil. Intenta de nuevo." }, 503)

  const pageSize = 100
  const chats: unknown[] = []
  let lastId: string | undefined
  for (;;) {
    const query = auth.supabase
      .from("miapoyo_chats")
      .select("id, title, messages, mode, cargo, created_at, updated_at")
      .eq("user_id", auth.user.id)
      .order("id")
      .limit(pageSize)
    const result = await (lastId ? query.gt("id", lastId) : query)
    if (result.error) return privateJson({ message: "No pudimos exportar tus conversaciones. Intenta de nuevo." }, 503)
    chats.push(...result.data)
    if (result.data.length < pageSize) break
    lastId = result.data.at(-1)?.id
  }

  const appsRes = await auth.supabase
    .from("miapoyo_applications")
    .select("offer_id, status, offer_snapshot, notes, pitch, applied_at, follow_up_at, updated_at")
    .eq("user_id", auth.user.id)
    .order("updated_at", { ascending: false })
    .limit(500)

  const resumeRes = await auth.supabase
    .from("miapoyo_resumes")
    .select("resume_data, extracted_skills, extracted_years, updated_at")
    .eq("user_id", auth.user.id)
    .maybeSingle()

  return privateJson({
    perfil: profile,
    conversaciones: chats,
    postulaciones: appsRes.error ? [] : appsRes.data,
    curriculum: resumeRes.error ? null : resumeRes.data,
  })
}

export async function DELETE(request: Request) {
  if (!acceptsMutation(request)) return privateJson({ message: "Solicitud no permitida." }, 403)
  const auth = await authenticatedAccount(request)
  if (auth.error) return auth.error
  if (auth.devUser) {
    await clearDevSession(true)
    return privateJson({ deleted: true })
  }
  const { data, error } = await auth.supabase.rpc("delete_my_miapoyo_account")
  if (error || data !== true) return privateJson({ message: "No pudimos eliminar tu cuenta. Intenta de nuevo." }, 503)
  await clearSessionCookies()
  return privateJson({ deleted: true })
}

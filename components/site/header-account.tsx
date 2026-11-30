"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { useProfile } from "@/lib/alerts/use-local"

const pill = "pointer-events-auto hidden h-10 items-center rounded-full px-4 text-sm font-medium transition-colors sm:inline-flex"
const JobBell = dynamic(() => import("@/components/jobs/job-notifications").then((module) => module.JobBell), { ssr: false })

// Botones de cuenta del header: «Mi panel» si hay cuenta; si no, ingresar y crear cuenta.
export function HeaderAccount() {
  const { profile } = useProfile()
  if (profile) {
    return (
      <>
        {profile.email && <JobBell owner={profile.email.trim().toLowerCase()} />}
        <Link href="/panel" className={`${pill} bg-primary px-5 text-primary-foreground hover:bg-primary/85`}>
          Mi panel
        </Link>
      </>
    )
  }
  return (
    <>
      <Link href="/ingresar" className={`${pill} glass hover:bg-foreground/10`}>
        Ingresar
      </Link>
      <Link href="/registro" className={`${pill} bg-primary px-5 text-primary-foreground hover:bg-primary/85`}>
        Crear cuenta
      </Link>
    </>
  )
}

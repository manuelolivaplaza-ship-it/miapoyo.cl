"use client"

import Image from "next/image"
import { useState } from "react"
import { companyAvatarPalette, companyInitials, isOwnLogoUrl } from "@/lib/jobs/company-logo"
import { cn } from "@/lib/utils"

export type CompanyLogoSize = "sm" | "card" | "md" | "lg"

const SIZE_CONFIG: Record<CompanyLogoSize, { px: number; boxClass: string; textClass: string }> = {
  sm: { px: 32, boxClass: "size-8 rounded-lg", textClass: "text-[11px]" },
  md: { px: 40, boxClass: "size-10 rounded-xl", textClass: "text-xs" },
  card: { px: 44, boxClass: "size-11 max-md:size-10 rounded-xl", textClass: "text-xs" },
  lg: { px: 56, boxClass: "size-14 rounded-2xl", textClass: "text-base" },
}

export interface CompanyLogoProps {
  name: string
  logoUrl?: string | null
  logoUrl192?: string | null
  size?: CompanyLogoSize
  /** true cuando el nombre de la empresa aparece en texto junto al logo (alt=""). */
  decorative?: boolean
  eager?: boolean
  className?: string
}

export function CompanyLogo({
  name,
  logoUrl,
  logoUrl192,
  size = "card",
  decorative = true,
  eager = false,
  className,
}: CompanyLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const displayName = name.trim() || "Empresa"
  const cfg = SIZE_CONFIG[size]

  const candidate = size === "lg" ? logoUrl192 || logoUrl : logoUrl192 || logoUrl
  const safeSrc = isOwnLogoUrl(candidate) ? candidate : null
  const showImage = Boolean(safeSrc && failedSrc !== safeSrc)

  if (showImage && safeSrc) {
    return (
      <span
        aria-hidden={decorative ? "true" : undefined}
        className={cn(
          "relative inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden border border-black/[0.1] bg-white",
          cfg.boxClass,
          className,
        )}
      >
        <Image
          src={safeSrc}
          alt={decorative ? "" : `Logo de ${displayName}`}
          width={cfg.px}
          height={cfg.px}
          sizes={`${cfg.px}px`}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="size-full object-contain"
          onError={() => setFailedSrc(safeSrc)}
        />
      </span>
    )
  }

  const palette = companyAvatarPalette(displayName)
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex aspect-square shrink-0 items-center justify-center border border-black/[0.08] font-semibold tracking-tight select-none",
        cfg.boxClass,
        cfg.textClass,
        className,
      )}
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      {companyInitials(displayName)}
    </span>
  )
}

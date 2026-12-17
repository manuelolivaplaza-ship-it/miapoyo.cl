"use client"

import dynamic from "next/dynamic"

const SearchDockLazy = dynamic(() => import("@/components/site/search-dock").then((m) => m.SearchDock), { ssr: false })
const ConsentBannerLazy = dynamic(() => import("@/components/site/consent").then((m) => m.ConsentBanner), { ssr: false })
const CvRetentionLazy = dynamic(() => import("@/components/site/cv-retention").then((m) => m.CvRetention), { ssr: false })

export function DeferredSearchDock() {
  return <SearchDockLazy />
}

export function DeferredGlobalWidgets() {
  return (
    <>
      <ConsentBannerLazy />
      <CvRetentionLazy />
    </>
  )
}

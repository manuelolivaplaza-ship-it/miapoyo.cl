import "server-only"

import { connection } from "next/server"
import { cache } from "react"
import { jobAggregates } from "./aggregate"
import { getSearchCatalog } from "./catalog"

export const publishedJobAggregates = cache(async () => {
  await connection()
  if (!process.env.MIAPOYO_JOB_FEEDS?.trim()) return []
  return jobAggregates((await getSearchCatalog()).offers)
})

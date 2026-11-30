const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 })
const num = new Intl.NumberFormat("es-CL")
const pct = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const millions = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 })
const signedDecimal = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" })
const signedInteger = new Intl.NumberFormat("es-CL", { signDisplay: "exceptZero" })

export const formatCLP = (n: number) => clp.format(n)
export const formatNumber = (n: number) => num.format(n)
/** 8.5 -> "8,5%" */
export const formatRate = (n: number) => `${pct.format(n)}%`
/** 0.82 -> "82%" */
export const formatShare = (n: number) => `${Math.round(n * 100)}%`
export const formatPp = (n: number) => `${signedDecimal.format(n)} pp`
export const formatSignedPct = (n: number) => `${signedDecimal.format(n)}%`
export const formatSignedNumber = (n: number) => signedInteger.format(n)

/** 1450000 -> "$1,45 M"; 650000 -> "$650 mil" */
export function formatCLPShort(n: number) {
  if (n >= 1_000_000) return `$${millions.format(n / 1_000_000)} M`
  return `$${Math.round(n / 1000)} mil`
}

export function daysAgo(days: number) {
  if (days <= 0) return "hoy"
  if (days === 1) return "ayer"
  return `hace ${days} días`
}

export function hoursAgo(hours: number) {
  if (hours < 1) return "recién"
  if (hours < 24) return `hace ${hours} h`
  return daysAgo(Math.floor(hours / 24))
}

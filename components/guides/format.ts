const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
]

/** AAAA-MM-DD a «29 de noviembre de 2026», sin depender de la zona horaria. */
export function longDateEs(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return `${d} de ${MONTHS[m - 1]} de ${y}`
}

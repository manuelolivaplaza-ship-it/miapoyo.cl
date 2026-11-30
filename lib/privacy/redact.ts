// Enmascara datos personales antes de enviar texto de un CV al modelo.
// Solo cubre lo que se reconoce con patrones: RUT, correos y teléfonos.
// No detecta nombres ni direcciones; el prompt le pide al modelo que no los repita.

export interface RedactionCounts {
  rut: number
  email: number
  phone: number
}

export interface RedactionResult {
  text: string
  counts: RedactionCounts
}

const RUT = /(?<![\dkK])\d{1,2}(?:\.\d{3}){2}\s?-\s?[\dkK](?![\dkK])|(?<![\dkK.])\d{7,8}\s?-\s?[\dkK](?![\dkK])/g
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
// Móvil chileno (9 XXXX XXXX), fijo (2 XXXX XXXX o código regional) y números internacionales con +.
const PHONE_CL =
  /(?<!\d)(?:\+?\s?56[\s.-]?)?(?:9[\s.-]?\d{4}[\s.-]?\d{4}|2(?:[\s.-]?\d){8}|(?:3[2-5]|4[1-3]|5[1-8]|6[1-5]|7[1-5])(?:[\s.-]?\d){7})(?!\d)/g
const PHONE_INTL = /\+\d{1,3}[\s.-]?\(?\d{1,4}\)?(?:[\s.-]?\d{2,4}){2,4}(?!\d)/g

function replaceAll(text: string, pattern: RegExp, marker: string) {
  let n = 0
  const out = text.replace(pattern, () => {
    n++
    return marker
  })
  return { out, n }
}

export function redactPersonalData(input: string): RedactionResult {
  // Los correos primero: así sus dígitos no se confunden con teléfonos.
  const email = replaceAll(input, EMAIL, "[CORREO]")
  const rut = replaceAll(email.out, RUT, "[RUT]")
  const intl = replaceAll(rut.out, PHONE_INTL, "[TELEFONO]")
  const phone = replaceAll(intl.out, PHONE_CL, "[TELEFONO]")
  return {
    text: phone.out,
    counts: { rut: rut.n, email: email.n, phone: intl.n + phone.n },
  }
}

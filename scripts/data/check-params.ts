import fs from "node:fs"
import path from "node:path"
import type { LaborParamsData } from "../../lib/calculators/params"

const PARAMS_PATH = path.resolve(process.cwd(), "data/official/parametros-laborales.json")

function fail(message: string): never {
  console.error(`[check-params] ERROR: ${message}`)
  process.exit(1)
}

function main() {
  if (!fs.existsSync(PARAMS_PATH)) {
    fail(`No se encontró el archivo ${PARAMS_PATH}`)
  }

  const raw = fs.readFileSync(PARAMS_PATH, "utf8")
  const params = JSON.parse(raw) as LaborParamsData

  // 1. Verificar vigencia
  const todayIso = new Date().toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.vigenteHasta)) {
    fail(`vigenteHasta inválido: ${params.vigenteHasta}`)
  }
  if (todayIso > params.vigenteHasta) {
    fail(`Parámetros laborales expirados el ${params.vigenteHasta} (hoy es ${todayIso}). Actualiza data/official/parametros-laborales.json.`)
  }

  // 2. Verificar topes legales 2026
  if (params.topeImponibleAfpSaludUf !== 90) {
    fail(`topeImponibleAfpSaludUf debe ser 90, recibido: ${params.topeImponibleAfpSaludUf}`)
  }
  if (params.topeImponibleAfcUf !== 135.2) {
    fail(`topeImponibleAfcUf debe ser 135.2, recibido: ${params.topeImponibleAfcUf}`)
  }
  if (params.topeIndemnizacionUf !== 90) {
    fail(`topeIndemnizacionUf debe ser 90, recibido: ${params.topeIndemnizacionUf}`)
  }
  if (params.topeAniosServicio !== 11) {
    fail(`topeAniosServicio debe ser 11, recibido: ${params.topeAniosServicio}`)
  }

  // 3. Valores de referencia positivos
  if (!(params.ufReferenciaClp > 0)) {
    fail(`ufReferenciaClp debe ser positivo, recibido: ${params.ufReferenciaClp}`)
  }
  if (!(params.utmReferenciaClp > 0)) {
    fail(`utmReferenciaClp debe ser positivo, recibido: ${params.utmReferenciaClp}`)
  }
  if (!(params.ingresoMinimoMensualClp > 0)) {
    fail(`ingresoMinimoMensualClp debe ser positivo, recibido: ${params.ingresoMinimoMensualClp}`)
  }

  // 4. AFPs (7 AFPs vigentes)
  if (!Array.isArray(params.afps) || params.afps.length !== 7) {
    fail(`Se esperaban 7 AFPs, recibidas: ${Array.isArray(params.afps) ? params.afps.length : 0}`)
  }
  for (const afp of params.afps) {
    if (!afp.nombre || typeof afp.comisionPct !== "number" || afp.comisionPct <= 0 || afp.comisionPct >= 5) {
      fail(`AFP inválida: ${JSON.stringify(afp)}`)
    }
  }

  // 5. Tramos SII válidos
  if (!Array.isArray(params.tramosSiiUtm) || params.tramosSiiUtm.length < 2) {
    fail("tramosSiiUtm debe tener al menos 2 tramos")
  }
  let prevHasta = 0
  for (let i = 0; i < params.tramosSiiUtm.length; i++) {
    const t = params.tramosSiiUtm[i]
    const isLast = i === params.tramosSiiUtm.length - 1
    if (isLast) {
      if (t.hastaUtm !== null) {
        fail(`El último tramo SII debe tener hastaUtm: null, recibido: ${t.hastaUtm}`)
      }
    } else {
      if (typeof t.hastaUtm !== "number" || t.hastaUtm <= prevHasta) {
        fail(`Tramo SII ${i} con hastaUtm no creciente: ${t.hastaUtm}`)
      }
      prevHasta = t.hastaUtm
    }
    if (typeof t.factor !== "number" || t.factor < 0 || t.factor >= 1) {
      fail(`Factor SII inválido en tramo ${i}: ${t.factor}`)
    }
    if (typeof t.rebajaUtm !== "number" || t.rebajaUtm < 0) {
      fail(`Rebaja UTM inválida en tramo ${i}: ${t.rebajaUtm}`)
    }
  }

  console.log(
    `[check-params] OK: versión ${params.version}, vigente hasta ${params.vigenteHasta}, ` +
      `UF=${params.ufReferenciaClp}, UTM=${params.utmReferenciaClp}, IMM=${params.ingresoMinimoMensualClp}, ` +
      `topes=${params.topeImponibleAfpSaludUf}/${params.topeImponibleAfcUf} UF, ${params.afps.length} AFPs, ${params.tramosSiiUtm.length} tramos SII.`,
  )
}

main()

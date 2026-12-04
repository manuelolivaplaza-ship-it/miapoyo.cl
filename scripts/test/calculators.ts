import assert from "node:assert/strict"
import {
  calcularCostoEmpleador,
  calcularGratificacion,
  calcularHorasExtra,
  calcularImpuestoAguinaldoBonos,
  calcularIndemnizacionAnosServicio,
  calcularJornada40Horas,
  calcularLicenciaMedica,
  calcularReajusteSueldo,
  calcularSeguroCesantia,
  calcularSueldoBrutoDesdeLiquido,
  calcularSueldoMinimo,
  calcularVacacionesProporcionales,
  calculateFiniquito,
  calculateSueldoLiquido,
  compararOfertasTrabajo,
  LABOR_PARAMS,
} from "../../lib/calculators/chile-laboral"
import { getImm, getImmMenor18Mayor65, getUf, getUtm } from "../../lib/calculators/params"

// Uso: npx tsx scripts/test/calculators.ts

const uf = getUf()
const utm = getUtm()
const imm = getImm()
const immMenorMayor = getImmMenor18Mayor65()

// 1. Sueldo líquido (AFP, Fonasa, Isapre, AFC 135,2 UF, tope 90 UF, Impuesto Único SII)
const liqImm = calculateSueldoLiquido({
  bruto: imm,
  afpId: "uno",
  healthSystem: "fonasa",
  contractType: "indefinido",
  ufValue: uf,
  utmValue: utm,
})
assert.equal(liqImm.impuestoUnico, 0, "IMM debe quedar exento de Impuesto Único")
assert.equal(liqImm.afpObligatoria, Math.round(imm * 0.1))
assert.equal(liqImm.saludLegal, Math.round(imm * 0.07))
assert.equal(liqImm.afc, Math.round(imm * 0.006))
assert.ok(liqImm.sueldoLiquido > 400_000 && liqImm.sueldoLiquido < imm)

const liqTope = calculateSueldoLiquido({
  bruto: 6_000_000,
  noImponible: 100_000,
  afpId: "habitat",
  healthSystem: "isapre",
  isapreUf: 7,
  contractType: "plazo-fijo",
  ufValue: uf,
  utmValue: utm,
})
assert.equal(liqTope.imponibleAfpSalud, Math.round(90 * uf))
assert.equal(liqTope.imponibleAfc, Math.round(135.2 * uf))
assert.equal(liqTope.afc, 0, "Contrato plazo fijo no descuenta AFC al trabajador")
assert.ok(liqTope.impuestoUnico > 0)
assert.ok(liqTope.saludAdicional > 0)

// 2. Sueldo bruto inverso (líquido -> bruto)
const objetivo = 1_500_000
const inv = calcularSueldoBrutoDesdeLiquido({
  liquidoObjetivo: objetivo,
  afpId: "modelo",
  healthSystem: "fonasa",
  contractType: "indefinido",
  ufValue: uf,
  utmValue: utm,
})
assert.ok(inv.sueldoLiquido >= objetivo)
assert.ok(inv.sueldoLiquido - objetivo <= 5, "Búsqueda binaria debe converger con precisión de pesos")
assert.ok(inv.bruto > objetivo)

// 3. Finiquito por causal (Art. 161 vs Art. 159 renuncia vs Art. 160 disciplinario)
const fin161 = calculateFiniquito({
  startDate: "2022-01-01",
  endDate: "2026-08-15",
  causal: "art_161_necesidades",
  baseSalary: 1_200_000,
  avisoPrevioDado: false,
  ufValue: uf,
})
assert.equal(fin161.validDates, true)
assert.equal(fin161.totalYears, 4)
assert.equal(fin161.indemnizacionYears, 5, "4 años + fracción > 6 meses suma 1 año")
assert.equal(fin161.avisoPrevio, 1_200_000)
assert.equal(fin161.indemnizacionAniosServicio, 6_000_000)
assert.ok(fin161.feriadoMonto > 0)

const finRenuncia = calculateFiniquito({
  startDate: "2022-01-01",
  endDate: "2026-08-15",
  causal: "art_159_renuncia",
  baseSalary: 1_200_000,
  avisoPrevioDado: false,
  ufValue: uf,
})
assert.equal(finRenuncia.indemnizacionAniosServicio, 0)
assert.equal(finRenuncia.avisoPrevio, 0)
assert.equal(finRenuncia.feriadoMonto, fin161.feriadoMonto)

const fin160 = calculateFiniquito({
  startDate: "2022-01-01",
  endDate: "2026-08-15",
  causal: "art_160_disciplinario",
  baseSalary: 1_200_000,
  avisoPrevioDado: false,
  ufValue: uf,
})
assert.equal(fin160.indemnizacionAniosServicio, 0)
assert.equal(fin160.avisoPrevio, 0)

// 4. Indemnización por años de servicio (tope 11 años y 90 UF + recargo Art. 168)
const tope90Uf = Math.round(90 * uf)
const indem = calcularIndemnizacionAnosServicio({
  sueldoBase: 5_000_000,
  aniosServicio: 15,
  mesesAdicionales: 8,
  causal: "art_161_necesidades",
  avisoPrevioDado: false,
  recargoArt168Pct: 30,
  ufValue: uf,
})
assert.equal(indem.indemnizable, true)
assert.equal(indem.aniosComputables, 11)
assert.equal(indem.topeAniosAplicado, true)
assert.equal(indem.topeSueldoAplicado, true)
assert.equal(indem.sueldoBaseCalculo, tope90Uf)
assert.equal(indem.montoAnosServicio, 11 * tope90Uf)
assert.equal(indem.montoAvisoPrevio, tope90Uf)
assert.equal(indem.montoRecargoArt168, Math.round(11 * tope90Uf * 0.3))
assert.equal(indem.totalConRecargo, indem.totalSinRecargo + indem.montoRecargoArt168)

// 5. Vacaciones proporcionales (Arts. 67 y 73)
const vac = calcularVacacionesProporcionales({
  sueldoBase: 900_000,
  diasTrabajados: 182.5,
  diasTomados: 0,
})
assert.equal(vac.diasHabilesDevengados, 7.5)
assert.equal(vac.diasHabilesNetos, 7.5)
assert.equal(vac.diasInhabilesEstimados, 2)
assert.equal(vac.valorDia, 30_000)
assert.equal(vac.montoTotal, Math.round(9.5 * 30_000))

// 6. Horas extra (Art. 32 DT)
const he42 = calcularHorasExtra({
  sueldoBase: 900_000,
  jornadaSemanal: 42,
  horasExtra50: 4,
  horasExtra100: 2,
})
const expectedHoraOrd = (900_000 * 7) / (30 * 42)
assert.equal(he42.valorHoraOrdinaria, Math.round(expectedHoraOrd))
assert.equal(he42.valorHoraExtra50, Math.round(expectedHoraOrd * 1.5))
assert.equal(he42.valorHoraExtra100, Math.round(expectedHoraOrd * 2.0))
assert.equal(he42.totalHorasExtra, he42.montoHoras50 + he42.montoHoras100)

// 7. Gratificación legal (Art. 50 con tope 4,75 IMM y Art. 47 30% utilidades)
const grat50Tope = calcularGratificacion({
  sueldoBaseMensual: 2_000_000,
  mesesTrabajados: 12,
  modalidad: "art50",
})
assert.equal(grat50Tope.topeAplicado, true)
assert.equal(grat50Tope.topeAnualArt50, Math.round(imm * 4.75))
assert.equal(grat50Tope.montoMensual, Math.round(Math.round(imm * 4.75) / 12))

const grat47 = calcularGratificacion({
  sueldoBaseMensual: 1_000_000,
  mesesTrabajados: 12,
  modalidad: "art47",
  utilidadLiquidaEstimada: 100_000_000,
  totalRemuneracionesAnualesEmpresa: 120_000_000,
})
assert.equal(grat47.bolsa30PctUtilidades, 30_000_000)
assert.equal(grat47.totalPeriodo, 3_000_000)

// 8. Seguro de Cesantía AFC (CIC y Fondo Solidario)
const afcIndef = calcularSeguroCesantia({
  sueldoPromedio12Meses: 1_000_000,
  contractType: "indefinido",
  saldoCuentaIndividual: 1_500_000,
  accedeFondoSolidario: true,
  mesesCotizados: 12,
})
assert.equal(afcIndef.cumpleCotizacionesFcs, true)
assert.equal(afcIndef.cronograma[0]?.montoCuentaIndividual, 700_000, "Mes 1 indefinido paga 70% desde CIC")
assert.ok(afcIndef.totalFondoSolidario > 0, "FCS complementa cuando se agota la CIC")
assert.equal(afcIndef.totalEstimado, afcIndef.totalCuentaIndividual + afcIndef.totalFondoSolidario)

const afcSinFcs = calcularSeguroCesantia({
  sueldoPromedio12Meses: 1_000_000,
  contractType: "plazo-fijo",
  saldoCuentaIndividual: 500_000,
  accedeFondoSolidario: true,
  mesesCotizados: 3,
})
assert.equal(afcSinFcs.cumpleCotizacionesFcs, false)
assert.equal(afcSinFcs.totalCuentaIndividual, 500_000)
assert.equal(afcSinFcs.totalFondoSolidario, 0)

// 9. Jornada Ley 40 horas (Ley 21.561)
const j44 = calcularJornada40Horas({ fechaReferencia: "2026-04-25", jornadaActual: 45 })
assert.equal(j44.jornadaLegalVigente, 44)
assert.equal(j44.cumpleLey, false)
assert.equal(j44.horasAReducir, 1)

const j42 = calcularJornada40Horas({ fechaReferencia: "2026-04-26", jornadaActual: 44 })
assert.equal(j42.jornadaLegalVigente, 42)
assert.equal(j42.cumpleLey, false)
assert.equal(j42.horasAReducir, 2)

const j40 = calcularJornada40Horas({ fechaReferencia: "2028-04-26", jornadaActual: 40 })
assert.equal(j40.jornadaLegalVigente, 40)
assert.equal(j40.cumpleLey, true)
assert.equal(j40.horasAReducir, 0)

// 10. Sueldo mínimo (general y <18 / >65, jornada completa y parcial)
const smGeneral = calcularSueldoMinimo({
  jornadaHoras: 42,
  jornadaCompletaHoras: 42,
  tramoEdad: "general",
  afpId: "uno",
  healthSystem: "fonasa",
  contractType: "indefinido",
})
assert.equal(smGeneral.immJornadaCompleta, imm)
assert.equal(smGeneral.brutoMinimoProporcional, imm)
assert.equal(smGeneral.liquidacion.impuestoUnico, 0)

const smParcial = calcularSueldoMinimo({
  jornadaHoras: 21,
  jornadaCompletaHoras: 42,
  tramoEdad: "menor18_mayor65",
  afpId: "uno",
  healthSystem: "fonasa",
  contractType: "indefinido",
})
assert.equal(smParcial.immJornadaCompleta, immMenorMayor)
assert.equal(smParcial.brutoMinimoProporcional, Math.round(immMenorMayor * 0.5))

// 11. Comparador de ofertas de trabajo
const comp = compararOfertasTrabajo(
  {
    nombre: "Oferta Presencial",
    sueldoBruto: 1_600_000,
    bonosMensualesPromedio: 0,
    beneficiosValorizados: 50_000,
    modalidad: "presencial",
    diasPresencialesSemana: 5,
    costoTrasladoMensual: 80_000,
    minutosTrasladoDiario: 90,
    horasSemanales: 42,
    afpId: "uno",
    healthSystem: "fonasa",
    contractType: "indefinido",
  },
  {
    nombre: "Oferta Remota",
    sueldoBruto: 1_550_000,
    bonosMensualesPromedio: 100_000,
    beneficiosValorizados: 40_000,
    modalidad: "remoto",
    diasPresencialesSemana: 0,
    costoTrasladoMensual: 50_000,
    minutosTrasladoDiario: 60,
    horasSemanales: 40,
    afpId: "uno",
    healthSystem: "fonasa",
    contractType: "indefinido",
  },
)
assert.equal(comp.ofertaB.costoTrasladoMensual, 0, "Oferta remota ignora costo de traslado")
assert.equal(comp.ofertaB.horasTrasladoMensuales, 0)
assert.equal(comp.ganador, "B")
assert.ok(comp.diferenciaValorHora < 0)

// 12. Costo empleador (SIS + AFC empleador + Mutual + Reforma)
const costo = calcularCostoEmpleador({
  sueldoBase: 1_000_000,
  incluirGratificacionArt50: false,
  contractType: "indefinido",
  ufValue: uf,
})
assert.equal(costo.sisPct, LABOR_PARAMS.sisEmpleadorPct)
assert.equal(costo.afcPct, LABOR_PARAMS.afcEmpleadorIndefinidoPct)
assert.equal(costo.mutualTotalPct, LABOR_PARAMS.mutualBasePct)
assert.equal(costo.reformaPct, LABOR_PARAMS.cotizacionEmpleadorReformaPct)
assert.equal(costo.costoTotalMensual, 1_000_000 + costo.totalAportesEmpleador)
assert.equal(costo.costoTotalAnual, costo.costoTotalMensual * 12)

// 13. Licencia médica (SIL SUSESO: <= 10 días con 3 días de carencia, >= 11 días sin carencia)
const licCorta = calcularLicenciaMedica({
  diasLicencia: 5,
  sueldoLiquidoMes1: 900_000,
  sueldoLiquidoMes2: 900_000,
  sueldoLiquidoMes3: 900_000,
})
assert.equal(licCorta.aplicaCarencia, true)
assert.equal(licCorta.diasCarencia, 3)
assert.equal(licCorta.diasPagados, 2)
assert.equal(licCorta.baseDiariaSubsidio, 30_000)
assert.equal(licCorta.subsidioEstimado, 60_000)

const licLarga = calcularLicenciaMedica({
  diasLicencia: 11,
  sueldoLiquidoMes1: 900_000,
  sueldoLiquidoMes2: 900_000,
  sueldoLiquidoMes3: 900_000,
})
assert.equal(licLarga.aplicaCarencia, false)
assert.equal(licLarga.diasCarencia, 0)
assert.equal(licLarga.diasPagados, 11)
assert.equal(licLarga.subsidioEstimado, 330_000)

// 14. Impuesto a aguinaldo y bonos
const aguinaldo = calcularImpuestoAguinaldoBonos({
  sueldoBrutoHabitual: 2_500_000,
  montoBonoAguinaldo: 400_000,
  afpId: "uno",
  healthSystem: "fonasa",
  contractType: "indefinido",
  ufValue: uf,
  utmValue: utm,
})
assert.ok(aguinaldo.liquidoAdicionalRecibido > 0 && aguinaldo.liquidoAdicionalRecibido < 400_000)
assert.ok(aguinaldo.impuestoAdicionalBono > 0)
assert.ok(aguinaldo.tasaRetencionTotalBonoPct > 0)

// 15. Reajuste IPC / UF / UTM
const reajuste = calcularReajusteSueldo({
  sueldoActual: 1_000_000,
  ipcAcumuladoPct: 4.5,
  ufValue: uf,
  utmValue: utm,
})
assert.equal(reajuste.sueldoReajustado, 1_045_000)
assert.equal(reajuste.diferenciaClp, 45_000)
assert.equal(reajuste.sueldoActualUf, Number((1_000_000 / uf).toFixed(2)))
assert.equal(reajuste.sueldoReajustadoUtm, Number((1_045_000 / utm).toFixed(2)))

console.log("calculators.ts: todas las pruebas de las 15 calculadoras pasan")

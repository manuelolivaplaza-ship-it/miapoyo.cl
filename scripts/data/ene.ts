/**
 * Estimaciones ENE (desocupación, ocupados por CIUO-08.CL 1 dígito, informalidad) por región,
 * con errores estándar por linealización de Taylor (dominio sobre diseño completo) y
 * clasificación de calidad según el estándar INE 2020 para encuestas de hogares.
 * Uso: npx tsx scripts/data/ene.ts
 */
import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parse } from "csv-parse";

const FILES = {
  current: { path: "data/raw/ine/ene-2026-09-aso.csv", label: "2026-08/2026-10" },
  previous: { path: "data/raw/ine/ene-2025-09-aso.csv", label: "2025-08/2025-10" },
};
const OUT = "data/official/generated/ene-estimates.json";

type Quality = "fiable" | "poco fiable" | "no fiable";

interface Survey {
  n: number;
  region: Int8Array;
  sexo: Int8Array;
  b1: Int16Array; // 0 si no ocupado / sin dato
  activ: Int8Array;
  informal: Uint8Array;
  searchMonths: Int16Array; // -1 si no aplica o NS/NR
  w: Float64Array;
  stratum: Int32Array;
  psu: Int32Array; // índice denso de (estrato, conglomerado)
  psuStratum: Int32Array;
  nPsu: number;
  nStrata: number;
  psuCount: Int32Array; // PSUs por estrato (diseño completo)
}

async function load(path: string): Promise<Survey> {
  const region: number[] = [], sexo: number[] = [], b1: number[] = [], activ: number[] = [], informal: number[] = [], searchMonths: number[] = [];
  const w: number[] = [], st: number[] = [], ps: number[] = [];
  const stMap = new Map<string, number>(), psMap = new Map<string, number>();
  const psuStratum: number[] = [];
  const parser = createReadStream(path).pipe(parse({ delimiter: ";", columns: true, relax_quotes: true }));
  for await (const r of parser) {
    const wt = parseFloat(String(r.fact_cal).replace(",", "."));
    if (!Number.isFinite(wt)) continue;
    const sk = String(r.estrato);
    let si = stMap.get(sk);
    if (si === undefined) { si = stMap.size; stMap.set(sk, si); }
    const pk = sk + "|" + String(r.conglomerado_correlativo ?? r.conglomerado);
    let pi = psMap.get(pk);
    if (pi === undefined) { pi = psMap.size; psMap.set(pk, pi); psuStratum.push(si); }
    region.push(Number(r.region));
    sexo.push(Number(r.sexo));
    const a = Number(r.activ);
    activ.push(a);
    b1.push(a === 1 && r.b1 !== "" ? Number(r.b1) : 0);
    informal.push(a === 1 && Number(r.ocup_form) === 2 ? 1 : 0);
    let sm = -1;
    if (a === 2) {
      const eAno = Number(r.e6_ano), eMes = Number(r.e6_mes);
      const sAno = Number(r.ano_encuesta), sMes = Number(r.mes_encuesta);
      if (eAno >= 1950 && eAno < 8888 && eMes >= 1 && eMes <= 12 && sAno >= 2020 && sMes >= 1 && sMes <= 12) {
        const diff = (sAno * 12 + sMes) - (eAno * 12 + eMes);
        if (diff >= 0 && diff <= 600) sm = diff;
      }
    }
    searchMonths.push(sm);
    w.push(wt); st.push(si); ps.push(pi);
  }
  const psuCount = new Int32Array(stMap.size);
  for (const s of psuStratum) psuCount[s]++;
  return {
    n: w.length, region: Int8Array.from(region), sexo: Int8Array.from(sexo), b1: Int16Array.from(b1), activ: Int8Array.from(activ),
    informal: Uint8Array.from(informal), searchMonths: Int16Array.from(searchMonths), w: Float64Array.from(w), stratum: Int32Array.from(st),
    psu: Int32Array.from(ps), psuStratum: Int32Array.from(psuStratum), nPsu: psMap.size,
    nStrata: stMap.size, psuCount,
  };
}

interface Est { value: number; se: number; rnp: number; gdl: number; }

/** Varianza de Taylor a partir de z por fila (ya ponderado). */
function varianceFromZ(s: Survey, z: Float64Array): number {
  const tot = new Float64Array(s.nPsu);
  for (let i = 0; i < s.n; i++) tot[s.psu[i]] += z[i];
  const sum = new Float64Array(s.nStrata);
  for (let p = 0; p < s.nPsu; p++) sum[s.psuStratum[p]] += tot[p];
  const ss = new Float64Array(s.nStrata);
  for (let p = 0; p < s.nPsu; p++) {
    const h = s.psuStratum[p];
    const d = tot[p] - sum[h] / s.psuCount[h];
    ss[h] += d * d;
  }
  let v = 0;
  for (let h = 0; h < s.nStrata; h++) {
    const n = s.psuCount[h];
    if (n > 1) v += (n / (n - 1)) * ss[h];
  }
  return v;
}

function gdlOf(s: Survey, rows: Uint8Array): number {
  const psus = new Set<number>(), strata = new Set<number>();
  for (let i = 0; i < s.n; i++) if (rows[i]) { psus.add(s.psu[i]); strata.add(s.stratum[i]); }
  return psus.size - strata.size;
}

/** Total ponderado de personas en `dom`. */
function total(s: Survey, dom: Uint8Array): Est {
  const z = new Float64Array(s.n);
  let t = 0, rnp = 0;
  for (let i = 0; i < s.n; i++) if (dom[i]) { z[i] = s.w[i]; t += z[i]; rnp++; }
  return { value: t, se: Math.sqrt(varianceFromZ(s, z)), rnp, gdl: gdlOf(s, dom) };
}

/** Razón y/x (y, x 0/1; y subconjunto de x). Devuelve proporción 0–1. */
function ratio(s: Survey, y: Uint8Array, x: Uint8Array): Est {
  let Y = 0, X = 0, rnp = 0;
  for (let i = 0; i < s.n; i++) if (x[i]) { X += s.w[i]; Y += s.w[i] * y[i]; rnp++; }
  const R = X > 0 ? Y / X : NaN;
  const z = new Float64Array(s.n);
  for (let i = 0; i < s.n; i++) if (x[i]) z[i] = (s.w[i] * (y[i] - R)) / X;
  return { value: R, se: Math.sqrt(varianceFromZ(s, z)), rnp, gdl: gdlOf(s, x) };
}

function qualityTotal(e: Est): Quality {
  if (e.rnp < 60 || e.gdl < 9 || !(e.value > 0)) return "no fiable";
  const cv = (e.se / e.value) * 100;
  return cv <= 15 ? "fiable" : cv <= 30 ? "poco fiable" : "no fiable";
}
function qualityProp(e: Est): Quality {
  if (e.rnp < 60 || e.gdl < 9 || !Number.isFinite(e.value)) return "no fiable";
  const p = e.value;
  const lim = p < 0.5 ? Math.cbrt(p * p) / 9 : Math.cbrt((1 - p) * (1 - p)) / 9;
  return e.se <= lim ? "fiable" : "poco fiable";
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const cvOf = (e: Est) => (e.value > 0 ? r1((e.se / e.value) * 100) : null);

type Reg = number | "nacional";
const REGIONS: Reg[] = ["nacional", ...Array.from({ length: 16 }, (_, i) => i + 1)];
const B1_GROUPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 999];

function bit(s: Survey, f: (i: number) => boolean): Uint8Array {
  const a = new Uint8Array(s.n);
  for (let i = 0; i < s.n; i++) a[i] = f(i) ? 1 : 0;
  return a;
}

const DURATION_BUCKETS = [
  { key: "lt3", label: "Menos de 3 meses", min: 0, max: 2 },
  { key: "3to6", label: "3 a 5 meses", min: 3, max: 5 },
  { key: "6to12", label: "6 a 11 meses", min: 6, max: 11 },
  { key: "12plus", label: "12 meses o más", min: 12, max: Infinity },
] as const;

function weightedMedianMonths(s: Survey, valid: Uint8Array): number | null {
  const pairs: [number, number][] = [];
  let totalW = 0;
  for (let i = 0; i < s.n; i++) {
    if (valid[i]) {
      pairs.push([s.searchMonths[i], s.w[i]]);
      totalW += s.w[i];
    }
  }
  if (pairs.length < 60 || totalW <= 0) return null;
  pairs.sort((a, b) => a[0] - b[0]);
  const half = totalW / 2;
  let acc = 0;
  for (const [m, wt] of pairs) {
    acc += wt;
    if (acc >= half) return m;
  }
  return pairs[pairs.length - 1][0];
}

interface DurationEst {
  n: number;
  gdl: number;
  medianMonths: number | null;
  buckets: { key: string; label: string; pct: number; se: number; n: number; gdl: number; quality: Quality }[];
}

interface Computed {
  unemp: Map<string, Est>;
  unempMen: Map<string, Est>;
  unempWomen: Map<string, Est>;
  duration: Map<Reg, DurationEst>;
  emp: Map<string, Est>;
  inf: Map<string, Est>;
}
const key = (b: number | null, reg: Reg) => `${b ?? "all"}|${reg}`;

function computeAll(s: Survey, withDuration = false): Computed {
  const unemp = new Map<string, Est>(), unempMen = new Map<string, Est>(), unempWomen = new Map<string, Est>();
  const duration = new Map<Reg, DurationEst>();
  const emp = new Map<string, Est>(), inf = new Map<string, Est>();
  const isDes = bit(s, (i) => s.activ[i] === 2);
  for (const reg of REGIONS) {
    const R = bit(s, (i) => reg === "nacional" || s.region[i] === reg);
    const ft = bit(s, (i) => R[i] === 1 && (s.activ[i] === 1 || s.activ[i] === 2));
    unemp.set(key(null, reg), ratio(s, isDes, ft));
    const ftMen = bit(s, (i) => ft[i] === 1 && s.sexo[i] === 1);
    const ftWomen = bit(s, (i) => ft[i] === 1 && s.sexo[i] === 2);
    unempMen.set(key(null, reg), ratio(s, isDes, ftMen));
    unempWomen.set(key(null, reg), ratio(s, isDes, ftWomen));

    if (withDuration) {
      const durValid = bit(s, (i) => R[i] === 1 && s.activ[i] === 2 && s.searchMonths[i] >= 0);
      const durGdl = gdlOf(s, durValid);
      let durN = 0;
      for (let i = 0; i < s.n; i++) if (durValid[i]) durN++;
      const buckets = DURATION_BUCKETS.map((b) => {
        const inB = bit(s, (i) => durValid[i] === 1 && s.searchMonths[i] >= b.min && s.searchMonths[i] <= b.max);
        const est = ratio(s, inB, durValid);
        return {
          key: b.key,
          label: b.label,
          pct: Number.isFinite(est.value) ? r1(est.value * 100) : 0,
          se: Number.isFinite(est.se) ? r4(est.se * 100) : 0,
          n: est.rnp,
          gdl: est.gdl,
          quality: qualityProp(est),
        };
      });
      duration.set(reg, {
        n: durN,
        gdl: durGdl,
        medianMonths: durN >= 60 && durGdl >= 9 ? weightedMedianMonths(s, durValid) : null,
        buckets,
      });
    }

    const oc = bit(s, (i) => R[i] === 1 && s.activ[i] === 1);
    inf.set(key(null, reg), ratio(s, s.informal, oc));
    for (const g of B1_GROUPS) {
      const dom = bit(s, (i) => R[i] === 1 && s.b1[i] === g);
      emp.set(key(g, reg), total(s, dom));
      inf.set(key(g, reg), ratio(s, s.informal, dom));
    }
  }
  return { unemp, unempMen, unempWomen, duration, emp, inf };
}

async function main() {
  const t0 = Date.now();
  const cur = await load(FILES.current.path);
  const prev = await load(FILES.previous.path);
  console.log(`Filas: ${cur.n} (2026), ${prev.n} (2025); PSU ${cur.nPsu}, estratos ${cur.nStrata}`);
  const C = computeAll(cur, true), P = computeAll(prev, false);

  const rateRow = (e: Est, p: Est | undefined) => ({
    rate: r1(e.value * 100), rateExact: r4(e.value * 100), se: r4(e.se * 100), cv: cvOf(e),
    rnp: e.rnp, gdl: e.gdl, quality: qualityProp(e),
    yearChangePp: p && Number.isFinite(p.value) ? r1((e.value - p.value) * 100) : null,
  });

  const sexRow = (e: Est, p: Est | undefined) => ({
    rate: r1(e.value * 100),
    se: r4(e.se * 100),
    n: e.rnp,
    gdl: e.gdl,
    quality: qualityProp(e),
    yearChangePp: p && Number.isFinite(p.value) ? r1((e.value - p.value) * 100) : null,
  });

  const unemployment = REGIONS.map((reg) => ({
    region: reg,
    period: FILES.current.label,
    ...rateRow(C.unemp.get(key(null, reg))!, P.unemp.get(key(null, reg))),
    bySex: {
      men: sexRow(C.unempMen.get(key(null, reg))!, P.unempMen.get(key(null, reg))),
      women: sexRow(C.unempWomen.get(key(null, reg))!, P.unempWomen.get(key(null, reg))),
    },
    searchDuration: C.duration.get(reg) ?? null,
  }));
  const informality = REGIONS.map((reg) => ({
    region: reg, period: FILES.current.label, ...rateRow(C.inf.get(key(null, reg))!, P.inf.get(key(null, reg))),
  }));
  const informalityByCiuo: unknown[] = [];
  const employed: unknown[] = [];
  const counts = {
    emp: { fiable: 0, "poco fiable": 0, "no fiable": 0 },
    inf: { fiable: 0, "poco fiable": 0, "no fiable": 0 },
  };
  for (const g of B1_GROUPS)
    for (const reg of REGIONS) {
      const k = key(g, reg);
      const e = C.emp.get(k)!, p = P.emp.get(k), i = C.inf.get(k)!, ip = P.inf.get(k);
      const q = qualityTotal(e), iq = qualityProp(i);
      if (reg !== "nacional") { counts.emp[q]++; counts.inf[iq]++; }
      employed.push({
        ciuo1: String(g), region: reg, period: FILES.current.label, value: Math.round(e.value),
        se: Math.round(e.se), cv: cvOf(e), rnp: e.rnp, gdl: e.gdl, quality: q,
        yearChange: p ? Math.round(e.value - p.value) : null,
        yearChangePct: p && p.value > 0 ? r1(((e.value - p.value) / p.value) * 100) : null,
        informalityRate: r1(i.value * 100), informalitySe: r4(i.se * 100), informalityQuality: iq,
      });
      informalityByCiuo.push({ ciuo1: String(g), region: reg, period: FILES.current.label, ...rateRow(i, ip) });
    }

  const out = {
    source: "INE, Encuesta Nacional de Empleo, bases trimestrales",
    generatedAt: new Date().toISOString(),
    periods: { current: FILES.current.label, previous: FILES.previous.label },
    unemployment, employed, informality, informalityByCiuo,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1));

  console.log("\nRegión | desocupación | se | rnp | gdl | calidad | var pp");
  for (const u of unemployment)
    console.log(`${String(u.region).padEnd(9)} ${u.rate.toFixed(1)}  se=${u.se.toFixed(2)} rnp=${u.rnp} gdl=${u.gdl} ${u.quality} ${u.yearChangePp}`);
  const chk = (n: string, got: number, exp: number) =>
    console.log(`${n}: ${got} esperado ${exp} -> ${got === exp ? "OK" : "FALLA"}`);
  chk("Desocupación nacional", unemployment[0].rate, 10.0);
  chk("Desocupación RM", unemployment.find((u) => u.region === 13)!.rate, 10.5);
  chk("Informalidad nacional", informality[0].rate, 27.0);
  console.log("Calidad ocupados b1xregión:", counts.emp, "informalidad b1xregión:", counts.inf);
  console.log(`Tiempo: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
main();

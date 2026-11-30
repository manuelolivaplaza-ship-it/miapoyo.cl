/**
 * Estimaciones de ingreso (ing_t_p) ESI 2025 replicando el método oficial del INE.
 * Uso: npx tsx scripts/data/esi.ts
 *
 * - Media: razón ponderada, error estándar por linealización de Taylor (dominio sobre diseño completo).
 * - Percentiles: regla de interpolación INE (orden por ing_t_p, empates por id_mediana).
 * - SE de percentiles: bootstrap Rao-Wu reescalado ("subbootstrap"), 1000 réplicas.
 *   No se puede reproducir el RNG de R; se usa mulberry32 con semilla fija.
 */
import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parse } from "csv-parse";

const INPUT = "data/raw/ine/esi_2025_personas.csv";
const OUTPUT = "data/official/generated/esi-2025-estimates.json";
const R = 1000;
const SEED = 1843;
const PROBS = [0.1, 0.25, 0.5, 0.75, 0.9] as const;
const QNAMES = ["p10", "p25", "p50", "p75", "p90"] as const;

type Quality = "fiable" | "poco fiable" | "no fiable";
interface Est { value: number | null; se: number | null; cv: number | null; quality: Quality }

interface Row {
  y: number; w: number; psu: number; stratum: number; idm: number; b1: number; region: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const num = (s: string | undefined): number => {
  if (s === undefined || s === "" || s === "NA") return NaN;
  return Number(s);
};

// ---------- lectura ----------
async function load() {
  const psuIndex = new Map<string, number>(); // "estrato|conglomerado" -> índice
  const psuStratum: number[] = [];
  const rows: Row[] = [];
  let total = 0;
  let missing = 0;
  const parser = createReadStream(INPUT).pipe(parse({ columns: true, relax_quotes: true }));
  for await (const r of parser as AsyncIterable<Record<string, string>>) {
    total++;
    // El diseño completo (todas las filas) define estratos y UPM
    const stratum = num(r.estrato);
    const key = `${stratum}|${r.conglomerado_correlativo}`;
    let idx = psuIndex.get(key);
    if (idx === undefined) {
      idx = psuIndex.size;
      psuIndex.set(key, idx);
      psuStratum.push(stratum);
    }
    if (num(r.ocup_ref) !== 1) continue;
    const y = num(r.ing_t_p);
    const w = num(r.fact_cal_esi);
    if (!Number.isFinite(y) || !Number.isFinite(w)) { missing++; continue; }
    rows.push({ y, w, psu: idx, stratum, idm: num(r.id_mediana), b1: num(r.b1), region: num(r.region) });
  }
  return { rows, psuStratum, total, missing };
}

function groupByStratum(psuStratum: number[]): number[][] {
  const strata = new Map<number, number[]>();
  psuStratum.forEach((s, i) => {
    const a = strata.get(s);
    if (a) a.push(i); else strata.set(s, [i]);
  });
  return [...strata.values()];
}

// ---------- dominios ----------
interface Domain {
  ciuo1: string; region: number | "nacional";
  y: Float64Array; w: Float64Array; psu: Int32Array;
  rnp: number; gdl: number; population: number;
}

function makeDomain(ciuo1: string, region: number | "nacional", rows: Row[]): Domain | null {
  if (rows.length === 0) return null;
  // Orden INE: id_mediana, luego sort estable por y (empates conservan id_mediana)
  const s = [...rows].sort((a, b) => a.idm - b.idm).sort((a, b) => a.y - b.y);
  const psus = new Set(s.map((r) => r.psu));
  const strata = new Set(s.map((r) => r.stratum));
  let pop = 0;
  for (const r of s) pop += r.w;
  return {
    ciuo1, region,
    y: Float64Array.from(s, (r) => r.y),
    w: Float64Array.from(s, (r) => r.w),
    psu: Int32Array.from(s, (r) => r.psu),
    rnp: s.length, gdl: psus.size - strata.size, population: pop,
  };
}

// ---------- estimadores ----------
/** Los 5 percentiles con la regla de interpolación INE, en un solo pase (y ya viene ordenado). */
function quantiles(d: Domain, mult: Float64Array | null, out: Float64Array): void {
  const n = d.y.length;
  const ww = new Float64Array(n);
  const yy = new Float64Array(n);
  const cum = new Float64Array(n);
  let m = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const wi = mult ? d.w[i] * mult[d.psu[i]] : d.w[i];
    if (wi === 0) continue;
    c += wi; yy[m] = d.y[i]; ww[m] = wi; cum[m] = c; m++;
  }
  if (m === 0) { out.fill(NaN); return; }
  if (m === 1) { out.fill(yy[0]); return; }
  let k = 0;
  for (let q = 0; q < PROBS.length; q++) {
    const p = PROBS[q];
    // pk[j] = (cum[j] - ww[j]/2) / c es creciente; k = primer índice con pk >= p
    while (k < m && (cum[k] - ww[k] / 2) / c < p) k++;
    if (k === 0) out[q] = yy[0];
    else if (k === m) out[q] = yy[m - 1];
    else {
      const p0 = (cum[k - 1] - ww[k - 1] / 2) / c;
      const p1 = (cum[k] - ww[k] / 2) / c;
      out[q] = p1 === p0 ? yy[k] : yy[k - 1] + ((p - p0) / (p1 - p0)) * (yy[k] - yy[k - 1]);
    }
  }
}

/** Media y SE por linealización de Taylor, estratos/UPM del diseño completo. */
function meanTaylor(d: Domain, strataPsus: number[][], nPsu: number): { mean: number; se: number } {
  let sw = 0, swy = 0;
  for (let i = 0; i < d.y.length; i++) { sw += d.w[i]; swy += d.w[i] * d.y[i]; }
  const mean = swy / sw;
  const tot = new Float64Array(nPsu);
  for (let i = 0; i < d.y.length; i++) tot[d.psu[i]] += (d.w[i] * (d.y[i] - mean)) / sw;
  let v = 0;
  for (const ps of strataPsus) {
    const nh = ps.length;
    if (nh < 2) continue; // lonely.psu = remove
    let zbar = 0;
    for (const p of ps) zbar += tot[p];
    zbar /= nh;
    let ss = 0;
    for (const p of ps) ss += (tot[p] - zbar) ** 2;
    v += (nh / (nh - 1)) * ss;
  }
  return { mean, se: Math.sqrt(v) };
}

function classify(value: number, se: number, rnp: number, gdl: number): Est {
  const cv = value !== 0 && Number.isFinite(value) ? (se / Math.abs(value)) * 100 : NaN;
  let quality: Quality;
  if (rnp < 60 || gdl < 9 || !Number.isFinite(cv)) quality = "no fiable";
  else if (cv <= 15) quality = "fiable";
  else if (cv <= 30) quality = "poco fiable";
  else quality = "no fiable";
  const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null);
  return { value: Number.isFinite(value) ? Math.round(value) : null, se: r2(se), cv: r2(cv), quality };
}

// ---------- principal ----------
async function main() {
  const t0 = Date.now();
  const { rows, psuStratum, total, missing } = await load();
  console.log(`Filas leídas: ${total}; ocup_ref==1 con datos: ${rows.length}; sin ing_t_p/fact: ${missing}`);
  const strataPsus = groupByStratum(psuStratum);
  const nPsu = psuStratum.length;
  console.log(`Diseño: ${strataPsus.length} estratos, ${nPsu} UPM, estratos con 1 UPM: ${strataPsus.filter((s) => s.length < 2).length}`);

  const domains: Domain[] = [];
  const add = (c: string, rg: number | "nacional", f: (r: Row) => boolean) => {
    const d = makeDomain(c, rg, rows.filter(f));
    if (d) domains.push(d);
  };
  const regions = Array.from({ length: 16 }, (_, i) => i + 1);
  const groups = Array.from({ length: 10 }, (_, i) => i + 1);
  add("total", "nacional", () => true);
  for (const g of groups) add(String(g), "nacional", (r) => r.b1 === g);
  for (const rg of regions) add("total", rg, (r) => r.region === rg);
  for (const g of groups) for (const rg of regions) add(String(g), rg, (r) => r.b1 === g && r.region === rg);

  // Bootstrap Rao-Wu: n_h-1 UPM con reposición por estrato; estratos con 1 UPM no varían
  const rand = mulberry32(SEED);
  const theta = domains.map(() => PROBS.map(() => new Float64Array(R)));
  const mult = new Float64Array(nPsu);
  const tmp = new Float64Array(PROBS.length);
  for (let r = 0; r < R; r++) {
    mult.fill(1);
    for (const ps of strataPsus) {
      const nh = ps.length;
      if (nh < 2) continue;
      for (const p of ps) mult[p] = 0;
      for (let j = 0; j < nh - 1; j++) mult[ps[Math.floor(rand() * nh)]] += 1;
      const f = nh / (nh - 1);
      for (const p of ps) mult[p] *= f;
    }
    for (let k = 0; k < domains.length; k++) {
      quantiles(domains[k], mult, tmp);
      for (let q = 0; q < PROBS.length; q++) theta[k][q][r] = tmp[q];
    }
  }

  const estimates = domains.map((d, k) => {
    const { mean, se } = meanTaylor(d, strataPsus, nPsu);
    const qv = new Float64Array(PROBS.length);
    quantiles(d, null, qv);
    const e: Record<string, unknown> = {
      ciuo1: d.ciuo1, region: d.region, rnp: d.rnp, gdl: d.gdl, population: Math.round(d.population),
      mean: classify(mean, se, d.rnp, d.gdl),
    };
    QNAMES.forEach((name, q) => {
      const t = theta[k][q];
      let m = 0;
      for (const x of t) m += x;
      m /= R;
      let ss = 0;
      for (const x of t) ss += (x - m) ** 2;
      e[name] = classify(qv[q], Math.sqrt(ss / (R - 1)), d.rnp, d.gdl);
    });
    return { raw: { mean, se }, e };
  });

  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, JSON.stringify({
    source: "INE, ESI 2025, base de personas (esi_2025_personas.csv)",
    referencePeriod: "2025-OND",
    generatedAt: new Date().toISOString(),
    method: {
      population: "ocup_ref == 1; estimación de dominio sobre el diseño completo",
      variable: "ing_t_p, ingreso líquido mensual de la ocupación principal, pesos nominales del mes de referencia",
      weights: "fact_cal_esi; estrato; conglomerado_correlativo; lonely.psu = remove",
      mean: "media ponderada; SE por linealización de Taylor",
      quantiles: "interpolación INE (pk = (cumw - w/2)/sum(w), approx lineal, rule=2), empates por id_mediana",
      quantileSE: `subbootstrap Rao-Wu, ${R} réplicas, PRNG mulberry32 semilla ${SEED} (no reproduce el RNG de R)`,
      quality: "rnp < 60 o gdl < 9: no fiable; cv <= 15 fiable; <= 30 poco fiable; > 30 no fiable",
    },
    estimates: estimates.map((x) => x.e),
  }, null, 1));

  // ---------- validación contra el manual INE ----------
  const find = (c: string, rg: number | "nacional") => {
    const i = domains.findIndex((d) => d.ciuo1 === c && d.region === rg);
    return { d: domains[i], x: estimates[i] };
  };
  const f2 = (x: number) => x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ref: [number | "nacional", number, number, number, number][] = [
    ["nacional", 962944.7, 11502.91, 0, 0],
    [1, 884864, 43863.27, 983, 96], [2, 1196754, 69810.96, 1596, 157], [5, 869610, 19619.01, 5013, 578],
    [13, 1102043, 22369.04, 7824, 1003], [16, 763668, 29267.45, 1616, 238],
  ];
  console.log("\nValidación (media, se, rnp, gdl) vs manual INE");
  for (const [rg, m, s, rnp, gdl] of ref) {
    const { d, x } = find("total", rg);
    const ok = Math.abs(x.raw.mean - m) < 1 && Math.abs(x.raw.se / s - 1) < 0.005 &&
      (rg === "nacional" || (d.rnp === rnp && d.gdl === gdl));
    console.log(`${String(rg).padEnd(9)} mean ${f2(x.raw.mean)} (INE ${f2(m)})  se ${f2(x.raw.se)} (INE ${f2(s)}, ${((x.raw.se / s - 1) * 100).toFixed(3)}%)  rnp ${d.rnp} (${rnp || "-"})  gdl ${d.gdl} (${gdl || "-"})  ${ok ? "OK" : "FALLA"}`);
  }
  const med = find("total", "nacional").x.e.p50 as Est;
  console.log(`Mediana nacional ${med.value} (INE 680,000); se bootstrap ${med.se} (INE 10,063.90)`);

  const counts: Record<Quality, number> = { fiable: 0, "poco fiable": 0, "no fiable": 0 };
  let cross = 0;
  for (const { e } of estimates) {
    if (e.ciuo1 !== "total" && e.region !== "nacional") { cross++; counts[(e.p50 as Est).quality]++; }
  }
  console.log(`\nDominios: ${estimates.length} (b1 x región: ${cross}); p50 b1 x región:`, counts);
  console.log(`Tiempo: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

main().catch((e) => { console.error(e); process.exit(1); });

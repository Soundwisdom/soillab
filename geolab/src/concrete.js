/* GeoLab concrete: mix design, cube tests and conformity. No DOM; used by the page and the tests.
     Specification: GHA Standard Specification for Road and Bridge Works (2007): Table 18.3 classes of concrete (maximum
               w/c for moderate (A) and severe (B) exposure, minimum cement content), Table 18.4 nominal prescribed mixes,
               Table 18.5 consistence tolerances, cl. 18.5.3 trial mixes (mean of 9 ≥ fck + 4, none below fck − 4),
               cl. 2.10.1(v) target mean fcm = fck + 12 (or about twice the standard deviation, 6–12), cl. 2.10.2 sampling
               (one sample per 50 m³, three times as often until compliance is shown; 2 specimens at 7 days, 4 at 28),
               cl. 2.10.2(b)(iv) results to 0.5 N/mm², specimens disregarded where the range exceeds 15% of the mean,
               Table 2.4 conformity (BS EN 206): initial production mean of 3 ≥ fck + 4, continuous (15+ results)
               mean ≥ fck + 1.48 σ, any result ≥ fck − 4; Table 2.5 minimum current margins; cl. 2.10.3 non-compliance;
               Table 2.10 minimum sample sizes per lot.
     Tests:    BS EN 12390-3 compressive strength f = F / Ac; BS EN 12390-7 density; BS EN 12350-2 slump, slump classes
               S1–S5 of BS EN 206.
     Mix design: the DoE method (Teychenné, Franklin and Erntroy, BRE 1997 "Design of normal concrete mixes"):
               Table 2 approximate strengths at w/c 0.5, Table 3 free-water contents, coarse aggregate split by size,
               cement content = W / (w/c) within the Table 18.3 limits, aggregate by absolute volume (in place of the
               wet density chart, Figure 5), fine aggregate proportion entered (Figure 6). The w/c for the target strength
               is estimated from Table 2 with the Figure 4 curves approximated as f = f0.5 · e^(−2.6 (w/c − 0.5));
               read Figure 4 (or use trial-mix results) and enter the w/c for design. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const sdev = (a) => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const half = (v) => Math.round(v * 2) / 2;

  /* ---------- GHA tables ---------- */
  const CLASSES = {
    'C20/25': { cyl: 20, cube: 25, wcA: 0.7, wcB: 0.65, cmin: 260 }, 'C25/30': { cyl: 25, cube: 30, wcA: 0.6, wcB: 0.55, cmin: 280 },
    'C30/37': { cyl: 30, cube: 37, wcA: 0.55, wcB: 0.5, cmin: 300 }, 'C35/45': { cyl: 35, cube: 45, wcA: 0.5, wcB: 0.45, cmin: 320 },
    'C40/50': { cyl: 40, cube: 50, wcA: 0.45, wcB: 0.4, cmin: 340 }, 'C45/55': { cyl: 45, cube: 55, wcA: 0.45, wcB: 0.4, cmin: 360 },
    'C50/60': { cyl: 50, cube: 60, wcA: 0.45, wcB: 0.4, cmin: 360 },
  };
  const NS = { 'NS 10': { mix: '1:4:8', cement: 50, agg: 0.41, water: 46, wc: 0.92, f: 10 }, 'NS 15': { mix: '1:3:6', cement: 50, agg: 0.31, water: 35.5, wc: 0.71, f: 15 }, 'NS 20': { mix: '1:2:4', cement: 50, agg: 0.21, water: 28.5, wc: 0.57, f: 20 } };
  const slumpTol = (t) => (t === null ? null : t <= 40 ? 10 : t <= 90 ? 20 : 30); // Table 18.5
  const SLUMP_CLASSES = [['S1', 10, 40], ['S2', 50, 90], ['S3', 100, 150], ['S4', 160, 210], ['S5', 220, Infinity]];
  const slumpClass = (s) => (s === null ? null : (SLUMP_CLASSES.find((c) => s >= c[1] - 5 && s <= c[2] + 5) || [s < 10 ? 'below S1' : '—'])[0]);
  const MARGINS = { 10: [3.3, 1.7], 15: [5.0, 2.5], 20: [7.5, 3.8] }; // Table 2.5 after 20 / 50 batches
  const currentMargin = (fck, batches) => { const r = MARGINS[fck >= 20 ? 20 : fck >= 15 ? 15 : 10]; return batches >= 50 ? r[1] : batches >= 20 ? r[0] : null; };
  const LOT = [[20, 4], [40, 6], [70, 9], [100, 12], [150, 14], [Infinity, 16]]; // Table 2.10
  const lotSamples = (v) => (v === null ? null : LOT.find((r) => v <= r[0] + 1e-9)[1]);

  /* ---------- DoE tables ---------- */
  const DOE_T2 = { opc: { uncrushed: { 3: 22, 7: 30, 28: 42, 91: 49 }, crushed: { 3: 27, 7: 36, 28: 49, 91: 56 } }, rhpc: { uncrushed: { 3: 29, 7: 37, 28: 48, 91: 54 }, crushed: { 3: 34, 7: 43, 28: 55, 91: 61 } } };
  const SLUMP_BANDS = { s1: '0–10 mm (Vebe over 12 s)', s2: '10–30 mm (Vebe 6–12 s)', s3: '30–60 mm (Vebe 3–6 s)', s4: '60–180 mm (Vebe 0–3 s)' };
  const DOE_T3 = { 10: { uncrushed: [150, 180, 205, 225], crushed: [180, 205, 230, 250] }, 20: { uncrushed: [135, 160, 180, 195], crushed: [170, 190, 210, 225] }, 40: { uncrushed: [115, 140, 160, 175], crushed: [155, 175, 190, 205] } };
  const bandOf = (s) => (s <= 10 ? 0 : s <= 30 ? 1 : s <= 60 ? 2 : 3);
  const SPLIT = { 10: [[10, 1]], 20: [[10, 1 / 3], [20, 2 / 3]], 40: [[10, 1 / 5.5], [20, 1.5 / 5.5], [40, 3 / 5.5]] };
  const wcFor = (target, f05) => 0.5 + Math.log(f05 / target) / 2.6;
  const strengthAt = (wc, f05) => f05 * Math.exp(-2.6 * (wc - 0.5));

  /* ---------- specimens and samples ---------- */
  /* sp: { shape 'cube'|'cyl', a (cube side or cylinder diameter, mm), h (cylinder height), l, w (measured cube faces), mass (g), load (kN) } */
  function specimen(sp, def) {
    def = def || {}; const shape = sp.shape || def.shape || 'cube', a = num(sp.a) ?? num(def.a) ?? 150;
    const l = num(sp.l) ?? a, w = num(sp.w) ?? a, h = num(sp.h) ?? (shape === 'cyl' ? num(def.h) ?? 2 * a : a);
    const A = shape === 'cyl' ? (Math.PI * a * a) / 4 : l * w, V = A * h, F = num(sp.load), m = num(sp.mass);
    return { ok: F !== null, A, V, f: F !== null ? (F * 1000) / A : null, density: m !== null ? (m / 1000) / (V / 1e9) : null };
  }
  /* sample: { id, date, element, volume (m³), slump (mm), specimens: [{ age, mass, load, l, w, h }] } -> results by age */
  function sample(s, def) {
    const byAge = {}, w = [];
    (s.specimens || []).forEach((x) => { const age = num(x.age) ?? 28, r = specimen(x, def); if (!r.ok) return; (byAge[age] = byAge[age] || []).push(r); });
    const ages = Object.keys(byAge).map(Number).sort((a, b) => a - b).map((age) => {
      const fs = byAge[age].map((r) => r.f), m = mean(fs), range = Math.max(...fs) - Math.min(...fs), wide = fs.length > 1 && range > 0.15 * m;
      if (wide) w.push(`${age}-day specimens range ${range.toFixed(1)} N/mm² is over 15% of the mean: disregard them unless an investigation justifies an individual value (cl. 2.10.2(b)(iv)).`);
      const ds = byAge[age].map((r) => r.density).filter((v) => v !== null);
      return { age, n: fs.length, fs, f: half(m), fRaw: m, range, wide, density: ds.length ? mean(ds) : null };
    });
    return { id: s.id || '', ages, f28: (ages.find((a) => a.age === 28) || {}).f ?? null, f7: (ages.find((a) => a.age === 7) || {}).f ?? null, wide28: !!(ages.find((a) => a.age === 28) || {}).wide, slump: num(s.slump), volume: num(s.volume), warnings: w };
  }

  /* ---------- conformity, Table 2.4 and cl. 2.10.3 ---------- */
  function conformity(results, fck, opts) {
    opts = opts || {}; const R = results.filter((r) => r.f !== null && !r.excluded);
    if (!(fck > 0)) return { ok: false, warnings: ['Choose the concrete class.'] };
    if (!R.length) return { ok: false, warnings: ['Enter the 28-day cube results.'] };
    const fs = R.map((r) => r.f), n = fs.length, sigma = n >= 15 ? sdev(fs) : null, cont = n > 15 || (n === 15 && opts.continuous);
    const meanReq = cont ? fck + 1.48 * sigma : fck + 4, indReq = fck - 4;
    const rows = R.map((r, i) => {
      const g = i >= 2 ? R.slice(i - 2, i + 1) : null, gm = g ? mean(g.map((x) => x.f)) : null, low = g ? g.filter((x) => x.f < indReq - 1e-9).length : null;
      return { ...r, i, indOk: r.f >= indReq - 1e-9, gm, gOk: g ? gm >= meanReq - 1e-9 && low <= 1 : null, low };
    });
    // non-compliant batches (cl. 2.10.3): a single low result in a group whose mean passes -> that batch; more than one low, or a low mean -> every batch in the group
    const bad = new Set();
    rows.forEach((r, i) => { if (!r.indOk) bad.add(i); if (r.gOk === false) [i - 2, i - 1, i].forEach((k) => bad.add(k)); });
    const m = mean(fs);
    return { ok: true, n, fck, mode: cont ? 'continuous' : 'initial', sigma, sigmaAll: sdev(fs), mean: m, min: Math.min(...fs), meanReq, indReq, rows, bad: [...bad].map((i) => rows[i].id), pass: bad.size === 0,
      groupsOk: rows.filter((r) => r.gOk !== null).every((r) => r.gOk), warnings: n < 3 ? ['Fewer than three results: the mean of three consecutive results cannot be checked yet.'] : [] };
  }
  /* trial mix acceptance, cl. 18.5.3: mean of the 9 28-day results ≥ fck + 4, none below fck − 4 */
  function trialMix(fs, fck) {
    const v = fs.filter((x) => x !== null); if (!v.length || !(fck > 0)) return null;
    const m = mean(v); return { n: v.length, mean: m, min: Math.min(...v), ok: m >= fck + 4 - 1e-9 && Math.min(...v) >= fck - 4 - 1e-9, enough: v.length >= 9 };
  }

  /* ---------- DoE mix design ---------- */
  function mixDesign(inp) {
    inp = inp || {}; const w = [];
    const C = CLASSES[inp.cls]; if (!C) return { ok: false, warnings: ['Choose the concrete class (GHA Table 18.3).'] };
    const fck = C.cube, exp = inp.exposure === 'B' ? 'B' : 'A';
    const s = num(inp.sd), k = num(inp.k) ?? 1.64;
    const margin = inp.margin === 'ks' && s !== null ? Math.max(k * s, 4) : inp.margin === 'entered' && num(inp.M) !== null ? num(inp.M) : 12;
    const target = fck + margin;
    const cem = inp.cement === 'rhpc' ? 'rhpc' : 'opc', ca = inp.coarse === 'uncrushed' ? 'uncrushed' : 'crushed', fa = inp.fine === 'crushed' ? 'crushed' : 'uncrushed';
    const f05 = DOE_T2[cem][ca][28];
    const wcEst = wcFor(target, f05), wcIn = num(inp.wc), wcMax = exp === 'B' ? C.wcB : C.wcA;
    let wc = wcIn ?? wcEst; const limited = wc > wcMax; if (limited) wc = wcMax;
    const size = [10, 20, 40].includes(num(inp.size)) ? num(inp.size) : 20, slump = num(inp.slump) ?? 75, b = bandOf(slump);
    const Wf = DOE_T3[size][fa][b], Wc = DOE_T3[size][ca][b], W = num(inp.W) ?? (fa === ca ? Wc : (2 / 3) * Wf + (1 / 3) * Wc);
    let Cm = W / wc; const cminHit = Cm < C.cmin; if (cminHit) Cm = C.cmin;
    if (Cm > 550) w.push(`Cement content ${Cm.toFixed(0)} kg/m³ is over 550 kg/m³: use a plasticiser to reduce the water, or a higher cement strength class.`);
    const wcUsed = W / Cm, rdA = num(inp.rd) ?? 2.65, rdC = num(inp.rdc) ?? 3.15, air = num(inp.air) ?? 1;
    const Vagg = 1000 - W - Cm / rdC - 10 * air, A = Vagg * rdA, D = W + Cm + A; // litres per m³; masses kg/m³
    const p = num(inp.fines) ?? 35, fine = (A * p) / 100, coarse = A - fine;
    const split = SPLIT[size].map(([d, r]) => ({ d, mass: coarse * r }));
    if (num(inp.fines) === null) w.push('Fine aggregate proportion taken as 35%: read it from DoE Figure 6 for the grading of the sand (percentage passing 600 µm), maximum size, slump and w/c.');
    if (wcIn === null) w.push(`Free w/c ${wcEst.toFixed(2)} estimated from DoE Table 2 (${f05} N/mm² at w/c 0.5) with the Figure 4 curves approximated: read Figure 4 or use trial mixes, and enter the w/c.`);
    if (limited) w.push(`The w/c for the target strength (${(wcIn ?? wcEst).toFixed(2)}) is above the Table 18.3 maximum ${wcMax} for exposure ${exp}: the maximum governs.`);
    if (cminHit) w.push(`Cement content raised to the Table 18.3 minimum ${C.cmin} kg/m³; the free w/c becomes ${wcUsed.toFixed(2)}.`);
    return { ok: true, cls: inp.cls, C, fck, exp, margin, marginFrom: inp.margin === 'ks' && s !== null ? `k s = ${k} × ${s}` : inp.margin === 'entered' && num(inp.M) !== null ? 'entered' : 'GHA cl. 2.10.1(v)', target, cem, ca, fa, f05, wcEst, wc: wcUsed, wcMax, limited, size, slump, band: b, W, Cm, cminHit, A, fine, coarse, split, D, rdA, air, p,
      f7est: (DOE_T2[cem][ca][7] / DOE_T2[cem][ca][28]), warnings: w };
  }
  /* trial batch for a volume (m³), with aggregate moisture (%) and absorption (%) corrections */
  function batch(d, vol, mo) {
    mo = mo || {}; const V = num(vol) ?? 0.05;
    /* SSD mass -> mass to weigh at moisture mc and the free water it brings (mc and absorption ab by dry mass, %) */
    const corr = (ssd, mc, ab) => { const m = num(mc), a = num(ab); if (m === null || a === null) return { mass: ssd, water: 0 }; const dry = ssd / (1 + a / 100); return { mass: dry * (1 + m / 100), water: (dry * (m - a)) / 100 }; };
    const fi = corr(d.fine * V, mo.fineMc, mo.fineAbs), co = d.split.map((x) => ({ d: x.d, ...corr(x.mass * V, mo.coarseMc, mo.coarseAbs) }));
    const water = d.W * V - fi.water - co.reduce((s, x) => s + x.water, 0);
    return { V, cement: d.Cm * V, water, fine: fi.mass, coarse: co };
  }

  /* ---------- example (made up): C25/30 bridge deck pours ---------- */
  function example() {
    const cubes = (age, loads) => loads.map((L, k) => ({ age: String(age), mass: String(8020 + 15 * k), load: String(L), l: '', w: '', h: '' }));
    const S = [[8, 590, 575, [852, 866, 840, 858]], [9, 572, 560, [838, 826, 846, 832]], [10, 601, 588, [880, 869, 893, 875]], [11, 520, 509, [712, 700, 724, 706]], [12, 585, 594, [862, 874, 851, 866]], [13, 566, 579, [843, 830, 856, 848]]];
    return { cls: 'C25/30', exposure: 'A', margin: 'gha', sd: '', k: '1.64', M: '', cement: 'opc', coarse: 'crushed', fine: 'uncrushed', size: '20', slump: '75', wc: '', W: '', rd: '2.65', rdc: '3.15', air: '1', fines: '38',
      vol: '0.05', fineMc: '4.0', fineAbs: '1.0', coarseMc: '1.0', coarseAbs: '0.8', basis: 'cube', shape: 'cube', a: '150', element: 'Bridge deck, km 4+650', target: '75', lotVol: '',
      samples: S.map(([d, l7a, l7b, l28], i) => ({ id: `CC-${String(i + 1).padStart(2, '0')}`, date: `${String(d).padStart(2, '0')}/11/2026`, element: i < 3 ? 'Deck slab, span 1' : 'Deck slab, span 2', volume: '45', slump: String([70, 80, 65, 95, 75, 60][i]), specimens: [...cubes(7, [l7a, l7b]), ...cubes(28, l28)] })) };
  }

  const api = { CLASSES, NS, slumpTol, SLUMP_CLASSES, slumpClass, MARGINS, currentMargin, LOT, lotSamples, DOE_T2, SLUMP_BANDS, DOE_T3, SPLIT, wcFor, strengthAt, specimen, sample, conformity, trialMix, mixDesign, batch, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoConcrete = api;
})(typeof window !== 'undefined' ? window : globalThis);

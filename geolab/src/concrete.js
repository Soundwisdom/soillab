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
               cement content = W / (w/c) within the Table 18.3 limits; Figure 3 standard deviation (line A for fewer
               than 20 results, line B the minimum otherwise); Figure 4 strength against free w/c, digitised from the
               booklet (ten curves, interpolated on log strength between them, through the Table 2 value at w/c 0.5);
               Figure 5 wet density (straight lines for relative densities 2.4–2.9, digitised); Figure 6 proportion of
               fine aggregate by maximum size, slump band, w/c and percentage passing 600 µm (straight lines for 15, 40,
               60, 80 and 100%, digitised, interpolated between them). Checked against the booklet's worked example
               (section 7.1, Table 4) and the Figure 7 examples. */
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
  /* ---------- DoE charts, digitised (BRE 1997, Figures 3–6) ---------- */
  const F4_WC = [0.3, 0.325, 0.35, 0.375, 0.4, 0.425, 0.45, 0.475, 0.5, 0.525, 0.55, 0.575, 0.6, 0.625, 0.65, 0.675, 0.7, 0.725, 0.75, 0.775, 0.8, 0.825, 0.85, 0.875, 0.9];
  const F4_CURVES = {
    5: [14.46, 13.24, 11.74, 10.32, 8.71, 7.77, 6.72, 5.82, 5, 4.48, 3.97, 3.58, 3.22, 3.07, 2.85, 2.64, 2.42, 2.32, 2.19, 2.08, 2, 1.97, 1.95, 1.95, 1.93],
    10: [23.67, 21.97, 19.7, 17.83, 15.58, 14.29, 12.73, 11.31, 10, 8.95, 8, 7.19, 6.35, 5.97, 5.52, 5.09, 4.7, 4.48, 4.18, 3.93, 3.67, 3.52, 3.35, 3.18, 3.09],
    15: [35.32, 32.55, 29.06, 25.94, 22.42, 20.45, 18.28, 16.37, 15, 13.13, 11.85, 10.69, 9.57, 8.97, 8.22, 7.55, 6.8, 6.42, 5.94, 5.54, 5.11, 4.91, 4.64, 4.42, 4.29],
    20: [45, 41.65, 37.55, 33.88, 29.64, 27.38, 24.64, 22.19, 20, 18.03, 16.33, 14.85, 13.39, 12.58, 11.63, 10.73, 9.74, 9.27, 8.63, 8.07, 7.49, 7.17, 6.8, 6.5, 6.31],
    25: [52.06, 48.69, 44.4, 40.45, 36.01, 33.48, 30.43, 27.58, 25, 22.75, 20.77, 18.95, 16.95, 15.88, 14.64, 13.54, 12.34, 11.7, 10.92, 10.24, 9.51, 9.12, 8.65, 8.26, 8.03],
    30: [59.16, 55.67, 51.14, 46.82, 41.8, 38.86, 35.39, 32.27, 30, 27.04, 24.89, 22.94, 20.79, 19.59, 18.18, 16.91, 15.54, 14.72, 13.78, 12.94, 11.97, 11.46, 10.84, 10.28, 9.81],
    40: [68.69, 65.45, 61.24, 57.17, 52.32, 49.48, 46.05, 42.88, 40, 37.02, 34.44, 32.06, 29.4, 27.94, 26.09, 24.31, 22.3, 21.09, 19.64, 18.3, 16.76, 15.97, 14.98, 14.16, 13.61],
    50: [79.03, 75.97, 71.89, 67.96, 63.24, 60.41, 56.76, 53.26, 50, 46.44, 43.3, 40.34, 37.04, 35.36, 33.33, 31.48, 29.33, 28.15, 26.63, 25.15, 23.37, 22.3, 20.94, 19.61, 18.61],
    60: [88.41, 85.54, 81.74, 78, 73.41, 70.67, 67.17, 63.71, 60, 56.91, 53.69, 50.58, 47, 44.98, 42.49, 40.13, 37.51, 36.01, 34.18, 32.42, 30.32, 29.06, 27.45, 25.86, 24.64],
    70: [null, null, null, 89.27, 84.4, 81.44, 77.64, 73.88, 70, 66.72, 63.28, 59.72, 56.18, 54.03, 51.24, 48.58, 45.43, 43.63, 41.37, 39.27, 36.85, 35.49, 33.8, 32.25, 31.12]
  };
  const F6 = {
    10: [[[48, 64.3], [36.4, 51.6], [31.4, 41.3], [25.4, 34.3], [22.5, 29.5]], [[50, 66.4], [38.3, 53.7], [32.7, 43.3], [27.7, 35.5], [23.6, 30.6]], [[54.3, 70.1], [41.6, 55.3], [36, 45.4], [29.7, 37.9], [24.8, 33.2]], [[60.6, 77.9], [48.1, 61.9], [39.5, 50.1], [32.7, 41.4], [28.2, 35.9]]],
    20: [[[34.7, 50.8], [26.5, 40.1], [22.7, 33.7], [19.1, 27.6], [16.3, 23.5]], [[37.2, 53.6], [29.1, 42.7], [23.8, 35], [20.1, 29.8], [17.8, 25.5]], [[40.6, 57.7], [31.6, 45], [27, 37.4], [22.7, 30.9], [19.7, 26.8]], [[47.3, 63.9], [37.5, 50.8], [30, 42], [25.1, 35], [22.1, 30.7]]],
    40: [[[28.2, 44], [21.5, 36], [18, 28.5], [15.4, 24], [12.9, 20]], [[29.5, 46.4], [23.3, 37.5], [19.4, 29.6], [16.5, 24.7], [14.8, 21.3]], [[34.1, 50.4], [28.1, 40], [22.6, 32.4], [19.3, 26.4], [16.6, 23.1]], [[40.3, 57.4], [32.1, 45.6], [25.9, 37.2], [22.1, 31.3], [19.1, 26.5]]]
  };
  const F5 = { 2.4: [2315, 2162], 2.5: [2395, 2221], 2.6: [2479, 2278], 2.7: [2561, 2335], 2.8: [2648, 2393], 2.9: [2729, 2451] }; // wet density at W = 100 and 260 kg/m³
  const F4_NOM = [5, 10, 15, 20, 25, 30, 40, 50, 60, 70];
  const lerp = (x, x0, x1, y0, y1) => y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  /* strength on one Figure 4 curve at w/c (log-linear between points, extrapolated from the end points) */
  function onCurve(n, wc) {
    const c = F4_CURVES[n], pts = F4_WC.map((w, i) => [w, c[i]]).filter((p) => p[1] !== null);
    let k = pts.findIndex((p) => p[0] >= wc); if (k <= 0) k = k === 0 ? 1 : pts.length - 1;
    const [a, ya] = pts[k - 1], [b, yb] = pts[k]; return Math.exp(lerp(wc, a, b, Math.log(ya), Math.log(yb)));
  }
  /* the curve through (0.5, f05), between the printed curves on log strength */
  function strengthAt(wc, f05) {
    const lo = [...F4_NOM].reverse().find((n) => n <= f05) ?? 5, hi = F4_NOM.find((n) => n >= f05) ?? 70;
    if (lo === hi) return onCurve(lo, wc);
    const t = (Math.log(f05) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
    return Math.exp((1 - t) * Math.log(onCurve(lo, wc)) + t * Math.log(onCurve(hi, wc)));
  }
  function wcFor(target, f05) { let a = 0.2, b = 1.0; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (strengthAt(m, f05) > target) a = m; else b = m; } return (a + b) / 2; }
  /* Figure 3: line A (fewer than 20 results) and line B (minimum with 20 or more) */
  const sdFig3 = (fc, line) => (line === 'B' ? 0.2 : 0.4) * Math.min(fc, 20);
  /* Figure 5 wet density, interpolated between the relative density lines */
  function density(W, rd) {
    const rds = Object.keys(F5).map(Number), r = Math.min(2.9, Math.max(2.4, rd)), lo = rds.filter((x) => x <= r + 1e-9).pop(), hi = rds.find((x) => x >= r - 1e-9);
    const at = (x) => lerp(W, 100, 260, F5[x][0], F5[x][1]);
    return lo === hi ? at(lo) : lerp(r, lo, hi, at(lo), at(hi));
  }
  /* Figure 6 fine aggregate proportion (%): size 10/20/40, slump band 0–3, w/c, percentage passing 600 µm */
  function fines(size, band, wc, p600) {
    const panel = F6[size][band], P = [15, 40, 60, 80, 100], v = Math.min(100, Math.max(15, p600)), w = Math.min(size === 10 || band === 0 ? 0.9 : 0.8, Math.max(0.2, wc));
    const at = (i) => lerp(w, 0.2, 0.8, panel[i][0], panel[i][1]);
    const k = Math.max(1, P.findIndex((x) => x >= v)); return lerp(v, P[k - 1], P[k], at(k - 1), at(k));
  }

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
    const C = CLASSES[inp.cls] || (num(inp.fck) !== null ? { cube: num(inp.fck), wcA: 1, wcB: 1, cmin: 0 } : null); if (!C) return { ok: false, warnings: ['Choose the concrete class (GHA Table 18.3).'] };
    const fck = num(inp.fck) ?? C.cube, exp = inp.exposure === 'B' ? 'B' : 'A';
    const s = num(inp.sd), k = num(inp.k) ?? 1.64, nRes = num(inp.nResults) ?? 0;
    const sFig = inp.margin === 'fig3' ? (s !== null && nRes >= 20 ? Math.max(s, sdFig3(fck, 'B')) : sdFig3(fck, 'A')) : null;
    const margin = inp.margin === 'ks' && s !== null ? Math.max(k * s, 4) : inp.margin === 'fig3' ? k * sFig : inp.margin === 'entered' && num(inp.M) !== null ? num(inp.M) : 12;
    const sig2 = (v) => { const m = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1); return Math.round(v / m) * m; };
    const target = sig2(fck + margin); // C2: to two significant figures
    const cem = inp.cement === 'rhpc' ? 'rhpc' : 'opc', ca = inp.coarse === 'uncrushed' ? 'uncrushed' : 'crushed', fa = inp.fine === 'crushed' ? 'crushed' : 'uncrushed';
    const f05 = DOE_T2[cem][ca][28];
    const wcEst = wcFor(target, f05), wcIn = num(inp.wc), wcMax = num(inp.wcMax) ?? (exp === 'B' ? C.wcB : C.wcA), cmin = num(inp.cmin) ?? C.cmin;
    let wc = wcIn ?? Math.round(wcEst * 100) / 100; const limited = wc > wcMax; if (limited) wc = wcMax; // read to two decimals, as on the form
    const size = [10, 20, 40].includes(num(inp.size)) ? num(inp.size) : 20, slump = num(inp.slump) ?? 75, b = bandOf(slump);
    const Wf = DOE_T3[size][fa][b], Wc = DOE_T3[size][ca][b], W = num(inp.W) ?? (fa === ca ? Wc : (2 / 3) * Wf + (1 / 3) * Wc);
    const r5 = (v) => Math.round(v / 5) * 5; // unit proportions to the nearest 5 kg (section 5)
    let Cm = r5(W / wc); const cminHit = Cm < cmin; if (cminHit) Cm = cmin;
    if (Cm > 550) w.push(`Cement content ${Cm.toFixed(0)} kg/m³ is over 550 kg/m³: use a plasticiser to reduce the water, or a higher cement strength class.`);
    const wcUsed = W / Cm, rdA = num(inp.rd) ?? (ca === 'crushed' ? 2.7 : 2.6), rdC = num(inp.rdc) ?? 3.15, air = num(inp.air) ?? 1;
    const byVol = inp.densityBy === 'absvol';
    const D = Math.round((byVol ? W + Cm + (1000 - W - Cm / rdC - 10 * air) * rdA : density(W, rdA)) / 10) * 10; // Figure 5 (read to 10 kg/m³), or absolute volume
    const A = D - Cm - W; // C4
    const p600 = num(inp.p600), p = num(inp.fines) ?? (p600 !== null ? Math.round(fines(size, b, wcUsed, p600)) : 35), fine = r5((A * p) / 100), coarse = A - fine;
    const split = SPLIT[size].map(([d, r]) => ({ d, mass: r5(coarse * r) }));
    if (num(inp.fines) === null && p600 === null) w.push('Fine aggregate proportion taken as 35%: enter the percentage of the sand passing 600 µm to read it from DoE Figure 6.');
    if (limited) w.push(`The w/c for the target strength (${(wcIn ?? wcEst).toFixed(2)}) is above the maximum ${wcMax}${CLASSES[inp.cls] && num(inp.wcMax) === null ? ` of Table 18.3 for exposure ${exp}` : ''}: the maximum governs.`);
    if (cminHit) w.push(`Cement content raised to the minimum ${cmin} kg/m³; the free w/c becomes ${wcUsed.toFixed(2)}.`);
    if (target > 75 || target < 8) w.push('The target strength is outside the range of the Figure 4 curves.');
    return { ok: true, cls: inp.cls, C, fck, exp, margin, marginFrom: inp.margin === 'ks' && s !== null ? `k s = ${k} × ${s}` : inp.margin === 'fig3' ? `k s = ${k} × ${sFig.toFixed(1)} (Figure 3 line ${s !== null && nRes >= 20 ? 'B' : 'A'})` : inp.margin === 'entered' && num(inp.M) !== null ? 'entered' : 'GHA cl. 2.10.1(v)', target, cem, ca, fa, f05, wcEst, wcFrom: wcIn !== null ? 'entered' : 'DoE Figure 4', wc: wcUsed, wcMax, cmin, limited, size, slump, band: b, W, Cm, cminHit, A, fine, coarse, split, D, densityFrom: byVol ? 'absolute volume' : 'DoE Figure 5', rdA, air, p, pFrom: num(inp.fines) !== null ? 'entered' : p600 !== null ? `DoE Figure 6, ${p600}% passing 600 µm` : 'assumed',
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
    return { cls: 'C25/30', exposure: 'A', margin: 'gha', sd: '', k: '1.64', M: '', cement: 'opc', coarse: 'crushed', fine: 'uncrushed', size: '20', slump: '75', wc: '', W: '', rd: '', rdc: '3.15', air: '1', fines: '', p600: '55', densityBy: 'fig5',
      vol: '0.05', fineMc: '4.0', fineAbs: '1.0', coarseMc: '1.0', coarseAbs: '0.8', basis: 'cube', shape: 'cube', a: '150', element: 'Bridge deck, km 4+650', target: '75', lotVol: '',
      samples: S.map(([d, l7a, l7b, l28], i) => ({ id: `CC-${String(i + 1).padStart(2, '0')}`, date: `${String(d).padStart(2, '0')}/11/2026`, element: i < 3 ? 'Deck slab, span 1' : 'Deck slab, span 2', volume: '45', slump: String([70, 80, 65, 95, 75, 60][i]), specimens: [...cubes(7, [l7a, l7b]), ...cubes(28, l28)] })) };
  }

  const api = { F4_WC, F4_CURVES, F5, F6, onCurve, sdFig3, density, fines, CLASSES, NS, slumpTol, SLUMP_CLASSES, slumpClass, MARGINS, currentMargin, LOT, lotSamples, DOE_T2, SLUMP_BANDS, DOE_T3, SPLIT, wcFor, strengthAt, specimen, sample, conformity, trialMix, mixDesign, batch, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoConcrete = api;
})(typeof window !== 'undefined' ? window : globalThis);

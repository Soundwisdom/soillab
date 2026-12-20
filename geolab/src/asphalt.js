/* GeoLab asphalt mix design (Marshall). No DOM; used by the page and the tests.
     Specification: GHA Standard Specification for Road and Bridge Works (2007), Section 17: grading envelopes
               (Table 17.3 asphalt concrete, Table 17.8 dense bitumen macadam), Marshall requirements (Tables 17.5,
               17.9), minimum VMA (Table 17.6), temperatures (cl. 17.3.5, 17.4.4) and compaction (cl. 17.3.6, Table 2.8).
     Methods:  AASHTO T 245 (Marshall stability and flow, 2 × 75 blows, stability correlation ratios), T 166 (bulk
               specific gravity Gmb), T 209 (maximum specific gravity Gmm), Asphalt Institute MS-2 (volumetrics:
               Gse, Pba, Pbe, Va, VMA, VFA, dust proportion; optimum binder content at the design air voids, or the
               average of the binder contents at maximum stability, maximum density and the design air voids). */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

  /* ---------- specification ---------- */
  const SIEVES = [50, 37.5, 28, 20, 14, 10, 6.3, 4, 2, 1, 0.425, 0.3, 0.15, 0.075];
  const R_ = (lo, hi) => [lo, hi];
  const ENV = (sizes, ranges) => Object.fromEntries(sizes.map((s, k) => [s, ranges[k]]).filter(([, r]) => r));
  const S173 = [28, 20, 14, 10, 6.3, 4, 2, 1, 0.425, 0.3, 0.15, 0.075], S178 = [50, 37.5, 28, 20, 14, 6.3, 2, 1, 0.3, 0.15, 0.075];
  const C_WC1 = { stab: [9, 18], flow: [2, 4], va: [3, 5], vfa: [65, 75], vma: true };
  const C_BC1 = { stab: [8.2, 18], flow: [2, 4], va: [3, 5], vfa: [65, 75], vma: true };
  const C_WC2 = { stab: [8.2, 18], flow: [3, 5], va: [3, 5], vfa: [70, 80], vma: true };
  const C_DBM = { stab: [8.2, 18], flow: [2, 4], va: [4, 8], vfa: null, vma: false, retained: 65 };
  const MIXES = {
    'I-WC14': { name: 'Asphalt concrete Type I wearing course 0/14', nmps: 14, crit: C_WC1, env: ENV(S173, [null, R_(100, 100), R_(90, 100), R_(70, 90), R_(55, 75), R_(45, 63), R_(33, 48), R_(23, 38), R_(14, 25), R_(12, 22), R_(8, 16), R_(5, 10)]) },
    'I-WC10': { name: 'Asphalt concrete Type I wearing course 0/10', nmps: 10, crit: C_WC1, env: ENV(S173, [null, null, R_(100, 100), R_(90, 100), R_(60, 82), R_(47, 67), R_(33, 50), R_(23, 38), R_(14, 25), R_(12, 22), R_(8, 16), R_(5, 10)]) },
    'I-WC6': { name: 'Asphalt concrete Type I wearing course 0/6', nmps: 6.3, crit: C_WC1, env: ENV(S173, [null, null, null, R_(100, 100), R_(90, 100), R_(75, 95), R_(50, 70), R_(33, 50), R_(20, 33), R_(16, 28), R_(10, 20), R_(6, 12)]) },
    'I-BC20': { name: 'Asphalt concrete Type I binder course 0/20', nmps: 20, crit: C_BC1, env: ENV(S173, [R_(100, 100), R_(90, 100), R_(75, 95), R_(60, 82), R_(47, 68), R_(37, 57), R_(25, 43), R_(18, 32), R_(11, 22), R_(9, 17), R_(5, 12), R_(3, 7)]) },
    'I-BC14': { name: 'Asphalt concrete Type I binder course 0/14', nmps: 14, crit: C_BC1, env: ENV(S173, [null, R_(100, 100), R_(90, 100), R_(70, 90), R_(52, 75), R_(40, 60), R_(30, 45), R_(20, 35), R_(12, 24), R_(10, 20), R_(6, 14), R_(4, 8)]) },
    'I-BC10': { name: 'Asphalt concrete Type I binder course 0/10', nmps: 10, crit: C_BC1, env: ENV(S173, [null, null, R_(100, 100), R_(90, 100), R_(60, 82), R_(45, 65), R_(30, 47), R_(20, 35), R_(12, 24), R_(10, 20), R_(6, 14), R_(4, 8)]) },
    'II-WC14': { name: 'Asphalt concrete Type II wearing course 0/14', nmps: 14, crit: C_WC2, env: ENV(S173, [null, R_(100, 100), R_(90, 100), R_(70, 95), R_(55, 85), R_(46, 75), R_(35, 60), R_(25, 45), R_(14, 32), R_(11, 27), R_(6, 17), R_(3, 8)]) },
    'II-WC10': { name: 'Asphalt concrete Type II wearing course 0/10', nmps: 10, crit: C_WC2, env: ENV(S173, [null, null, R_(100, 100), R_(90, 100), R_(62, 90), R_(50, 80), R_(35, 65), R_(25, 50), R_(14, 33), R_(11, 27), R_(6, 17), R_(3, 8)]) },
    'DBM40': { name: 'Dense bitumen macadam base 0/40', nmps: 40, crit: C_DBM, dbm: true, minLayer: 100, env: ENV(S178, [R_(100, 100), R_(90, 100), R_(75, 95), R_(60, 90), R_(50, 75), R_(30, 55), R_(18, 38), R_(12, 30), R_(6, 20), R_(4, 15), R_(2, 8)]) },
    'DBM30': { name: 'Dense bitumen macadam base 0/30', nmps: 28, crit: C_DBM, dbm: true, minLayer: 70, env: ENV(S178, [null, R_(100, 100), R_(90, 100), R_(65, 95), R_(55, 80), R_(35, 60), R_(20, 40), R_(15, 30), R_(8, 20), R_(5, 15), R_(3, 8)]) },
  };
  /* Table 17.6: minimum VMA by nominal maximum particle size (mm) and design air voids 3, 4, 5% */
  const VMA_T = [[1.18, 21.5, 22.5, 23.5], [2.36, 19.0, 20.0, 21.0], [4.75, 16.0, 17.0, 18.0], [9.5, 14.0, 15.0, 16.0], [12.5, 13.0, 14.0, 15.0], [19.0, 12.0, 13.0, 14.0], [25.0, 11.0, 12.0, 13.0], [37.5, 10.0, 11.0, 12.0], [50, 9.5, 10.5, 11.5], [63, 9.0, 10.0, 11.0]];
  function vmaMin(nmps, va) {
    const d = num(nmps), v = Math.min(5, Math.max(3, num(va) ?? 4)); if (d === null) return null;
    const at = (row) => { const k = v <= 4 ? 1 : 2, t = v <= 4 ? v - 3 : v - 4; return row[k] + t * (row[k + 1] - row[k]); };
    if (d <= VMA_T[0][0]) return at(VMA_T[0]);
    if (d >= VMA_T[VMA_T.length - 1][0]) return at(VMA_T[VMA_T.length - 1]);
    const j = VMA_T.findIndex((r) => r[0] >= d), a = VMA_T[j - 1], b = VMA_T[j], t = (d - a[0]) / (b[0] - a[0]);
    return at(a) + t * (at(b) - at(a));
  }
  /* AASHTO T 245 / ASTM D6927 stability correlation ratios by specimen volume (cm³) */
  const CORR = [[200, 213, 5.56], [214, 225, 5.00], [226, 237, 4.55], [238, 250, 4.17], [251, 264, 3.85], [265, 276, 3.57], [277, 289, 3.33], [290, 301, 3.03], [302, 316, 2.78], [317, 328, 2.50], [329, 340, 2.27], [341, 353, 2.08], [354, 367, 1.92], [368, 379, 1.79], [380, 392, 1.67], [393, 405, 1.56], [406, 420, 1.47], [421, 431, 1.39], [432, 443, 1.32], [444, 456, 1.25], [457, 470, 1.19], [471, 482, 1.14], [483, 495, 1.09], [496, 508, 1.04], [509, 522, 1.00], [523, 535, 0.96], [536, 546, 0.93], [547, 559, 0.89], [560, 573, 0.86], [574, 585, 0.83], [586, 598, 0.81], [599, 610, 0.78], [611, 625, 0.76]];
  /* MS-2 Table 7.4: large stone Marshall, 152.4 mm moulds (ASTM D5581), corrected to a 95.2 mm high specimen */
  const CORR6 = [[1608, 1636, 1.12], [1637, 1665, 1.09], [1666, 1694, 1.06], [1695, 1723, 1.03], [1724, 1752, 1.00], [1753, 1781, 0.97], [1782, 1810, 0.95], [1811, 1839, 0.92], [1840, 1868, 0.90]];
  const corrRatio = (vol, mould) => { const v = num(vol); if (v === null) return null; const T = String(mould) === '6' ? CORR6 : CORR;
    const r = T.find((c) => v < c[1] + 1); return r && v >= T[0][0] - 0.5 ? r[2] : null; };
  /* MS-2 (7th ed.) Table 7.2 Marshall criteria by traffic (20-year ESAL < 10^4, 10^4–10^6, > 10^6); flow in mm (0.25 mm units × 0.25) */
  const MS2 = {
    ms2L: { name: 'MS-2 Table 7.2, light traffic (35 blows)', blows: 35, stab: [3.336, Infinity], flow: [2.0, 4.5], va: [3, 5], vfa: [70, 80], vma: true },
    ms2M: { name: 'MS-2 Table 7.2, medium traffic (50 blows)', blows: 50, stab: [5.338, Infinity], flow: [2.0, 4.0], va: [3, 5], vfa: [65, 78], vma: true },
    ms2H: { name: 'MS-2 Table 7.2, heavy traffic (75 blows)', blows: 75, stab: [8.006, Infinity], flow: [2.0, 3.5], va: [3, 5], vfa: [65, 75], vma: true } };

  /* ---------- aggregate blend ---------- */
  /* stockpiles: [{ name, pct (proportion %), gsb, gsa, pass: { sieve: % passing } }] */
  function blend(piles) {
    const P = (piles || []).map((p) => ({ ...p, pct: num(p.pct) })).filter((p) => p.pct !== null && p.pct > 0);
    const tot = P.reduce((s, p) => s + p.pct, 0);
    if (!P.length) return { ok: false, warnings: ['Enter the stockpile proportions.'] };
    const pass = {};
    SIEVES.forEach((s) => { const v = P.map((p) => ({ w: p.pct, x: num((p.pass || {})[s]) }));
      // a sieve above the top of a stockpile's grading passes 100%
      const xs = v.map((q, k) => (q.x !== null ? q.x : SIEVES.filter((z) => z > s).some((z) => num((P[k].pass || {})[z]) !== null) ? null : (SIEVES.some((z) => z < s && num((P[k].pass || {})[z]) !== null) ? 100 : null)));
      if (xs.every((x) => x !== null)) pass[s] = v.reduce((a, q, k) => a + q.w * xs[k], 0) / tot; });
    const harm = (key) => (P.every((p) => num(p[key]) > 0) ? tot / P.reduce((s, p) => s + p.pct / num(p[key]), 0) : null);
    const w = [], act = P.filter((p) => p.active === true || p.active === 'true').reduce((s, p) => s + p.pct, 0);
    if (act > 1 + 1e-9) w.push(`Active filler ${act.toFixed(1)}% of the aggregate: GHA cl. 17.3.2(c) allows at most 1% in asphalt concrete unless the Special Specification says otherwise.`);
    if (Math.abs(tot - 100) > 0.05) w.push(`The proportions add up to ${tot.toFixed(1)}%, not 100%; the blend is worked out on their ratio.`);
    return { ok: true, pass, gsb: harm('gsb'), gsa: harm('gsa'), total: tot, warnings: w };
  }
  /* nominal maximum particle size (Table 17.6 note 1): one sieve larger than the first sieve to retain more than 10% */
  function nmpsOf(pass) {
    const s = SIEVES.filter((z) => pass[z] !== undefined).sort((a, b) => b - a);
    const k = s.findIndex((z) => pass[z] < 90 - 1e-9); return k > 0 ? s[k - 1] : k === 0 ? s[0] : null;
  }
  function envCheck(pass, env) {
    const rows = Object.entries(env).map(([s, [lo, hi]]) => { const v = pass[s]; return { size: +s, lo, hi, v: v ?? null, ok: v === undefined ? null : v >= lo - 0.05 && v <= hi + 0.05 }; }).sort((a, b) => b.size - a.size);
    const bad = rows.filter((r) => r.ok === false), missing = rows.filter((r) => r.ok === null);
    return { rows, ok: !bad.length && !missing.length, bad, missing };
  }
  /* proportions (%, step) that bring the blend closest to the middle of the envelope */
  function autoBlend(piles, env, step) {
    const fixed = piles.map((p) => (p.active === true || p.active === 'true' ? Math.min(num(p.pct) ?? 1, 1) : null)), free = 100 - fixed.reduce((s2, x) => s2 + (x || 0), 0);
    const n = piles.length; if (n < 2 || n > 6) return null;
    const st = step || (n <= 4 ? 1 : n === 5 ? 2 : 5), sizes = Object.keys(env).map(Number);
    const g = piles.map((p) => sizes.map((s) => { const x = num((p.pass || {})[s]); return x === null ? (SIEVES.some((z) => z < s && num((p.pass || {})[z]) !== null) ? 100 : 0) : x; }));
    const mid = sizes.map((s) => (env[s][0] + env[s][1]) / 2), lo = sizes.map((s) => env[s][0]), hi = sizes.map((s) => env[s][1]);
    let best = null; const cur = new Array(n).fill(0);
    const score = () => { let e = 0; for (let j = 0; j < sizes.length; j++) { let v = 0; for (let k = 0; k < n; k++) v += cur[k] * g[k][j]; v /= 100;
      const d = v - mid[j], out = v < lo[j] ? lo[j] - v : v > hi[j] ? v - hi[j] : 0; e += d * d + 100 * out * out; } return e; };
    const idx = piles.map((_, k) => k).filter((k) => fixed[k] === null); fixed.forEach((x, k) => { if (x !== null) cur[k] = x; });
    if (!idx.length) return null;
    const rec = (j, left) => { const k = idx[j];
      if (j === idx.length - 1) { cur[k] = left; const e = score(); if (!best || e < best.e) best = { e, pct: cur.slice() }; return; }
      for (let x = 0; x <= left + 1e-9; x += st) { cur[k] = x; rec(j + 1, +(left - x).toFixed(6)); }
    };
    rec(0, +free.toFixed(6));
    return best ? best.pct.map((x) => +x.toFixed(1)) : null;
  }

  /* ---------- Marshall specimens ---------- */
  /* specimen { A (g in air), C (g in water), B (g SSD), h (mm), stab (kN or dial), flow (mm) }, ring factor kN/division */
  function specimen(x, ring, mould) {
    const A = num(x.A), B = num(x.B), C = num(x.C), h = num(x.h), raw = num(x.stab), flow = num(x.flow);
    if (A === null || B === null || C === null || !(B > C)) return { ok: false };
    const vol = B - C, gmb = A / vol, abs = (100 * (B - A)) / vol, ratio = corrRatio(vol, mould);
    const measured = raw === null ? null : raw * (num(ring) ?? 1);
    return { ok: true, A, B, C, h, vol, gmb, abs, ratio, measured, stab: measured === null ? null : measured * (ratio ?? 1), flow };
  }
  /* least-squares polynomial of degree d through points [[x, y]] */
  function polyfit(pts, d) {
    const n = d + 1, M = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    pts.forEach(([x, y]) => { for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] += x ** (i + j); M[i][n] += y * x ** i; } });
    for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]];
      if (Math.abs(M[i][i]) < 1e-12) return null; for (let r = 0; r < n; r++) if (r !== i) { const fct = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= fct * M[i][c]; } }
    const c = M.map((row, i) => row[n] / row[i]);
    return (x) => c.reduce((s, ci, i) => s + ci * x ** i, 0);
  }
  const fitOf = (pts) => (pts.length >= 3 ? polyfit(pts, 2) : pts.length === 2 ? polyfit(pts, 1) : null);
  /* binder content where the fitted curve fn equals target, within [a, b] */
  function solveFor(fn, target, a, b) {
    const n = 400; let px = a, pv = fn(a) - target;
    for (let i = 1; i <= n; i++) { const x = a + ((b - a) * i) / n, v = fn(x) - target; if (pv === 0) return px; if (pv * v <= 0) { let lo = px, hi = x; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if ((fn(lo) - target) * (fn(m) - target) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; } px = x; pv = v; }
    return null;
  }
  const argMax = (fn, a, b) => { let bx = a, bv = -Infinity; for (let i = 0; i <= 400; i++) { const x = a + ((b - a) * i) / 400, v = fn(x); if (v > bv) { bv = v; bx = x; } } return bx; };

  /* inp: { mix, piles, gb, sets: [{ pb, gmm, specimens: [] }], ring, vaDesign, method ('va' | 'avg'), nmps (override), gse (override), soaked: { unsoaked, soaked } } */
  function design(inp) {
    const M = MIXES[inp.mix] || MIXES['I-WC14'], w = [], gb = num(inp.gb) ?? 1.03, ring = num(inp.ring) ?? 1;
    const bl = blend(inp.piles);
    if (!bl.ok) return { ok: false, mix: M, warnings: bl.warnings };
    w.push(...bl.warnings);
    const env = envCheck(bl.pass, M.env), nmps = num(inp.nmps) ?? nmpsOf(bl.pass) ?? M.nmps;
    if (env.bad.length) w.push(`Combined grading outside the ${M.name} envelope (GHA Table ${M.dbm ? '17.8' : '17.3'}) on the ${env.bad.map((r) => `${r.size} mm`).join(', ')} sieve${env.bad.length > 1 ? 's' : ''}: adjust the proportions.`);
    const gsb = bl.gsb, gsa = bl.gsa;
    if (!gsb) return { ok: false, mix: M, blend: bl, env, warnings: [...w, 'Enter the bulk specific gravity (Gsb) of each stockpile.'] };
    const sets = (inp.sets || []).map((s, i) => {
      const pb = num(s.pb), sp = (s.specimens || []).map((x) => specimen(x, ring, inp.mould)), ok = sp.filter((x) => x.ok);
      return { i, pb, gmmIn: num(s.gmm), sp, n: ok.length, gmb: mean(ok.map((x) => x.gmb)), stab: mean(ok.filter((x) => x.stab !== null).map((x) => x.stab)), flow: mean(ok.filter((x) => x.flow !== null).map((x) => x.flow)), absMax: ok.length ? Math.max(...ok.map((x) => x.abs)) : null };
    }).filter((s) => s.pb !== null && s.n > 0);
    if (sets.length < 3) return { ok: false, mix: M, blend: bl, env, nmps, warnings: [...w, 'Enter at least three binder contents with their specimens (usually five, at 0.5% steps, three specimens each).'] };
    sets.sort((a, b) => a.pb - b.pb);
    // effective specific gravity from the measured Gmm (T 209)
    const gseList = sets.filter((s) => s.gmmIn).map((s) => (100 - s.pb) / (100 / s.gmmIn - s.pb / gb));
    let gse = num(inp.gse), gseFrom = 'entered';
    if (gse === null && gseList.length) { gse = mean(gseList); gseFrom = `T 209 at ${gseList.length} binder content${gseList.length > 1 ? 's' : ''}`; }
    if (gse === null && gsa) { gse = gsb + 0.8 * (gsa - gsb); gseFrom = 'estimated as Gsb + 0.8 (Gsa − Gsb)'; w.push('Gse is estimated from Gsb and Gsa (MS-2): measure the maximum specific gravity (AASHTO T 209) at one or more binder contents.'); }
    if (gse === null) return { ok: false, mix: M, blend: bl, env, nmps, warnings: [...w, 'Enter the maximum specific gravity Gmm (AASHTO T 209) for at least one binder content, or the apparent specific gravity of the stockpiles.'] };
    if (gse < gsb - 0.005) w.push(`Gse ${gse.toFixed(3)} is below the combined Gsb ${gsb.toFixed(3)}: check the specific gravities.`);
    if (gsa && gse > gsa + 0.005) w.push(`Gse ${gse.toFixed(3)} is above the combined Gsa ${gsa.toFixed(3)}: check the specific gravities.`);
    const pba = (100 * gb * (gse - gsb)) / (gsb * gse), p075 = bl.pass[0.075] ?? null;
    const vol = (pb, gmb) => { const gmm = 100 / ((100 - pb) / gse + pb / gb), va = (100 * (gmm - gmb)) / gmm, vma = 100 - (gmb * (100 - pb)) / gsb, vfa = vma > 0 ? (100 * (vma - va)) / vma : null, pbe = pb - (pba * (100 - pb)) / 100;
      return { gmm, va, vma, vfa, pbe, dp: p075 !== null && pbe > 0 ? p075 / pbe : null }; };
    sets.forEach((s) => Object.assign(s, vol(s.pb, s.gmb)));
    sets.filter((s) => s.absMax !== null && s.absMax > 2).forEach((s) => w.push(`Specimens at ${s.pb}% absorb ${s.absMax.toFixed(1)}% water: above 2%, AASHTO T 166 is not valid; use T 275 (paraffin-coated) or T 331.`));
    sets.filter((s) => s.n < 3).forEach((s) => w.push(`Only ${s.n} specimen${s.n > 1 ? 's' : ''} at ${s.pb}%: AASHTO T 245 uses at least three per binder content.`));
    // curves (least-squares quadratics through the means)
    const a = sets[0].pb, b = sets[sets.length - 1].pb;
    const fit = {}; ['gmb', 'stab', 'flow', 'va', 'vma', 'vfa'].forEach((k) => { fit[k] = fitOf(sets.filter((s) => s[k] !== null && s[k] !== undefined).map((s) => [s.pb, s[k]])); });
    const vaD = num(inp.vaDesign) ?? (M.dbm ? 6 : 4);
    const pbVa = fit.va ? solveFor(fit.va, vaD, a, b) : null;
    const pbStab = fit.stab ? argMax(fit.stab, a, b) : null, pbGmb = fit.gmb ? argMax(fit.gmb, a, b) : null;
    let opt = null;
    if (inp.method === 'avg') { if (pbVa !== null && pbStab !== null && pbGmb !== null) opt = (pbVa + pbStab + pbGmb) / 3; }
    else opt = pbVa;
    if (pbVa === null) w.push(`The air voids do not reach the design ${vaD}% within the binder contents tested (${a}–${b}%): extend the range.`);
    const vmaReq = M.crit.vma || MS2[inp.criteria] ? vmaMin(nmps, vaD) : null;
    // criteria: GHA for the mix type, or MS-2 Table 7.2; large-stone moulds scale stability × 2.25 and flow × 1.5 (MS-2 7.5)
    let C = MS2[inp.criteria] ? { ...MS2[inp.criteria], retained: M.crit.retained } : { ...M.crit, blows: 75, name: `GHA Table ${M.dbm ? '17.9' : '17.5'}` };
    if (String(inp.mould) === '6') C = { ...C, stab: [C.stab[0] * 2.25, C.stab[1] * 2.25], flow: [C.flow[0] * 1.5, C.flow[1] * 1.5], blows: Math.round(C.blows * 1.5), name: `${C.name}, 152.4 mm moulds (stability × 2.25, flow × 1.5)` };
    if (String(inp.mould) !== '6' && nmps > 25) w.push(`Nominal maximum size ${nmps} mm: aggregate over 25 mm calls for 152.4 mm moulds (ASTM D5581, MS-2 section 7.5).`);
    const at = (pb) => { const r = { pb, gmb: fit.gmb ? fit.gmb(pb) : null, stab: fit.stab ? fit.stab(pb) : null, flow: fit.flow ? fit.flow(pb) : null, va: fit.va ? fit.va(pb) : null, vma: fit.vma ? fit.vma(pb) : null, vfa: fit.vfa ? fit.vfa(pb) : null };
      const v = r.gmb !== null ? vol(pb, r.gmb) : {}; r.gmm = v.gmm ?? null; r.pbe = v.pbe ?? null; r.dp = v.dp ?? null; return r; };
    const checks = (r) => { const c = [];
      const rng = (k, lbl, lim, unit, d) => { if (!lim) return; const v = r[k]; c.push({ k, lbl, v, lim: lim[1] === Infinity ? `≥ ${+lim[0].toFixed(2)}${unit}` : `${+lim[0].toFixed(2)}–${+lim[1].toFixed(2)}${unit}`, ok: v === null ? null : v >= lim[0] - 1e-9 && v <= lim[1] + 1e-9, d }); };
      rng('stab', 'Marshall stability', C.stab, ' kN', 1); rng('flow', 'Flow', C.flow, ' mm', 1); rng('va', 'Air voids Va', C.va, '%', 1); rng('vfa', 'Voids filled with binder VFB', C.vfa, '%', 0);
      if (vmaReq !== null) c.push({ k: 'vma', lbl: 'Voids in mineral aggregate VMA', v: r.vma, lim: `≥ ${vmaReq.toFixed(1)}%`, ok: r.vma === null ? null : r.vma >= vmaReq - 1e-9, d: 1 });
      return c; };
    const res = opt !== null ? at(opt) : null, chk = res ? checks(res) : [];
    // binder contents meeting every requirement
    let range = null; { let lo = null, hi = null; for (let i = 0; i <= 200; i++) { const x = a + ((b - a) * i) / 200, ok = checks(at(x)).every((q) => q.ok !== false); if (ok) { if (lo === null) lo = x; hi = x; } } if (lo !== null) range = [lo, hi]; }
    const dpLim = nmps !== null && nmps <= 4.75 ? [0.9, 2.0] : [0.6, 1.2];
    if (res && res.dp !== null && (res.dp < dpLim[0] || res.dp > dpLim[1])) w.push(`Dust proportion P0.075/Pbe ${res.dp.toFixed(2)} at the optimum: MS-2 section 5.10 gives ${dpLim[0]}–${dpLim[1]}${dpLim[0] === 0.6 ? ' (0.8–1.6 for coarse-graded mixes below the primary control sieve)' : ''}.`);
    // immersion: retained stability
    let retained = null; const us = num(inp.soaked && inp.soaked.unsoaked), so = num(inp.soaked && inp.soaked.soaked);
    if (us && so !== null) { retained = (100 * so) / us; if (C.retained && retained < C.retained) w.push(`Retained stability after soaking ${retained.toFixed(0)}% (loss ${(100 - retained).toFixed(0)}%): GHA Table 17.9 allows a loss of at most ${100 - C.retained}%.`);
      else if (!C.retained && retained < 75) w.push(`Retained stability after soaking ${retained.toFixed(0)}%: below the 75% commonly required for asphalt concrete; consider an active filler (hydrated lime, cl. 17.3.2(c)).`); }
    const pass = chk.length && chk.every((q) => q.ok === true) && env.ok && (!C.retained || retained === null || retained >= C.retained);
    if (res) chk.filter((q) => q.ok === false).forEach((q) => w.push(`${q.lbl} ${q.v.toFixed(q.d)}${q.k === 'stab' ? ' kN' : q.k === 'flow' ? ' mm' : '%'} at the optimum binder content: outside ${q.lim} (${q.k === 'vma' ? 'GHA Table 17.6, MS-2 Table 7.3' : C.name}).`));
    // field compaction targets
    const targets = res ? { gmb: res.gmb, gmm: res.gmm, pctGmm: 97 - vaD, byGmm: ((97 - vaD) / 100) * res.gmm, byMarshall: 0.97 * res.gmb, core: 0.93 * res.gmm } : null;
    return { ok: true, mix: M, crit: C, criteria: MS2[inp.criteria] ? inp.criteria : 'gha', mould: String(inp.mould) === '6' ? '6' : '4', blend: bl, env, nmps, gb, gsb, gsa, gse, gseFrom, pba, sets, fit, range: [a, b], vaD, pbVa, pbStab, pbGmb, method: inp.method === 'avg' ? 'avg' : 'va', opt, res, checks: chk, dpLim, okRange: range, vmaReq, retained, pass: !!pass, targets, warnings: w };
  }

  /* ---------- example data (made up, consistent with the equations) ---------- */
  function example() {
    return { mix: 'I-WC14', gb: '1.030', ring: '1', vaDesign: '4', method: 'va', nmps: '', gse: '', soaked: { unsoaked: '12.4', soaked: '10.3' },
      piles: [
        { name: '14 mm crushed granite', pct: '30', gsb: '2.625', gsa: '2.715', pass: { 20: '100', 14: '93', 10: '38', 6.3: '6', 4: '2', 2: '1.5', 1: '1.2', 0.425: '1', 0.3: '0.9', 0.15: '0.8', 0.075: '0.6' } },
        { name: '10 mm crushed granite', pct: '20', gsb: '2.622', gsa: '2.712', pass: { 14: '100', 10: '90', 6.3: '40', 4: '12', 2: '4', 1: '3', 0.425: '2.2', 0.3: '2', 0.15: '1.6', 0.075: '1.2' } },
        { name: 'Quarry dust 0/5', pct: '49', gsb: '2.610', gsa: '2.706', pass: { 10: '100', 6.3: '99', 4: '90', 2: '64', 1: '45', 0.425: '29', 0.3: '24', 0.15: '15', 0.075: '8' } },
        { name: 'Hydrated lime (active filler)', pct: '1', active: true, gsb: '2.300', gsa: '2.300', pass: { 0.425: '100', 0.3: '99', 0.15: '96', 0.075: '85' } } ],
      sets: [
        { pb: '4.5', gmm: '', specimens: [['1203.4', '689.1', '1208.9', '63.2', '9.6', '2.3'], ['1201.8', '687.9', '1207.6', '63.4', '9.9', '2.2'], ['1204.6', '689.6', '1210.0', '63.1', '9.4', '2.4']] },
        { pb: '5.0', gmm: '2.452', specimens: [['1206.2', '694.5', '1210.4', '62.6', '11.2', '2.6'], ['1205.1', '693.4', '1209.4', '62.8', '11.5', '2.7'], ['1207.0', '694.9', '1211.1', '62.5', '11.0', '2.6']] },
        { pb: '5.5', gmm: '', specimens: [['1208.3', '698.7', '1211.6', '62.2', '12.2', '3.0'], ['1207.2', '697.8', '1210.6', '62.3', '12.5', '3.1'], ['1209.0', '699.1', '1212.3', '62.1', '12.0', '3.0']] },
        { pb: '6.0', gmm: '2.420', specimens: [['1209.8', '700.9', '1212.6', '62.0', '11.9', '3.5'], ['1208.6', '700.0', '1211.4', '62.1', '12.1', '3.6'], ['1210.5', '701.3', '1213.3', '61.9', '11.6', '3.5']] },
        { pb: '6.5', gmm: '', specimens: [['1210.9', '701.6', '1213.2', '61.9', '10.6', '4.1'], ['1209.7', '700.7', '1212.0', '62.0', '10.9', '4.2'], ['1211.6', '702.0', '1213.9', '61.8', '10.4', '4.0']] },
      ].map((s) => ({ pb: s.pb, gmm: s.gmm, specimens: s.specimens.map(([A, C, B, h, stab, flow]) => ({ A, C, B, h, stab, flow })) })) };
  }

  const api = { SIEVES, MIXES, MS2, VMA_T, vmaMin, CORR, CORR6, corrRatio, blend, nmpsOf, envCheck, autoBlend, specimen, polyfit, design, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoAsphalt = api;
})(typeof window !== 'undefined' ? window : globalThis);

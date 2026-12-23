/* GeoLab bridge waterway hydraulics. No DOM; used by the page and the tests.
     Source:    Ghana Road Design Guide (2023) section 13.7, Hydraulic design of bridges.
     Normal stage: Manning conveyance K = A R^(2/3) / n of the left overbank, main channel and right overbank of a surveyed
               cross-section (eq. 13.117), Q = K S^½; kinetic energy coefficient α1 = Σ(k³/a²) / (K³/A²) (eq. 13.120).
     Backwater: Bradley (1978), as in the Guide eqs 13.114–13.123: h1* = K* α2 Vn2²/2g + α1 [(An2/A4)² − (An2/A1)²] Vn2²/2g,
               bridge opening ratio M = Qb/Q from conveyance (eq. 13.119), K* = Kb + ΔKp (+ ΔKe for eccentricity or skew,
               entered from Figures 13.83 and 13.85). Kb from the base curves of Figure 13.81, ΔK = slope × J and σ from
               Figure 13.82, α2 from Figure 13.80, all digitised from the Guide's figures. Backwater limit 0.5 m and freeboard
               1.5 m (0.5 m for small streams that carry no debris), cl. 13.7.5.4.
     Scour:     live-bed contraction scour by the modified Laursen equation y2/y1 = (Q2/Q1)^(6/7) (W1/W2)^k1 with k1 from
               Table 13.54 (eqs 13.142–13.143) and clear-water contraction scour y2 = [0.0077 Q² / (Dm^(2/3) W²)]^(3/7),
               Dm = 1.25 D50 (eq. 13.144); local pier scour by the HEC-18 (CSU) equation ys = 2.0 K1 K2 K3 a^0.65 y1^0.35 Fr^0.43
               with Tables 13.55 and 13.56 and the 2.4a / 3.0a limits (eqs 13.151–13.152); abutment scour by Froehlich's
               live-bed equation ys/ya = 2.27 K1 K2 (L'/ya)^0.43 Fr^0.61 + 1 (eq. 13.150). The live-bed / clear-water choice
               uses the HEC-18 critical velocity Vc = 6.19 y^(1/6) D50^(1/3), the fall velocity is by Ferguson and Church (2004)
               in place of Figure 13.106, and Froehlich's K1 (vertical wall 1.0, wingwall 0.82, spill-through 0.55) is from
               HEC-18 (Arneson et al. 2012), which the Guide refers to.
     Riprap:    piers d50 = 0.692 (K1 K2 V)² / ((Sg − 1) 2g) (eqs 13.156–13.157); abutments d50/y = K/(Sg − 1) (V²/gy) for
               Fr ≤ 0.8, and with the bracket to the power 0.14 above (eqs 13.159–13.160). */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const G = 9.81, NU = 1.0e-6;
  const lerp = (x, xs, ys) => { if (x <= xs[0]) return ys[0]; const n = xs.length - 1; if (x >= xs[n]) return ys[n]; let k = 1; while (xs[k] < x) k++; return ys[k - 1] + ((x - xs[k - 1]) / (xs[k] - xs[k - 1])) * (ys[k] - ys[k - 1]); };

  /* ---------- Figure 13.81 base curves Kb(M), digitised ---------- */
  const KB = {
    spill: [[0.14, 2.85], [0.2, 2.51], [0.25, 2.22], [0.3, 1.98], [0.35, 1.74], [0.4, 1.535], [0.45, 1.33], [0.5, 1.147], [0.55, 0.96], [0.6, 0.79], [0.65, 0.64], [0.7, 0.5], [0.75, 0.38], [0.8, 0.28], [0.85, 0.15], [0.9, 0.08], [0.95, 0.035], [1, 0]],
    w30: [[0.28, 2.17], [0.3, 2.08], [0.35, 1.87], [0.4, 1.645], [0.45, 1.42], [0.5, 1.231], [0.55, 1.04], [0.6, 0.87], [0.65, 0.71], [0.7, 0.56], [0.75, 0.43], [0.8, 0.31], [0.85, 0.19], [0.9, 0.1], [0.95, 0.04], [1, 0]],
    w90: [[0.3, 2.2], [0.35, 1.99], [0.4, 1.757], [0.45, 1.54], [0.5, 1.332], [0.55, 1.14], [0.6, 0.96], [0.65, 0.78], [0.7, 0.62], [0.75, 0.48], [0.8, 0.35], [0.85, 0.22], [0.9, 0.12], [0.95, 0.05], [1, 0]],
  };
  const ABUTMENTS = {
    spill: { label: 'Spill-through (sloping embankment)', curve: 'spill', froehlich: 0.55, riprap: [0.89, 0.61] },
    w45: { label: '45° or 60° wingwalls', curve: 'spill', froehlich: 0.82, riprap: [1.02, 0.69] },
    w30: { label: '30° wingwalls', curve: 'w30', froehlich: 0.82, riprap: [1.02, 0.69] },
    w90: { label: 'Vertical wall (90° wingwalls)', curve: 'w90', froehlich: 1.0, riprap: [1.02, 0.69] },
  };
  function kb(M, type, length) {
    const a = ABUTMENTS[type] || ABUTMENTS.spill, c = length > 60 ? 'spill' : a.curve, P = KB[c], sp = KB.spill;
    const at = (pts, m) => lerp(m, pts.map((p) => p[0]), pts.map((p) => p[1]));
    if (c !== 'spill' && M < P[0][0]) return at(sp, M) + (P[0][1] - at(sp, P[0][0])); // below the drawn start, keep the offset
    return at(P, M);
  }

  /* ---------- Figure 13.82 piers: chart A slope ΔK/J and the chart B σ(M) curve, digitised ---------- */
  const PIERS = {
    hpile: { label: 'H-pile bents', slope: 6.9, sig: 0 },
    sqpile: { label: 'Square pile bents', slope: 5.7, sig: 1 },
    cylpile: { label: 'Cylindrical pile bents', slope: 4.1, sig: 2 },
    sqdiag: { label: 'Square columns set diagonally', slope: 3.45, sig: 1 },
    twincyl: { label: 'Two cylinders, or two pointed columns with a web', slope: 2.89, sig: 3 },
    twinweb: { label: 'Two cylinders joined by a diaphragm', slope: 2.4, sig: 3 },
    wall: { label: 'Solid wall pier (oblong, round ends)', slope: 2.13, sig: 4 },
    single: { label: 'Single large cylinder', slope: 1.52, sig: 5 },
  };
  const SIG_M = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0];
  const SIG = [ // columns: H piles, square piles, cylinder piles, twin/web, oblong, single cylinder
    [0.535, 0.562, 0.588, 0.625, 0.671, 0.709], [0.578, 0.607, 0.639, 0.667, 0.709, 0.744], [0.642, 0.661, 0.693, 0.722, 0.759, 0.788],
    [0.686, 0.708, 0.741, 0.764, 0.794, 0.82], [0.741, 0.762, 0.791, 0.809, 0.836, 0.858], [0.784, 0.808, 0.831, 0.845, 0.867, 0.886],
    [0.828, 0.843, 0.857, 0.877, 0.895, 0.912], [0.872, 0.878, 0.883, 0.909, 0.922, 0.937], [0.925, 0.93, 0.935, 0.945, 0.952, 0.96],
    [0.95, 0.952, 0.956, 0.963, 0.968, 0.972], [0.972, 0.973, 0.975, 0.978, 0.98, 0.983], [0.988, 0.988, 0.989, 0.99, 0.991, 0.992], [1, 1, 1, 1, 1, 1]];
  const sigma = (M, type) => { const p = PIERS[type] || PIERS.wall; return lerp(M, SIG_M, SIG.map((r) => r[p.sig])); };
  /* Figure 13.80: straight lines from α2 = α1 at M = 1 to α2 ≈ 1 + 0.19 (α1 − 1) at M = 0.2 */
  const alpha2 = (a1, M) => 1 + (a1 - 1) * (0.19 + (0.81 * (Math.min(1, Math.max(0.2, M)) - 0.2)) / 0.8);

  /* Tables 13.55 and 13.56 (pier scour) */
  const NOSE = { square: ['Square nose', 1.1], round: ['Round nose', 1.0], circular: ['Circular cylinder', 1.0], sharp: ['Sharp nose', 0.9], group: ['Group of cylinders', 1.0] };
  const K2_ANG = [0, 15, 30, 45, 90], K2_LA = [4, 8, 12], K2_T = [[1, 1, 1], [1.5, 2, 2.5], [2, 2.5, 3.5], [2.3, 3.3, 4.3], [2.5, 3.9, 5]];
  const k2pier = (ang, La) => { const la = Math.min(12, Math.max(4, La || 4)); const col = K2_T.map((r) => lerp(la, K2_LA, r)); return lerp(Math.abs(ang || 0), K2_ANG, col); };
  const BED = { clear: ['Clear-water scour, plane bed or antidunes', 1.1], small: ['Small dunes (0.6–3 m high)', 1.1], medium: ['Medium dunes (3–9 m)', 1.2], large: ['Large dunes (over 9 m)', 1.3] };
  const fallVelocity = (D) => (1.65 * G * D * D) / (18 * NU + Math.sqrt(0.75 * 1.65 * G * D ** 3)); // Ferguson & Church (2004), natural sand

  /* ---------- cross-section geometry ---------- */
  function section(points) {
    const p = (points || []).map((q) => ({ x: num(q.x), z: num(q.z) })).filter((q) => q.x !== null && q.z !== null).sort((a, b) => a.x - b.x);
    return p.filter((q, i) => i === 0 || q.x > p[i - 1].x);
  }
  const zAt = (p, x) => lerp(x, p.map((q) => q.x), p.map((q) => q.z));
  /* area, wetted perimeter and top width of the part of the section between xa and xb below level WL */
  function props(p, WL, xa, xb) {
    let A = 0, P = 0, T = 0, dmax = 0;
    for (let i = 0; i < p.length - 1; i++) {
      let x1 = p[i].x, x2 = p[i + 1].x; const lo = Math.max(x1, xa), hi = Math.min(x2, xb); if (hi <= lo) continue;
      const z1 = zAt(p, lo), z2 = zAt(p, hi); x1 = lo; x2 = hi;
      const d1 = WL - z1, d2 = WL - z2, dx = x2 - x1, L = Math.hypot(dx, z2 - z1);
      if (d1 >= 0 && d2 >= 0) { A += ((d1 + d2) / 2) * dx; P += L; T += dx; }
      else if (d1 > 0 || d2 > 0) { const dp = Math.max(d1, d2), t = dp / (dp - Math.min(d1, d2)); A += (dp / 2) * dx * t; P += L * t; T += dx * t; }
      dmax = Math.max(dmax, d1, d2);
    }
    if (p.length && xa <= p[0].x && WL > p[0].z) P += WL - p[0].z; // vertical wall at a surveyed end that is under water
    if (p.length && xb >= p[p.length - 1].x && WL > p[p.length - 1].z) P += WL - p[p.length - 1].z;
    return { A, P, T, R: P > 0 ? A / P : 0, dmax };
  }
  const conv = (s, n) => (s.A > 0 && s.P > 0 ? (s.A * s.R ** (2 / 3)) / n : 0);
  function subsections(p, WL, b, n) {
    const x0 = p[0].x, xn = p[p.length - 1].x, parts = [['left', x0, b.xL, n.nL], ['channel', b.xL, b.xR, n.nC], ['right', b.xR, xn, n.nR]];
    return parts.map(([name, a, c, nn]) => { const s = props(p, WL, a, c); return { name, a, b: c, n: nn, ...s, K: conv(s, nn) }; });
  }
  /* conveyance of the part of the section between xa and xb, split at the bank stations so each part keeps its own n */
  function convBetween(p, WL, xa, xb, b, n) {
    const x0 = p[0].x, xn = p[p.length - 1].x, parts = [[x0, b.xL, n.nL], [b.xL, b.xR, n.nC], [b.xR, xn, n.nR]];
    let K = 0, A = 0; for (const [a, c, nn] of parts) { const lo = Math.max(a, xa), hi = Math.min(c, xb); if (hi > lo) { const s = props(p, WL, lo, hi); K += conv(s, nn); A += s.A; } }
    return { K, A };
  }
  function normalStage(p, Q, S, b, n) {
    const zmin = Math.min(...p.map((q) => q.z)); let lo = zmin + 1e-6, hi = zmin + 1;
    const q = (WL) => subsections(p, WL, b, n).reduce((s, x) => s + x.K, 0) * Math.sqrt(S);
    let k = 0; while (q(hi) < Q && k++ < 60) hi += (hi - zmin);
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (q(m) < Q) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /* ---------- the bridge check ---------- */
  function analyse(inp, Qover) {
    const w = [], p = section(inp.points);
    if (p.length < 3) return { ok: false, warnings: ['Enter at least three cross-section points (chainage and level), across the river and both floodplains.'] };
    const Q = Qover ?? num(inp.Q), S = num(inp.S) !== null ? num(inp.S) / 100 : null;
    const b = { xL: num(inp.xL), xR: num(inp.xR) }, n = { nL: num(inp.nL) ?? 0.06, nC: num(inp.nC) ?? 0.035, nR: num(inp.nR) ?? 0.06 };
    let aL = num(inp.aL), aR = num(inp.aR);
    if (!Q || Q <= 0) return { ok: false, warnings: ['Enter the design discharge, or estimate the design flood above with a bridge as the structure type.'] };
    if (!S || S <= 0) return { ok: false, warnings: ['Enter the river (energy) slope at the crossing.'] };
    if (b.xL === null || b.xR === null || b.xR <= b.xL) return { ok: false, warnings: ['Enter the left and right bank chainages of the main channel (left less than right).'] };
    if (aL === null || aR === null || aR <= aL) return { ok: false, warnings: ['Enter the chainages of the left and right abutments (the bridge opening), left less than right.'] };
    const x0 = p[0].x, xn = p[p.length - 1].x; aL = Math.max(aL, x0); aR = Math.min(aR, xn);
    if (b.xL < x0 || b.xR > xn) w.push('A bank chainage lies outside the surveyed section.');
    // normal stage and the approach section
    const WL = normalStage(p, Q, S, b, n), sub = subsections(p, WL, b, n), K1 = sub.reduce((s, x) => s + x.K, 0), A4 = sub.reduce((s, x) => s + x.A, 0);
    if (WL > p[0].z || WL > p[p.length - 1].z) w.push(`The normal water level ${WL.toFixed(2)} m is above the end of the surveyed section: extend the survey across the whole floodplain (the ends are treated as vertical walls).`);
    const alpha1 = K1 > 0 ? sub.reduce((s, x) => s + (x.A > 0 ? x.K ** 3 / x.A ** 2 : 0), 0) / (K1 ** 3 / A4 ** 2) : 1;
    const ch = sub[1], Qch = (ch.K / K1) * Q;
    // the opening
    const open = convBetween(p, WL, aL, aR, b, n), Ka = convBetween(p, WL, x0, aL, b, n).K, Kc = convBetween(p, WL, aR, xn, b, n).K;
    const Ksum = Ka + open.K + Kc, M = open.K / Ksum, Qa = (Ka / Ksum) * Q, Qc = (Kc / Ksum) * Q, Qb = Q - Qa - Qc; // eq. 13.119 with K1 = Ka + Kb + Kc
    const op = props(p, WL, aL, aR), An2 = op.A, Vn2 = Q / An2, length = aR - aL;
    const ecc = Math.max(Qa, Qc) > 0.001 * Q ? 1 - Math.min(Qa, Qc) / Math.max(Qa, Qc) : 0;
    if (ecc > 0.8 && M < 0.95) w.push(`The crossing is eccentric (e = ${ecc.toFixed(2)}: one floodplain carries much more of the blocked flow). Add ΔKe from Figure 13.83 in the extra coefficient field.`);
    // piers
    const N = Math.max(0, Math.round(num(inp.piers) ?? 0)), Wp = num(inp.pierWidth) ?? 0, pt = PIERS[inp.pierType] ? inp.pierType : 'wall';
    const piers = []; for (let i = 1; i <= N; i++) { const x = aL + (i * length) / (N + 1), zb = zAt(p, x); piers.push({ x, zb, h: Math.max(0, WL - zb) }); }
    const Ap = piers.reduce((s, q) => s + Wp * q.h, 0), J = An2 > 0 ? Ap / An2 : 0, dK = PIERS[pt].slope * J;
    if (J > 0.18) w.push(`The pier area ratio J = ${J.toFixed(3)} is beyond Figure 13.82 (0.18); the line has been extended.`);
    if (N && M < 0.4) w.push('M is below 0.40, beyond Figure 13.82(B): σ has been taken at M = 0.40.');
    const sig = N ? sigma(M, pt) : 1, dKp = N && Wp ? sig * dK : 0;
    const Kb = kb(M, inp.abutment, length), dKe = num(inp.dKe) ?? 0, Kstar = Kb + dKp + dKe;
    if (M < 0.14) w.push('M is below 0.14, beyond Figure 13.81: the opening is far too short; lengthen the bridge.');
    const a2 = alpha2(alpha1, M), vh = (Vn2 * Vn2) / (2 * G);
    let h1 = Kstar * a2 * vh, A1 = A4;
    for (let i = 0; i < 30; i++) { A1 = subsections(p, WL + h1, b, n).reduce((s, x) => s + x.A, 0); const h = Kstar * a2 * vh + alpha1 * ((An2 / A4) ** 2 - (An2 / A1) ** 2) * vh; if (Math.abs(h - h1) < 1e-6) { h1 = h; break; } h1 = h; }
    const firstOnly = M > 0.7 && Vn2 < 2 && Kstar * vh < 0.15;
    const upWL = WL + h1, Fr2 = Vn2 / Math.sqrt(G * (An2 / Math.max(op.T, 1e-9)));
    return { ok: true, warnings: w, p, Q, S, b, n, aL, aR, length, WL, sub, K1, A4, alpha1, Qch, ch, M, Qa, Qb, Qc, ecc, An2, Vn2, Topen: op.T, yOpen: An2 / Math.max(op.T, 1e-9), dmaxOpen: op.dmax, Fr2,
      N, Wp, pierType: pt, piers, Ap, J, dK, sigma: sig, dKp, Kb, dKe, Kstar, alpha2: a2, vh, h1, A1, firstOnly, upWL };
  }

  function scour(r, inp) {
    const w = [], D50 = num(inp.D50) !== null ? num(inp.D50) / 1000 : null;
    if (!D50 || D50 <= 0) return { ok: false, warnings: ['Enter the median size D50 of the river bed material to estimate scour.'] };
    const ch = r.ch, y1 = ch.T > 0 ? ch.A / ch.T : 0, V1 = ch.A > 0 ? r.Qch / ch.A : 0, W1 = ch.T;
    const Vc = 6.19 * y1 ** (1 / 6) * D50 ** (1 / 3), live = V1 >= Vc;
    const W2 = Math.max(0.1, r.Topen - r.N * r.Wp), y0 = r.yOpen, Q2 = r.Qb;
    // live-bed (Laursen) and clear-water contraction scour
    const Vstar = Math.sqrt(G * y1 * r.S), T = fallVelocity(D50), ratio = Vstar / T, k1 = ratio < 0.5 ? 0.59 : ratio <= 2 ? 0.64 : 0.69;
    const y2live = y1 * (Q2 / r.Qch) ** (6 / 7) * (W1 / W2) ** k1;
    const Dm = 1.25 * Math.max(D50, 0.0002), y2clear = ((0.0077 * Q2 * Q2) / (Dm ** (2 / 3) * W2 * W2)) ** (3 / 7);
    const y2 = live ? y2live : y2clear, ysC = Math.max(0, y2 - y0);
    if (live && y2clear < y2live) w.push(`If the bed is armoured by coarse material the clear-water equation, which gives ${Math.max(0, y2clear - y0).toFixed(2)} m, may govern (cl. 13.7.16.10.2 notes).`);
    // pier scour (HEC-18 / CSU)
    const nose = NOSE[inp.nose] ? inp.nose : 'round', ang = num(inp.attack) ?? 0, Lp = num(inp.pierLength) ?? r.Wp, K3 = (BED[inp.bed] || BED.clear)[1];
    const K1p = Math.abs(ang) > 5 ? 1 : NOSE[nose][1], K2p = k2pier(ang, r.Wp ? Lp / r.Wp : 4);
    const piers = r.piers.map((q) => {
      const y = q.h, V = y > 0 ? r.Vn2 * (y / r.yOpen) ** (2 / 3) : 0, Fr = y > 0 ? V / Math.sqrt(G * y) : 0;
      let ys = y > 0 && r.Wp > 0 ? 2.0 * K1p * K2p * K3 * r.Wp ** 0.65 * y ** 0.35 * Fr ** 0.43 : 0; const cap = (Fr <= 0.8 ? 2.4 : 3.0) * r.Wp; const capped = nose === 'round' || nose === 'circular' ? ys > cap : false; if (capped && Math.abs(ang) <= 5) ys = cap;
      return { ...q, y, V, Fr, ys, capped };
    });
    // abutment scour (Froehlich), each side where the embankment blocks flow
    const ab = ABUTMENTS[inp.abutment] || ABUTMENTS.spill, theta = num(inp.theta) ?? 90, K2a = (theta / 90) ** 0.13;
    const side = (xa, xb, Qe, name) => {
      const s = props(r.p, r.WL, xa, xb); if (s.T < 0.5 || s.A <= 0 || Qe <= 0) return { name, ys: 0, blocked: false };
      const ya = s.A / s.T, Ve = Qe / s.A, Fr = Ve / Math.sqrt(G * ya), ys = ya * (2.27 * ab.froehlich * K2a * (s.T / ya) ** 0.43 * Fr ** 0.61 + 1);
      return { name, blocked: true, L: s.T, Ae: s.A, ya, Qe, Ve, Fr, ys };
    };
    const abL = side(r.p[0].x, r.aL, r.Qa, 'Left'), abR = side(r.aR, r.p[r.p.length - 1].x, r.Qc, 'Right');
    const deg = num(inp.degradation) ?? 0, pmax = piers.reduce((m, q) => (q.ys > (m ? m.ys : -1) ? q : m), null);
    const pierLevel = piers.length ? Math.min(...piers.map((q) => q.zb - deg - ysC - q.ys)) : null;
    const abLevel = (s, x) => (s.blocked ? zAt(r.p, x) - deg - ysC - s.ys : null);
    // riprap
    const Sg = num(inp.Sg) ?? 2.65, K1r = nose === 'square' ? 1.7 : 1.5, K2r = num(inp.K2r) ?? 1.7, Vdes = K1r * K2r * r.Vn2;
    const d50pier = (0.692 * Vdes * Vdes) / ((Sg - 1) * 2 * G);
    const yA = r.yOpen, FrA = r.Vn2 / Math.sqrt(G * yA), kA = FrA <= 0.8 ? ab.riprap[0] : ab.riprap[1];
    const d50ab = FrA <= 0.8 ? (yA * kA * (r.Vn2 * r.Vn2) / (G * yA)) / (Sg - 1) : (yA * kA * ((r.Vn2 * r.Vn2) / (G * yA)) ** 0.14) / (Sg - 1);
    return { ok: true, warnings: w, D50, y1, V1, W1, Vc, live, W2, y0, Q2, Vstar, T, ratio, k1, y2live, y2clear, y2, ysC, nose, K1p, K2p, K3, Lp, piers, pmax, abL, abR, deg, pierLevel,
      abLevelL: abLevel(abL, r.aL), abLevelR: abLevel(abR, r.aR), K1a: ab.froehlich, K2a, Sg, K1r, K2r, Vdes, d50pier, yA, FrA, kA, d50ab };
  }

  function check(inp, ctx) {
    ctx = ctx || {};
    const Qd = num(inp.Q) ?? ctx.Q ?? null, Qchk = num(inp.Qc) ?? ctx.Qc ?? null;
    const d = analyse(inp, Qd); if (!d.ok) return d;
    const c = Qchk && Qchk > Qd ? analyse(inp, Qchk) : null;
    const lim = num(inp.bwLimit) ?? 0.5, fbReq = num(inp.freeboard) ?? 1.5, soffit = num(inp.soffit), road = num(inp.road);
    const gov = c && c.ok ? c : d;
    const fb = soffit !== null ? soffit - d.upWL : null, bwOk = gov.h1 <= lim + 1e-9, fbOk = fb === null ? null : fb >= fbReq - 1e-9;
    const pressure = soffit !== null && gov.upWL >= soffit, overtop = road !== null && gov.upWL >= road;
    const w = [...d.warnings];
    if (pressure) w.push(`The ${c ? 'check' : 'design'} flood reaches the soffit: the flow becomes pressure flow, which Bradley's method does not cover. Raise the deck or lengthen the opening (cl. 13.7.5.4.2 E).`);
    if (overtop) w.push('The approach water level is above the road level: the road will be overtopped; check the weir flow over the approaches or raise the road.');
    if (d.Fr2 >= 1) w.push('The flow through the opening is supercritical or critical (Type II flow, cl. 13.7.14): the subcritical backwater curves do not apply.');
    const sc = scour(d, inp);
    const minSoffit = d.upWL + fbReq;
    return { ok: true, warnings: w, d, c: c && c.ok ? c : null, gov, lim, fbReq, soffit, road, fb, bwOk, fbOk, pressure, overtop, minSoffit, sc, pass: bwOk && fbOk !== false && !pressure && !overtop };
  }

  /* shortest opening (abutments moved out evenly from the channel centre in 1 m steps) that keeps the backwater within the limit */
  function shortestOpening(inp, ctx) {
    const p = section(inp.points); const xL = num(inp.xL), xR = num(inp.xR); if (p.length < 3 || xL === null || xR === null) return null;
    const mid = (xL + xR) / 2, x0 = p[0].x, xn = p[p.length - 1].x, maxHalf = Math.max(mid - x0, xn - mid);
    for (let half = Math.max(2, Math.ceil((xR - xL) / 4)); half <= maxHalf + 1; half += 1) {
      const t = { ...inp, aL: String(Math.max(x0, mid - half)), aR: String(Math.min(xn, mid + half)), soffit: '', road: '' };
      const r = check(t, ctx); if (!r.ok) return null;
      if (r.gov.h1 <= r.lim + 1e-9 && r.d.Fr2 < 1) return { aL: +t.aL, aR: +t.aR, length: +t.aR - +t.aL, r, soffit: Math.ceil((r.d.upWL + r.fbReq) * 20) / 20 };
    }
    return null;
  }

  /* example (made up): a river crossing on a collector road */
  function example() {
    return { title: 'Bridge over the Ofin tributary at km 4+120 (example)', Q: '350', Qc: '450', S: '0.15',
      points: [[0, 106.0], [15, 104.2], [45, 103.4], [80, 103.0], [96, 102.8], [100, 101.2], [104, 99.6], [110, 99.1], [116, 99.0], [122, 99.4], [126, 101.0], [130, 102.9], [160, 103.3], [200, 103.8], [225, 106.0]].map(([x, z]) => ({ x: String(x), z: String(z) })),
      xL: '98', xR: '128', nL: '0.06', nC: '0.035', nR: '0.07', aL: '86', aR: '146', abutment: 'spill', piers: '2', pierWidth: '1.0', pierLength: '8', pierType: 'wall', nose: 'round', attack: '0',
      dKe: '', soffit: '106.0', road: '107.2', freeboard: '1.5', bwLimit: '0.5', D50: '0.8', bed: 'clear', degradation: '0.3', theta: '90', Sg: '2.65', K2r: '1.7' };
  }

  const api = { KB, ABUTMENTS, kb, PIERS, sigma, alpha2, NOSE, k2pier, BED, fallVelocity, section, zAt, props, subsections, convBetween, normalStage, analyse, scour, check, shortestOpening, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeoBridge = api;
})(typeof window !== 'undefined' ? window : this);

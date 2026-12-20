/* GeoLab pavement rehabilitation and overlay design. No DOM; used by the page and the tests.
     Source:   TRL Overseas Road Note 18 (1999), A guide to the pavement evaluation and maintenance of bitumen-surfaced
               roads in tropical and sub-tropical countries.
     Survey:   detailed condition survey in blocks (ch. 4, Tables 1–3): crack type, intensity 0–5, position, width 1–4,
               extent 1–3; rut depth (circled where shoving); potholes and patching, bleeding, fretting, loss of stone,
               edge failures (F, S) and drainage. Localised surfacing defects, Tables 6 and 7.
     Causes:   initial deterioration by the flow charts of Figures 8.1–8.8 (paras 8.4–8.29); treatments Tables 10 and 11.
     Strength: deflection beam (Appendix C): transient deflection = mean of the loading and recovery deflections, duplicate
               tests within Table C1, standard axle 6350 kg (62.3 kN), standard temperature 35 °C at 40 mm depth with a
               project correction; survey and homogeneous sections by cumulative sums, CoV, representative deflection
               = mean + 1.3 s (90th percentile, Appendix D).
     Design:   deflection approach (paras 9.11–9.14): rut depth against deflection, best-fit line and 90% confidence limit,
               critical deflection at the critical rut (10 mm asphalt, 15 mm thin seal), criterion line through the
               traffic to date (Figure 9.1), overlay T = (0.036 + 0.818 Dr − Dd) / (0.0027 Dr) (eq. 3, valid for
               Dr 0.25–1.2 mm and T 40–150 mm). Structural approach (paras 7.11, 9.8–9.9): SN = 0.0394 Σ ai di (eq. 1),
               SNC (eq. 2), AASHTO 1993 required SN for the future traffic, overlay = (SNf − SNeff) / (0.0394 a).
     The slope of the deflection–traffic criterion (log–log) defaults to −0.2438, the form of the Asphalt Institute
     MS-17 (1983) curve cited in ORN 18 para 9.11; replace it with a local criterion where one has been established. */
(function (root) {
  'use strict';
  const GP = typeof module !== 'undefined' && module.exports ? require('./pave.js') : root.GeoPave;
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  /* chainage "6+050" or metres */
  const chp = (c) => { if (c === null || c === undefined || c === '') return null; const m = String(c).trim().match(/^(\d+)\s*\+\s*(\d+(?:\.\d+)?)$/); return m ? +m[1] * 1000 + +m[2] : num(c); };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const sdev = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const pct = (a, p) => { const v = a.slice().sort((x, y) => x - y); if (!v.length) return null; const r = (p / 100) * (v.length - 1), lo = Math.floor(r), hi = Math.ceil(r); return v[lo] + (r - lo) * (v[hi] - v[lo]); };

  /* ---------- Student t (interpolated on 1/df) ---------- */
  const T90 = [[1, 3.078], [2, 1.886], [3, 1.638], [4, 1.533], [5, 1.476], [6, 1.44], [7, 1.415], [8, 1.397], [9, 1.383], [10, 1.372], [12, 1.356], [15, 1.341], [20, 1.325], [25, 1.316], [30, 1.31], [40, 1.303], [60, 1.296], [120, 1.289], [Infinity, 1.282]];
  const T975 = [[1, 12.706], [2, 4.303], [3, 3.182], [4, 2.776], [5, 2.571], [6, 2.447], [7, 2.365], [8, 2.306], [9, 2.262], [10, 2.228], [12, 2.179], [15, 2.131], [20, 2.086], [25, 2.06], [30, 2.042], [40, 2.021], [60, 2.0], [120, 1.98], [Infinity, 1.96]];
  function tval(T, df) {
    if (df < 1) return null;
    for (let k = 1; k < T.length; k++) if (df <= T[k][0]) { const [d0, t0] = T[k - 1], [d1, t1] = T[k], u = (1 / df - 1 / d0) / ((d1 === Infinity ? 0 : 1 / d1) - 1 / d0); return t0 + u * (t1 - t0); }
    return T[T.length - 1][1];
  }

  /* ---------- condition survey (ch. 4) ---------- */
  const CRACK_TYPES = { L: 'Longitudinal', T: 'Transverse', B: 'Block', C: 'Crocodile', P: 'Parabolic' };
  const INTENSITY = { 0: '0 no cracks', 1: '1 single crack', 2: '2 more than one, not connected', 3: '3 more than one, interconnected', 4: '4 crocodile cracking', 5: '5 severe crocodile, blocks rocking' };
  const POSITION = { V: 'Vergeside wheelpath', O: 'Offside wheelpath', CW: 'Entire carriageway' };
  const WIDTH = { 1: '1 below 1 mm', 2: '2 1–3 mm', 3: '3 over 3 mm', 4: '4 spalled' };
  const EXTENT = { 1: '1 below 10%', 2: '2 10–50%', 3: '3 over 50%' };
  const EXTENT_MID = { 1: 5, 2: 30, 3: 75 }; // % of the block, Table 3 bands
  const ext = (v) => EXTENT_MID[num(v)] || 0;
  /* localised surfacing defects, Table 6 (thin seal) and Table 7 (asphalt); extent as % of the length */
  const LOCAL = {
    fret: { label: 'Fretting / stripping', seal: ['Local patching (a fog spray may rejuvenate the surface)', 'Surface dressing or slurry seal'], asphalt: ['Local patching (a proprietary rejuvenator may prevent further fretting)', 'Patching followed by surface dressing or slurry seal'] },
    bleed: { label: 'Bleeding / fatting-up', seal: ['No action (heated aggregate locally if skid resistance is poor)', 'Additional tests required (paras 7.14–7.17)'], asphalt: ['No action (heated fine aggregate locally if skid resistance is poor)', 'Additional tests required to establish the cause; when severe, the surfacing may have to be removed before resurfacing'] },
    stone: { label: 'Loss of stone', seal: ['No action (heated aggregate locally if skid resistance is poor)', 'Additional tests required (paras 7.14–7.17)'], asphalt: null },
    pot: { label: 'Potholes and patching', any: 'Patch. Potholes result from other failures such as cracking and deformation: additional tests will usually be necessary' },
    edge: { label: 'Edge failures', any: 'Patch the road and reconstruct the shoulder' },
  };
  function surveySummary(blocks, o, from, to) {
    o = o || {}; const L = num(o.block) || 100, crit = num(o.critRut) || (o.surf === 'seal' ? 15 : 10);
    const B = (blocks || []).map((b) => ({ ...b, x: chp(b.ch) })).filter((b) => b.x !== null && (from === undefined || (b.x >= from - 1e-9 && b.x < to - 1e-9) || (to !== undefined && b.x === to && from === to)));
    if (!B.length) return { n: 0 };
    const len = B.length * L, share = (fn) => (100 * B.reduce((s, b) => s + fn(b) / 100, 0)) / B.length;
    const ci = (b) => num(b.ci) || 0, cx = (b) => (ci(b) > 0 ? ext(b.cx) || 30 : 0);
    const types = {}, posn = {};
    B.forEach((b) => { if (ci(b) > 0 && b.ctype) types[b.ctype] = (types[b.ctype] || 0) + cx(b); if (ci(b) > 0 && b.pos) posn[b.pos] = (posn[b.pos] || 0) + cx(b); });
    const top = (o2) => { const e = Object.entries(o2).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : null; };
    const ruts = B.map((b) => num(b.rut)).filter((v) => v !== null);
    const r = { n: B.length, len, from: Math.min(...B.map((b) => b.x)), to: Math.max(...B.map((b) => b.x)) + L,
      crack: share(cx), crack3: share((b) => (ci(b) >= 3 ? cx(b) : 0)), crack4: share((b) => (ci(b) >= 4 ? cx(b) : 0)), maxCi: Math.max(...B.map(ci)), types, ctype: top(types), pos: top(posn),
      rut: ruts.length ? { n: ruts.length, mean: mean(ruts), max: Math.max(...ruts), p90: pct(ruts, 90), over: ruts.filter((v) => v > crit).length, overPct: (100 * ruts.filter((v) => v > crit).length) / ruts.length, crit } : null,
      shove: B.filter((b) => b.shove === true || b.shove === 'true').length,
      pot: share((b) => ext(b.pot)), bleed: share((b) => ext(b.bleed)), fret: share((b) => ext(b.fret)), stone: share((b) => ext(b.stone)), edge: share((b) => (b.edge ? ext(b.edgeX) || 30 : 0)),
      drain: B.filter((b) => b.drain === true || b.drain === 'true').length };
    // patching before an overlay: areas with crack intensity 3 or greater (para 9.16), as a share of the area
    r.patch3 = r.crack3;
    const sf = o.surf === 'seal' ? 'seal' : 'asphalt';
    r.local = Object.entries(LOCAL).map(([k, D]) => { const p = r[k]; if (!(p > 0)) return null; const t = D.any || (D[sf] ? D[sf][p < 10 ? 0 : 1] : null); return t ? { k, label: D.label, pct: p, treat: t } : null; }).filter(Boolean);
    if (r.drain) r.local.push({ k: 'drain', label: 'Poor drainage', pct: (100 * r.drain) / B.length, treat: 'Clear and repair the side drains, cut-off drains and culverts before other works (para 4.27)' });
    return r;
  }

  /* ---------- deflection beam (Appendix C) ---------- */
  const TABLE_C1 = [[0.1, 0.02], [0.3, 0.03], [0.5, 0.04], [1.0, 0.05], [Infinity, 0.06]];
  const repeatLimit = (m) => TABLE_C1.find((r) => m <= r[0] + 1e-9)[1];
  const STD_AXLE = 62.3; // kN, 6350 kg rear axle
  function beamTest(r0, rm, rf, ratio) {
    const a = num(r0) ?? 0, m = num(rm), z = num(rf);
    if (m === null) return null;
    const load = ratio * (m - a), rec = z === null ? load : ratio * (m - z);
    return { load, rec, d: (load + rec) / 2, plastic: z !== null && z - a < -Math.max(0.02, 0.25 * (m - a)) };
  }
  function beam(p, o) {
    o = o || {}; const ratio = num(o.ratio) || 2, P = num(o.load) || STD_AXLE, k = num(o.tcoef) || 0, Ts = num(o.tstd) ?? 35;
    const w = [];
    let tests;
    if (o.entry === 'defl') tests = [num(p.rmax), num(p.rmaxb)].filter((v) => v !== null).map((d) => ({ d, plastic: false }));
    else tests = [beamTest(p.r0, p.rmax, p.rf, ratio), beamTest(p.r0b, p.rmaxb, p.rfb, ratio)].filter(Boolean);
    if (!tests.length) return { ok: false, ch: chp(p.ch) };
    const raw = mean(tests.map((t) => t.d));
    let rep = null;
    if (tests.length > 1) { const diff = Math.abs(tests[0].d - tests[1].d), lim = repeatLimit(raw); rep = { diff, lim, ok: diff <= lim + 1e-9 }; if (!rep.ok) w.push(`Tests differ by ${diff.toFixed(2)} mm (limit ${lim} mm, Table C1): carry out a third test.`); }
    const plastic = tests.some((t) => t.plastic); if (plastic) w.push('High negative final reading: plastic flow of the surfacing (Appendix C); the deflection is less than the true value.');
    const dn = raw * (STD_AXLE / P), T = num(p.T), dT = T !== null && k ? dn * (1 + k * (Ts - T)) : dn;
    return { ok: true, ch: chp(p.ch), wp: p.wp || 'V', tests: tests.map((t) => t.d), raw, rep, plastic, dn, d: dT, T, rut: num(p.rut), excl: p.excl === true || p.excl === 'true', warnings: w };
  }

  /* ---------- homogeneous sections (Appendix D) ---------- */
  const homog = (cov) => (cov < 0.2 ? 'good' : cov <= 0.3 ? 'moderate' : 'poor');
  /* cumulative sums of the deviations from the mean, S_i = x_i − x_m + S_(i−1) (Appendix D); the section boundaries are where
     the slope of S changes: found by splitting at the largest |S| while the two parts differ significantly (t test at 5%,
     difference over 15% of the mean) and each keeps at least minPts points */
  function cusumSplit(s, minPts) {
    const v = s.map((p) => p.v), m = mean(v); let acc = 0; const z = s.map((p) => ({ x: p.x, z: (acc += p.v - m) }));
    const cut = [];
    const split = (i0, i1) => {
      const part = v.slice(i0, i1), mm = mean(part); if (part.length < 2 * minPts) return;
      let a = 0, best = -1, bi = -1;
      for (let i = 0; i < part.length - 1; i++) { a += part[i] - mm; if (i + 1 >= minPts && part.length - i - 1 >= minPts && Math.abs(a) > best) { best = Math.abs(a); bi = i + 1; } }
      if (bi < 0) return;
      const A = part.slice(0, bi), B = part.slice(bi), ma = mean(A), mb = mean(B), sa = sdev(A), sb = sdev(B);
      const se = Math.sqrt((sa * sa) / A.length + (sb * sb) / B.length), t = se > 0 ? Math.abs(ma - mb) / se : Infinity;
      if (t > tval(T975, A.length + B.length - 2) && Math.abs(ma - mb) > 0.15 * mm) { split(i0, i0 + bi); cut.push(i0 + bi); split(i0 + bi, i1); }
    };
    split(0, v.length);
    return { z, mean: m, bounds: [0, ...cut.sort((a, b) => a - b), v.length] };
  }
  /* series [{x, v, excl}] -> sections; breaks: chainages (m) where new sections start */
  function sections(series, breaks, minPts) {
    const s = series.filter((p) => p.x !== null && p.v !== null).sort((a, b) => a.x - b.x);
    if (!s.length) return { z: [], list: [] };
    const used = s.filter((p) => !p.excl), cs = cusumSplit(used.length ? used : s, minPts || 3);
    let starts;
    const bk = (breaks || []).filter((x) => x !== null && x > s[0].x && x <= s[s.length - 1].x).sort((a, b) => a - b);
    if (bk.length) starts = [s[0].x, ...bk];
    else { const u = used.length ? used : s; starts = cs.bounds.slice(0, -1).map((i) => u[i].x); starts[0] = s[0].x; }
    const end = s[s.length - 1].x;
    const list = starts.map((x0, k) => {
      const x1 = k < starts.length - 1 ? starts[k + 1] : end, last = k === starts.length - 1;
      const pts = s.filter((p) => p.x >= x0 - 1e-9 && (last ? p.x <= x1 + 1e-9 : p.x < x1 - 1e-9));
      const v = pts.filter((p) => !p.excl).map((p) => p.v), m = mean(v), sd = sdev(v), cov = m ? sd / m : null;
      return { i: k, from: x0, to: x1, len: x1 - x0, n: v.length, excluded: pts.filter((p) => p.excl).length, mean: m, sd, cov, homog: cov === null ? null : homog(cov), Dr: m === null ? null : m + 1.3 * sd, max: v.length ? Math.max(...v) : null };
    }).filter((x) => x.n > 0);
    return { z: cs.z, mean: cs.mean, list };
  }

  /* ---------- deflection approach (paras 9.11–9.14) ---------- */
  function linreg(P) {
    const n = P.length; if (n < 3) return null;
    const mx = mean(P.map((p) => p[0])), my = mean(P.map((p) => p[1]));
    const sxx = P.reduce((s, p) => s + (p[0] - mx) ** 2, 0), sxy = P.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), syy = P.reduce((s, p) => s + (p[1] - my) ** 2, 0);
    if (!(sxx > 0)) return null;
    const b = sxy / sxx, a = my - b * mx, sse = Math.max(0, syy - b * sxy), s = Math.sqrt(sse / (n - 2)), r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    const tStat = r * Math.sqrt((n - 2) / Math.max(1e-12, 1 - r * r));
    return { n, a, b, s, r, r2: r * r, tStat, mx, sxx };
  }
  /* rut depth against deflection: best fit and the one-sided 90% limit parallel to it (Figure 9.1) */
  function calibrate(points, critRut) {
    const P = points.filter((p) => p.d !== null && p.rut !== null && !p.excl).map((p) => [p.d, p.rut]);
    const L = linreg(P);
    if (!L) return { ok: false, n: P.length, warnings: ['Enter the rut depth at three or more deflection points to calibrate the critical deflection (para 9.12).'] };
    const t90 = tval(T90, L.n - 2), tc = tval(T975, L.n - 2), sig = Math.abs(L.tStat) > tc && L.b > 0;
    const off = t90 * L.s, Dc = L.b > 0 ? (critRut - L.a - off) / L.b : null;
    const w = [];
    if (!sig) w.push(`Rut depth is not significantly related to deflection (r = ${L.r.toFixed(2)}, n = ${L.n}): the rutting is probably not caused by a lack of overall strength (para 8.6), and the deflection approach does not apply without a local criterion.`);
    if (Dc !== null && !(Dc > 0)) w.push('The 90% limit reaches the critical rut depth at zero deflection: check the rut and deflection data.');
    return { ok: true, ...L, t90, tc, sig, off, critRut, Dc: Dc !== null && Dc > 0 ? Dc : null, warnings: w };
  }
  /* criterion line through (N0, Dc): log D = log Dc + beta (log N − log N0) */
  const critD = (Dc, N0, beta, N) => Dc * (N / N0) ** beta;
  const capacity = (Dc, N0, beta, Dr) => N0 * (Dr / Dc) ** (1 / beta);
  const overlayT = (Dr, Dd) => (0.036 + 0.818 * Dr - Dd) / (0.0027 * Dr); // mm, eq. 3

  /* ---------- structural approach ---------- */
  const snOf = (layers) => 0.0394 * layers.reduce((s, L) => s + (num(L.a) || 0) * (num(L.D) || 0) * (num(L.m) ?? 1), 0);
  const snc = (SN, cbr) => (cbr > 0 ? SN + 3.51 * Math.log10(cbr) - 0.85 * Math.log10(cbr) ** 2 - 1.43 : null);
  const EXIST_TYPES = {
    ac: { label: 'Asphalt surfacing (existing)', a: 0.3 }, sd: { label: 'Surface dressing (existing)', a: 0 }, bb: { label: 'Bituminous base (existing)', a: 0.25 },
    g80: { label: 'Granular base (crushed stone or gravel)', a: 0.12 }, cb: { label: 'Cement-stabilised base', a: 0.15 }, g30: { label: 'Granular sub-base', a: 0.1 }, cs: { label: 'Stabilised sub-base', a: 0.12 }, g15: { label: 'Selected fill / capping', a: 0.07 },
  };

  /* ---------- causes: Figures 8.1–8.8 ---------- */
  const Q = {
    dirDiff: 'Is the past directional traffic loading significantly different?',
    dirRut: 'Is there a significant difference in the rutting for each direction that relates to the past loading?',
    rutDefl: 'Is there a relation between rut depth and maximum deflection (or modified structural number)?',
    rutSurf: 'Is the rutting confined to the surfacing (transverse core profile, Figure 4.6)?',
    inSpec: 'Is the surfacing material within the specification (cores and laboratory tests)?',
    thin: 'Is the thickness of the roadbase or sub-base substantially less than specified?',
    weak: 'Is the strength of the roadbase or sub-base substantially less than specified?',
    weakLayer: 'Which layer is too weak?',
    overlay: 'Is it the original surfacing or an overlay (reseal)?',
    refl: 'Are they reflection cracks (cores through the cracks, para 8.16)?',
    ctype: 'Type of cracking?',
    braking: 'Are the failures confined to areas of severe acceleration or braking?',
    short: 'Are they short cracks in the wheelpath?',
    bond: 'Is there a poor bond between the surfacing and the underlying layer?',
    flex: 'Is there a relation between radius of curvature or deflection and the occurrence of cracking?',
    joint: 'Are the cracks at the centreline joint or alongside road markings?',
    withT: 'Are the longitudinal cracks associated with transverse cracks?',
    stab: 'Is there a chemically stabilised roadbase or sub-base?',
    reflStab: 'Are they reflection cracks from a lower pavement layer?',
    withL: 'Are the transverse cracks associated with longitudinal cracks?',
    irregular: 'Are the cracks irregularly spaced at more than 20 m?',
    fullWidth: 'Do the cracks extend the full width of the road?',
    sealCause: 'Cause of the non-wheelpath cracking in the seal (para 8.29)?',
  };
  const OPTS = { overlay: { orig: 'Original surfacing', overlay: 'Overlay or reseal' }, ctype: CRACK_TYPES, weakLayer: { base: 'Roadbase', subbase: 'Sub-base' }, sealCause: { refl: 'Reflection cracking from a stabilised layer', subgrade: 'Subgrade movement' } };
  const MODES = { rut: 'Rutting without shoving', shove: 'Rutting with shoving', wpc: 'Wheelpath cracking', nwpc: 'Non-wheelpath cracking' };
  const CAUSE = {
    secondary: ['8.1', 'secondary compaction of one or more pavement layers by traffic (para 8.6)'],
    overload: ['8.1', 'excessive traffic loading and/or inadequate pavement layer thickness for the subgrade strength (para 8.5)'],
    inapprop_surf: ['8.2', 'inappropriate surfacing material for the temperature and/or loading regime'],
    poor_surf: ['8.2', 'poor quality surfacing material'],
    wheel_loads: ['8.2', 'excessive wheel loads'],
    base_thin: ['8.2', 'inadequate roadbase and/or sub-base: too thin'],
    base_weak: ['8.2', 'inadequate roadbase: too weak'],
    subbase_weak: ['8.2', 'inadequate sub-base: too weak'],
    reflection: ['8.3–8.5', 'inappropriate construction technique: cracks in the underlying layer reflecting through the overlay (para 8.16)'],
    slip_local: ['8.3', 'slippage caused by localised inappropriate construction technique (para 8.15)'],
    slip_general: ['8.3', 'slippage caused by general inappropriate construction technique (para 8.15)'],
    fatigue_top: ['8.3, 8.6', 'the beginnings of fatigue cracking: short longitudinal cracks that start at the top of the surfacing as the binder ages (para 8.10)'],
    subgrade_move: ['8.3, 8.6', 'subgrade movement: long longitudinal cracks, often with a vertical step across the crack (para 8.23)'],
    poor_bond: ['8.3, 8.4', 'inappropriate construction technique: poor bond between the surfacing and the underlying layer (para 8.14)'],
    flexure: ['8.3', 'excessive flexure of the surfacing (para 8.11)'],
    flexure_seal: ['8.4', 'excessive flexure of the surfacing by traffic, exacerbated by hardening of the binder in the seal (para 8.17)'],
    poor_mat: ['8.3', 'premature cracking from poor surfacing material (para 8.13)'],
    joint_long: ['8.6', 'thermal stresses at the centreline joint or alongside road markings (para 8.21)'],
    structures: ['8.7', 'differential movements at structures such as culverts (para 8.25)'],
    joint_trans: ['8.7', 'thermal stresses at construction joints'],
    thermal_t: ['8.7', 'thermal or shrinkage stresses (para 8.26)'],
    refl_t: ['8.7', 'reflection cracking from the stabilised layer (para 8.24)'],
    refl_l: ['8.5', 'reflection of longitudinal cracks through the overlay'],
    refl_b: ['8.8', 'reflection cracking from the stabilised layer (para 8.27)'],
    thermal_b: ['8.8', 'thermal or shrinkage stresses (para 8.27)'],
    croc: ['para 8.28', 'a fault in the production or construction of the surfacing'],
    refl_seal: ['para 8.29', 'reflection cracking from a stabilised layer'],
  };
  const CRACK_REMEDIAL = 'Remove areas of cracking of intensity 3 or greater and patch. Chase out cracks more than 3 mm wide and seal with proprietary crack sealant';
  const SEAL_REMEDIAL = 'Remove areas of cracking of intensity 4 or greater and patch. Chase out any cracks more than 3 mm wide and seal with proprietary crack sealant';
  const CHASE3 = 'Chase out cracks more than 3 mm wide and seal with proprietary crack sealant';
  /* [failure, remedial treatment, new surfacing, comments, flags] */
  const T11 = {
    secondary: ['Rutting without shoving: secondary compaction', '', 'Thin overlay', ''],
    overload: ['Rutting without shoving: excessive traffic loading or inadequate pavement thickness', 'Reflection crack treatment if necessary (para 9.16)', 'Regulating layer followed by a strengthening overlay', '', { strengthen: true }],
    inapprop_surf: ['Rutting with shoving: inappropriate surfacing material', 'Remove surfacing that has failed', 'Replace with new asphalt surfacing material', 'ORN 31 gives a mix design for severe loading; many authorities use bitumen modifiers (Table 11 note 1)'],
    poor_surf: ['Rutting with shoving: surfacing out of specification', 'Remove surfacing that has failed', 'Replace with new asphalt surfacing material', ''],
    base_thin: ['Inadequate roadbase: too thin', 'Remove surfacing and increase the thickness of roadbase with a granular overlay', 'Asphalt surfacing', ''],
    base_weak: ['Inadequate roadbase: too weak', 'Remove surfacing. Replace or modify existing roadbase', 'Asphalt surfacing', 'Existing roadbase may be suitable for mechanical stabilisation or modification with lime or cement'],
    subbase_weak: ['Inadequate sub-base: too weak', '—', '—', 'Regard the sub-base as subgrade and re-design the pavement accordingly (Table 10)', { redesign: true }],
    wheel_loads: ['Rutting with shoving: excessive wheel loads', 'Remove surfacing and replace or modify the existing roadbase, or add a bituminous roadbase', 'Asphalt surfacing', 'Table 11 has no row for this cause: treatment as Table 10, with an asphalt surfacing. Check the existing roadbase is suitable as sub-base, or for stabilisation with cement'],
    slip_local: ['Wheelpath cracking: isolated slippage', 'Remove affected surfacing and patch', '', ''],
    slip_general: ['Wheelpath cracking: extensive slippage', 'Remove surfacing and replace', 'Asphalt surfacing', ''],
    fatigue_top: ['Wheelpath cracking: cracks confined to the top of the surfacing', '', 'Double surface dressing (note 3)', ''],
    poor_bond: ['Wheelpath cracking: poor bond', 'Remove affected surfacing and patch', '', 'Where the failures are extensive the surfacing will need to be removed and the road resurfaced with asphalt'],
    poor_mat: ['Wheelpath cracking: poor surfacing material', CRACK_REMEDIAL, 'Double surface dressing or asphalt surfacing (note 3)', 'Where the failures are extensive the surfacing will need to be removed and the road resurfaced with asphalt'],
    flexure: ['Wheelpath cracking: fatigue cracking', CRACK_REMEDIAL, 'Double surface dressing or asphalt surfacing (note 3)', 'Where the failures are extensive check whether the road needs strengthening', { check: true }],
    reflection: ['Reflection cracking', CRACK_REMEDIAL, 'Double surface dressing or asphalt surfacing (note 3)', 'If a crack relief interlayer is to be used under an asphalt surfacing then areas of crack intensity 4 or greater should be removed and patched'],
    joint_long: ['Longitudinal cracks at construction joints and road markings', 'Chase out cracks and seal with proprietary crack sealant', '', ''],
    subgrade_move: ['Longitudinal cracks: subgrade movement', 'Immediately chase out and seal all cracks with proprietary crack sealant to prevent the ingress of water', '', 'Seal the pavement with a double surface dressing after the crack development has stabilised (note 3)'],
    refl_l: ['Longitudinal reflection cracks', CHASE3, 'Double surface dressing if reflection cracking has an extent greater than 1 (note 3)', ''],
    structures: ['Transverse cracks at construction joints and structures', 'Chase out cracks and seal with proprietary crack sealant', '', ''],
    joint_trans: ['Transverse cracks at construction joints and structures', 'Chase out cracks and seal with proprietary crack sealant', '', ''],
    thermal_t: ['Transverse cracks: thermal or shrinkage cracks', CHASE3, 'Double surface dressing (note 3)', ''],
    refl_t: ['Transverse reflection cracks', CHASE3, 'Double surface dressing if reflection cracking has an extent greater than 1 (note 3)', ''],
    thermal_b: ['Block cracking: thermal or shrinkage cracks', CHASE3, 'Double surface dressing (note 3)', 'If block cracking is severe then the surfacing will need to be removed and replaced'],
    refl_b: ['Block cracking: reflection cracks', CHASE3, 'Double surface dressing if reflection cracking has an extent greater than 1 (note 3)', 'If block cracking is severe then the surfacing will need to be removed and replaced'],
    croc: ['Crocodile cracking (not in the wheelpaths, no rutting)', 'Remove surfacing', 'Asphalt surfacing', 'Confirm the production or construction fault by destructive sampling and testing (para 8.28)'],
  };
  const T10 = {
    secondary: ['Rutting without shoving: secondary compaction', '', 'Thin overlay', ''],
    overload: ['Rutting without shoving: excessive traffic loading or inadequate pavement thickness', '', 'Regulating layer followed by a strengthening overlay', '', { strengthen: true }],
    wheel_loads: ['Rutting with shoving: excessive wheel loads', 'Remove surfacing and replace or modify existing roadbase; or add a bituminous roadbase', 'Double surface dressing', 'Existing roadbase may be suitable for stabilisation with cement. With a bituminous roadbase, check the existing roadbase is suitable for sub-base'],
    base_thin: ['Inadequate roadbase: too thin', 'Remove surfacing and increase roadbase thickness with granular overlay', 'Double surface dressing', ''],
    base_weak: ['Inadequate roadbase: too weak', 'Remove surfacing and replace or modify existing roadbase, or remove surfacing and construct new roadbase', 'Double surface dressing', 'Existing roadbase may be suitable for mechanical stabilisation or modification with lime or cement; if replaced, check that it is suitable to be reworked for a sub-base'],
    subbase_weak: ['Inadequate sub-base: too weak', '—', '—', 'Regard the sub-base as subgrade and re-design the pavement accordingly', { redesign: true }],
    poor_bond: ['Wheelpath cracking: poor bond', 'Remove surfacing where the bond is poor and patch', '', ''],
    flexure_seal: ['Wheelpath cracking: excessive flexure exacerbated by age hardening of the binder', SEAL_REMEDIAL, 'Surface dressing (note 3)', 'Check whether the road needs strengthening', { check: true }],
    reflection: ['Reflection cracking', SEAL_REMEDIAL, 'Surface dressing (note 3)', ''],
    refl_seal: ['Non-wheelpath reflection cracking', 'Chase out any cracks more than 3 mm wide and seal with proprietary crack sealant', 'Surface dressing if reflection cracking has extent greater than 1 (note 3)', ''],
    subgrade_move: ['Non-wheelpath cracking: subgrade movement', 'Immediately chase out and seal all cracks to prevent the ingress of water', '', 'Seal the pavement with a double surface dressing after crack development has stabilised (note 3)'],
  };
  const NOTE3 = 'Note 3: some organisations have shown that fabrics improve the performance of surface dressings; introduce these techniques on a pilot scale first.';

  function diagnose(q) {
    q = q || {}; const seal = q.surf === 'seal', path = [];
    const A = (k) => { const v = q[k]; if (v !== undefined && v !== null && v !== '') path.push([k, v]); return v === undefined || v === null || v === '' ? null : v; };
    const need = (k) => ({ ok: false, need: k, path });
    const done = (key) => { const c = CAUSE[key], T = (seal ? T10 : T11)[key] || T11[key] || T10[key]; return { ok: true, key, fig: c[0], cause: c[1], treat: T ? { failure: T[0], remedial: T[1], surfacing: T[2], comment: T[3], flags: T[4] || {} } : null, path }; };
    const block = () => { const s = A('stab'); if (s === null) return need('stab'); if (s === 'yes') { const r = A('reflStab'); if (r === null) return need('reflStab'); if (r === 'yes') return done('refl_b'); } return done('thermal_b'); };
    const trans = () => { const s = A('stab'); if (s === null) return need('stab'); if (s === 'yes') { const r = A('reflStab'); if (r === null) return need('reflStab'); if (r === 'yes') return done('refl_t'); }
      const l = A('withL'); if (l === null) return need('withL'); if (l === 'yes') return block();
      const g = A('irregular'); if (g === null) return need('irregular'); if (g === 'yes') { const fw = A('fullWidth'); if (fw === null) return need('fullWidth'); return done(fw === 'yes' ? 'structures' : 'joint_trans'); } return done('thermal_t'); };
    const sealNw = () => { const c = A('sealCause'); if (c === null) return need('sealCause'); return done(c === 'refl' ? 'refl_seal' : 'subgrade_move'); };
    const mode = A('mode'); if (mode === null) return need('mode');
    if (mode === 'rut') {
      const d = A('dirDiff'); if (d === null) return need('dirDiff');
      if (d === 'yes') { const r = A('dirRut'); if (r === null) return need('dirRut'); if (r === 'yes') return done('overload'); }
      const rd = A('rutDefl'); if (rd === null) return need('rutDefl'); return done(rd === 'yes' ? 'overload' : 'secondary');
    }
    if (mode === 'shove') {
      if (!seal) { const c = A('rutSurf'); if (c === null) return need('rutSurf'); if (c === 'yes') { const s = A('inSpec'); if (s === null) return need('inSpec'); return done(s === 'yes' ? 'inapprop_surf' : 'poor_surf'); } }
      const t = A('thin'); if (t === null) return need('thin'); if (t === 'yes') return done('base_thin');
      const w = A('weak'); if (w === null) return need('weak'); if (w === 'yes') { const l = A('weakLayer'); if (l === null) return need('weakLayer'); return done(l === 'subbase' ? 'subbase_weak' : 'base_weak'); }
      return done('wheel_loads');
    }
    if (mode === 'wpc') {
      const o = A('overlay'); if (o === null) return need('overlay');
      if (o === 'overlay') { const r = A('refl'); if (r === null) return need('refl'); if (r === 'yes') return done('reflection'); }
      const t = A('ctype'); if (t === null) return need('ctype');
      if (seal) { if (t === 'T' || t === 'B') return sealNw(); const b = A('bond'); if (b === null) return need('bond'); return done(b === 'yes' ? 'poor_bond' : 'flexure_seal'); }
      if (t === 'P') { const b = A('braking'); if (b === null) return need('braking'); return done(b === 'yes' ? 'slip_local' : 'slip_general'); }
      if (t === 'L') { const s = A('short'); if (s === null) return need('short'); return done(s === 'yes' ? 'fatigue_top' : 'subgrade_move'); }
      if (t === 'C') { const b = A('bond'); if (b === null) return need('bond'); if (b === 'yes') return done('poor_bond'); const fl = A('flex'); if (fl === null) return need('flex'); return done(fl === 'yes' ? 'flexure' : 'poor_mat'); }
      return t === 'T' ? trans() : block();
    }
    if (mode === 'nwpc') {
      if (seal) return sealNw();
      const o = A('overlay'); if (o === null) return need('overlay');
      if (o === 'overlay') { const r = A('refl'); if (r === null) return need('refl'); if (r === 'yes') { const t = A('ctype'); if (t === null) return need('ctype'); return done(t === 'L' ? 'refl_l' : t === 'T' ? 'refl_t' : t === 'B' ? 'refl_b' : 'reflection'); } }
      const t = A('ctype'); if (t === null) return need('ctype');
      if (t === 'L') { const j = A('joint'); if (j === null) return need('joint'); if (j === 'yes') return done('joint_long'); const w = A('withT'); if (w === null) return need('withT'); if (w === 'yes') return block(); const s = A('short'); if (s === null) return need('short'); return done(s === 'yes' ? 'fatigue_top' : 'subgrade_move'); }
      if (t === 'T') return trans();
      if (t === 'B') return block();
      if (t === 'C') return done('croc');
      const b = A('braking'); if (b === null) return need('braking'); return done(b === 'yes' ? 'slip_local' : 'slip_general');
    }
    return need('mode');
  }

  /* ---------- the whole design ---------- */
  function design(inp) {
    inp = inp || {};
    const seal = inp.surf === 'seal', critRut = num(inp.critRut) || (seal ? 15 : 10), beta = num(inp.beta) ?? -0.2438;
    const N0 = num(inp.N0), Nf = num(inp.Nf), w = [];
    const o = { ratio: inp.ratio, load: inp.load, tcoef: inp.tcoef, tstd: inp.tstd, entry: inp.entry };
    const pts = (inp.points || []).map((p) => beam(p, o)).filter((p) => p.ok && p.ch !== null);
    // larger deflection of either wheelpath at each chainage (Appendix D)
    const byCh = {}; pts.forEach((p) => { const c = byCh[p.ch], ex = (c && c.excl) || p.excl; if (!c || p.d > c.d) byCh[p.ch] = { x: p.ch, v: p.d, d: p.d, wp: p.wp, excl: ex }; else c.excl = ex; });
    const chain = Object.values(byCh).sort((a, b) => a.x - b.x);
    const breaks = String(inp.breaks || '').split(/[,;\s]+/).map(chp).filter((x) => x !== null && Number.isFinite(x));
    const sec = sections(chain, breaks, num(inp.minPts) || 3);
    const calib = calibrate(pts, critRut);
    const DcIn = num(inp.Dc), Dc = DcIn ?? (calib.ok && calib.sig ? calib.Dc : null);
    const hasCrit = Dc !== null && N0 > 0 && Nf > 0 && beta < 0;
    const Dd = hasCrit ? critD(Dc, N0, beta, N0 + Nf) : null;
    if (pts.length && !hasCrit) {
      if (Dc === null) w.push(calib.ok && !calib.sig ? 'Critical deflection: rut depth is not related to deflection here, so enter a critical deflection from roads of similar construction in the region, or use the structural approach.' : 'Enter the rut depths at the deflection points (or a critical deflection) to use the deflection approach.');
      if (!(N0 > 0)) w.push('Enter the traffic carried to date (esa since construction, para 3.2) to calibrate the deflection criterion.');
      if (!(Nf > 0)) w.push('Enter the future design traffic (or the traffic on the Pavement design tab).');
    }
    // structural approach
    const layers = (inp.layers || []).filter((L) => num(L.D) > 0);
    const SNeff = layers.length ? snOf(layers) : null, aOl = num(inp.aOl) || 0.44;
    const ZR = GP.RELIABILITY[num(inp.R) ?? 90] ?? -1.282, S0 = num(inp.S0) ?? 0.45, dPSI = (num(inp.p0) ?? 4.2) - (num(inp.pt) ?? 2.0);
    const cbrAt = (x0, x1) => { const v = (inp.cbrPts || []).filter((p) => p.x !== null && p.x >= x0 - 1e-9 && p.x <= x1 + 1e-9).map((p) => p.v); return v.length ? { cbr: pct(v, 10), n: v.length, from: 'DCP' } : null; };
    const cbrAll = num(inp.cbr) !== null ? { cbr: num(inp.cbr), from: 'entered' } : (inp.cbrPts || []).length ? { cbr: pct(inp.cbrPts.map((p) => p.v), 10), n: inp.cbrPts.length, from: 'DCP (all points)' } : null;
    const structural = (cb) => {
      if (SNeff === null || !cb || !(cb.cbr > 0) || !(Nf > 0)) return null;
      const MR = GP.mrFromCbr(cb.cbr, inp.mrMethod), SNf = GP.solveSN(Nf * 1e6, MR, ZR, S0, dPSI);
      if (SNf === null) return null;
      const ol = SNf - SNeff;
      // traffic the existing structure carries by AASHTO 1993: a sound road that has carried more than this shows the method is conservative
      const cap = 10 ** GP.log10W18(SNeff, MR, ZR, S0, dPSI) / 1e6;
      return { cbr: cb.cbr, cbrFrom: cb.from, n: cb.n, MR, SNf, SNeff, SNC: snc(SNeff, cb.cbr), ol: ol > 0 ? ol / (0.0394 * aOl) : 0, olSN: ol, cap, remaining: N0 > 0 ? cap - N0 : null };
    };
    // sections: by deflection, or one section over the survey
    let list = sec.list;
    if (!list.length && (inp.blocks || []).length) {
      const xs = inp.blocks.map((b) => chp(b.ch)).filter((x) => x !== null), L = num(inp.block) || 100;
      if (xs.length) list = [{ i: 0, from: Math.min(...xs), to: Math.max(...xs) + L, len: Math.max(...xs) + L - Math.min(...xs), n: 0 }];
    }
    const survOpt = { block: inp.block, critRut, surf: inp.surf };
    const stab = layers.some((L) => L.type === 'cb' || L.type === 'cs') ? 'yes' : 'no';
    const width = num(inp.width), density = num(inp.density) || 2.35;
    /* design basis (ORN 18 para 9.2: use the method shown to predict the present performance): deflection approach when it is calibrated, else structural */
    const basis = inp.basis && inp.basis !== 'auto' ? inp.basis : hasCrit ? 'defl' : 'struct';
    const out = list.map((s, k) => {
      const last = k === list.length - 1, surv = surveySummary(inp.blocks, survOpt, s.from, last ? s.to + (num(inp.block) || 100) : s.to);
      const r = { ...s, surv };
      if (s.Dr !== undefined && s.Dr !== null && hasCrit) {
        r.Dd = Dd; r.capacity = capacity(Dc, N0, beta, s.Dr); r.remaining = r.capacity - N0;
        const T = overlayT(s.Dr, Dd); r.Tdefl = T > 0 ? T : 0; r.TdeflRaw = T;
        r.warn = [];
        if (s.Dr < 0.25 || s.Dr > 1.2) r.warn.push(`Representative deflection ${s.Dr.toFixed(2)} mm is outside 0.25–1.2 mm, the range of eq. 3.`);
        if (s.homog === 'poor') r.warn.push(`CoV ${s.cov.toFixed(2)} (poor homogeneity): split the section, or mark very high points for special treatment.`);
      } else r.warn = s.homog === 'poor' ? [`CoV ${s.cov.toFixed(2)} (poor homogeneity): split the section, or mark very high points for special treatment.`] : [];
      r.struct = structural(cbrAt(s.from, s.to) || cbrAll);
      // causes
      const sv = surv.n ? surv : null;
      const autoMode = !sv ? '' : sv.rut && (sv.rut.over > 0 || sv.rut.p90 >= 0.75 * critRut) ? (sv.shove ? 'shove' : 'rut') : sv.crack >= 10 ? (sv.pos === 'CW' ? 'nwpc' : 'wpc') : '';
      const auto = { surf: inp.surf, mode: autoMode, overlay: inp.overlay || '', ctype: sv && sv.ctype ? sv.ctype : '', stab, rutDefl: calib.ok ? (calib.sig ? 'yes' : 'no') : '' };
      const user = (inp.diag || [])[k] || {};
      const q = { ...auto }; Object.entries(user).forEach(([kk, v]) => { if (v !== '' && v !== null && v !== undefined) q[kk] = v; });
      r.auto = auto; r.q = q; r.diag = diagnose(q);
      // adopted treatment
      const flags = r.diag.ok && r.diag.treat ? r.diag.treat.flags : {};
      const Tst = r.struct ? r.struct.ol : 0, Td = r.Tdefl || 0;
      const B = basis === 'defl' && r.Tdefl === undefined ? (r.struct ? 'struct' : 'none') : basis === 'struct' && !r.struct ? (r.Tdefl !== undefined ? 'defl' : 'none') : basis;
      const Tb = B === 'defl' ? Td : B === 'struct' ? Tst : B === 'max' ? Math.max(Td, Tst) : 0, need = Tb > 0;
      const strengthen = need || !!flags.strengthen;
      let T = Tb; if (strengthen && T < 40) T = 40; T = strengthen ? Math.ceil(T / 5) * 5 : 0;
      r.adopt = { basis: B, strengthen, T, governs: !need ? (flags.strengthen ? 'minimum' : null) : B === 'max' ? (Td >= Tst ? 'defl' : 'struct') : B, recon: T > 150, patch: sv ? sv.patch3 : 0 };
      if (width && s.len) r.qty = { area: width * s.len, overlayT: T ? (T / 1000) * width * s.len * density : 0, patch: sv ? ((sv.patch3 / 100) * width * s.len) : 0 };
      return r;
    });
    if (!pts.length && !(inp.blocks || []).length) return { ok: false, warnings: ['Enter the condition survey and the deflection survey.'] };
    if (SNeff === null) w.push('Enter the existing pavement layers (from DCP tests and trial pits) for the structural check.');
    return { ok: true, basis, seal, critRut, beta, N0, Nf, pts, chain, z: sec.z, zMean: sec.mean, calib, Dc, DcFrom: DcIn !== null ? 'entered' : Dc !== null ? 'calibrated' : null, Dd, hasCrit, SNeff, aOl, sections: out, surv: surveySummary(inp.blocks, survOpt), warnings: [...w, ...(pts.flatMap((p) => p.warnings.map((x) => `${(p.ch / 1000).toFixed(3).replace('.', '+')} ${p.wp}: ${x}`)))] };
  }

  /* ---------- example data (made up) ---------- */
  function example() {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const gauss = () => { let s = 0; for (let k = 0; k < 6; k++) s += rnd(); return (s - 3) / Math.sqrt(0.5); };
    const zone = (x) => (x < 6750 ? [0.42, 0.05] : x < 7400 ? [0.76, 0.08] : [0.57, 0.05]);
    const points = [];
    for (let x = 6000; x <= 8000; x += 50) ['V', 'O'].forEach((wp) => {
      const [m, s] = zone(x), d = Math.max(0.15, m + s * gauss() - (wp === 'O' ? 0.03 : 0)), T = 30 + Math.round(10 * rnd());
      const r0 = (Math.round(100 * rnd()) / 1000).toFixed(2), half = d / 2, rmax = (+r0 + half).toFixed(2), rf = Math.max(0, +r0 + 0.01 * Math.round(2 * gauss()) / 2).toFixed(2);
      const rut = Math.max(1, 2 + 9 * d + 1.1 * gauss());
      points.push({ ch: String(x), wp, r0, rmax, rf, r0b: '', rmaxb: '', rfb: '', T: String(T), rut: wp === 'V' ? rut.toFixed(0) : '', excl: false });
    });
    const blocks = [];
    for (let x = 6000; x < 8000; x += 100) {
      const z = x < 6750 ? 0 : x < 7400 ? 2 : 1;
      blocks.push(z === 0 ? { ch: String(x), ctype: x % 300 === 0 ? 'L' : '', ci: x % 300 === 0 ? '1' : '0', pos: x % 300 === 0 ? 'V' : '', cw: x % 300 === 0 ? '1' : '', cx: x % 300 === 0 ? '1' : '', rut: String(3 + (x / 100) % 3), shove: false, pot: '', bleed: '', fret: x === 6400 ? '1' : '', stone: '', edge: '', edgeX: '', drain: false }
        : z === 2 ? { ch: String(x), ctype: 'C', ci: x % 200 === 0 ? '4' : '3', pos: 'V', cw: '2', cx: x % 200 === 0 ? '3' : '2', rut: String(9 + (x / 100) % 4), shove: false, pot: x === 7100 ? '1' : '', bleed: '', fret: '', stone: '', edge: x === 7200 ? 'F' : '', edgeX: x === 7200 ? '1' : '', drain: x === 7200 }
          : { ch: String(x), ctype: 'L', ci: '2', pos: 'V', cw: '1', cx: '2', rut: String(5 + (x / 100) % 2), shove: false, pot: '', bleed: '', fret: '', stone: '', edge: '', edgeX: '', drain: false });
    }
    return { surf: 'asphalt', overlay: 'orig', width: '7.3', block: '100', entry: 'dial', ratio: '2', load: '62.3', tcoef: '', tstd: '35', critRut: '', beta: '', Dc: '', N0: '0.8', Nf: '', breaks: '', minPts: '3',
      cbr: '', aOl: '0.44', points, blocks,
      layers: [{ type: 'ac', D: '50', a: '0.30', m: '1.0' }, { type: 'g80', D: '150', a: '0.13', m: '1.0' }, { type: 'g30', D: '200', a: '0.11', m: '1.0' }], basis: 'auto',
      diag: [{}, { dirDiff: 'no' }, { short: 'yes' }] };
  }

  const api = { chp, CRACK_TYPES, INTENSITY, POSITION, WIDTH, EXTENT, EXTENT_MID, LOCAL, surveySummary, TABLE_C1, repeatLimit, STD_AXLE, beam, sections, homog, linreg, calibrate, tval, T90, T975, critD, capacity, overlayT, snOf, snc, EXIST_TYPES,
    Q, OPTS, MODES, CAUSE, T10, T11, NOTE3, diagnose, design, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoRehab = api;
})(typeof window !== 'undefined' ? window : globalThis);

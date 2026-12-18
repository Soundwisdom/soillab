/* GeoLab boreholes and foundation design engine. No DOM; used by the page and the tests.
   Sources (each function names its own):
     SPT: BS EN ISO 22476-3:2005 (Annex A energy and rod length), Skempton (1986) borehole diameter and Dr,
          Liao & Whitman (1986) overburden factor, Peck, Hanson & Thornburn as fitted by Wolff (1989),
          Hatanaka & Uchida (1996), Stroud (1974) and Stroud & Butler (1975) for clays, BS 8002:1994 for phi'crit.
     Bearing: BS EN 1997-1:2004 Annex D (also used with a global factor, BS 8004), UK National Annex for DA1.
     Settlement: Burland & Burbidge (1985) for sands and gravels; one-dimensional (mv) method with Boussinesq stresses for clays.
     Piles: FHWA-IF-99-025 (O'Neill & Reese 1999) for bored piles; API RP 2A-WSD (2000) for driven piles. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const GW = 9.81, rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
  const interp = (tab, x) => {
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [x0, y0] = tab[i - 1], [x1, y1] = tab[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
    return tab[tab.length - 1][1];
  };
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;

  /* Soil and rock types for the log. kind sets how the stratum is analysed. Unit weights (kN/m³) are typical values
     (BS 8002:1994 Table 1 range); replace them with measured values. */
  const SOILS = {
    topsoil: { label: 'Topsoil', kind: 'cohesive', g: 17, gs: 18 },
    fill: { label: 'Made ground / fill', kind: 'granular', g: 18, gs: 19 },
    clay: { label: 'Clay', kind: 'cohesive', g: 18.5, gs: 19.5 },
    silt: { label: 'Silt', kind: 'cohesive', g: 18, gs: 19 },
    sand: { label: 'Sand', kind: 'granular', g: 18, gs: 20 },
    gravel: { label: 'Gravel', kind: 'granular', g: 19, gs: 21 },
    laterite: { label: 'Lateritic gravel', kind: 'granular', g: 19.5, gs: 21 },
    residual: { label: 'Residual soil / completely weathered rock', kind: 'granular', g: 19, gs: 20.5 },
    peat: { label: 'Peat / organic soil', kind: 'cohesive', g: 11, gs: 11.5 },
    rock: { label: 'Rock', kind: 'rock', g: 23, gs: 24 },
  };
  const KINDS = { cohesive: 'Cohesive (clay, silt)', granular: 'Granular (sand, gravel)', rock: 'Rock' };

  /* ---------- SPT (BS EN ISO 22476-3) ---------- */
  /* t: { s1, s2 seating blows; b1..b4 test blows per 75 mm; n: N entered directly; pen: test drive (mm) when stopped short of 300 mm } */
  function sptN(t) {
    const pen = num(t.pen), direct = num(t.n);
    const b = [t.b1, t.b2, t.b3, t.b4].map(num), k = b.filter((x) => x !== null).length;
    let blows, drive;
    if (direct !== null) { blows = direct; drive = pen !== null && pen > 0 && pen < 300 ? pen : 300; }
    else if (k) { blows = b.reduce((a, x) => a + (x || 0), 0); drive = pen !== null && pen > 0 && pen < 300 ? pen : k * 75; }
    else return { N: null, reported: '', refusal: false };
    /* A test stopped short of 300 mm is reported as blows/drive. For correlations it is extrapolated to 300 mm and
       limited to 50, so that refusal in very dense soil or rock does not give unrealistically high parameters. */
    const refusal = drive < 300, extrap = refusal ? (blows * 300) / drive : blows;
    return { N: refusal ? Math.min(extrap, Math.max(50, blows)) : blows, extrap, blows, drive, refusal, reported: refusal ? `${blows}/${Math.round(drive)}` : String(blows) };
  }
  /* Rod length factor, BS EN ISO 22476-3 Annex A (Table A.1) */
  const rodFactor = (len) => (len > 10 ? 1.0 : len > 6 ? 0.95 : len > 4 ? 0.85 : 0.75);
  /* Borehole diameter factor, Skempton (1986) */
  const holeFactor = (d) => (!d || d <= 115 ? 1.0 : d <= 150 ? 1.05 : 1.15);
  /* N60 = N × (ER/60) × λ × Cb */
  function n60(N, depth, bh) {
    if (N === null) return null;
    const er = num(bh.er) ?? 60, stick = num(bh.stickup) ?? 1.0;
    return N * (er / 60) * rodFactor(depth + stick) * holeFactor(num(bh.diameter));
  }
  /* (N1)60 = CN × N60, CN = (100/σ'v)^0.5 ≤ 1.7 (Liao & Whitman 1986; cap as Youd et al. 2001) */
  const cn = (sv) => (sv > 0 ? Math.min(1.7, Math.sqrt(100 / sv)) : 1.7);
  /* Sands: Dr (%) from (N1)60 / Dr² ≈ 60 (Skempton 1986) */
  const drSand = (n160) => Math.min(100, 100 * Math.sqrt(Math.max(0, n160) / 60));
  /* Sands: φ' (degrees) */
  const PHI_METHODS = {
    pht: { label: 'Peck, Hanson & Thornburn (Wolff 1989)', fn: (n) => 27.1 + 0.3 * n - 0.00054 * n * n },
    hu: { label: 'Hatanaka & Uchida (1996)', fn: (n) => Math.sqrt(20 * n) + 20 },
  };
  const phiSand = (n160, method) => (n160 === null ? null : Math.min(45, (PHI_METHODS[method] || PHI_METHODS.pht).fn(Math.max(0, Math.min(n160, 60)))));
  /* Clays: cu = f1 × N60 (Stroud 1974). f1 against PI read from Stroud's figure; 5.0 when PI is not known. */
  const F1 = [[15, 6.5], [20, 5.6], [25, 5.0], [30, 4.7], [40, 4.4], [65, 4.3]];
  const f1 = (pi) => (pi === null ? 5.0 : interp(F1, pi));
  /* Clays: mv = 1 / (f2 × N60) m²/MN (Stroud & Butler 1975). f2 (MN/m²) read from their figure: approximate. */
  const F2 = [[10, 0.8], [20, 0.6], [30, 0.5], [40, 0.45], [60, 0.43]];
  const f2 = (pi) => (pi === null ? 0.5 : interp(F2, pi));
  /* Clays: φ'crit = 42° − 12.5 log10(PI), BS 8002:1994, for 5 < PI < 100 */
  const phiCrit = (pi) => (pi === null || pi <= 5 ? null : 42 - 12.5 * Math.log10(Math.min(pi, 100)));

  /* Characteristic value: a cautious estimate of the mean, Xm − 0.5 s (Schneider 1999). With fewer than three results, the lowest. */
  function charValue(vals) {
    const v = vals.filter((x) => x !== null && Number.isFinite(x));
    if (!v.length) return { n: 0, mean: null, sd: null, min: null, max: null, k: null };
    const m = mean(v), sd = v.length > 1 ? Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1)) : 0;
    const min = Math.min(...v), max = Math.max(...v);
    return { n: v.length, mean: m, sd, min, max, k: v.length >= 3 ? m - 0.5 * sd : min };
  }

  /* ---------- borehole profile ---------- */
  /* strata: [{ bottom, soil, desc, gamma, gsat, pi, cu, phi, c, mv, qa, qb, qs }] in order; top of each = bottom of the one above */
  function strata(bh) {
    let top = 0; const out = [];
    (bh.strata || []).forEach((s, i) => {
      const bottom = num(s.bottom); if (bottom === null || bottom <= top) return;
      const T = SOILS[s.soil] || SOILS.clay;
      out.push({ i, top, bottom, soil: s.soil in SOILS ? s.soil : 'clay', kind: s.kind && KINDS[s.kind] ? s.kind : T.kind, desc: s.desc || '', uscs: s.uscs || '',
        gamma: num(s.gamma) ?? T.g, gsat: num(s.gsat) ?? T.gs, src: s });
      top = bottom;
    });
    return out;
  }
  /* Water level for design (m below ground): the shallowest standing level, else the shallowest strike */
  function waterLevel(bh) {
    const v = [num(bh.waterStanding), num(bh.waterStruck)].filter((x) => x !== null);
    return v.length ? v[0] : null;
  }
  /* Total and effective vertical stress (kPa) at depth z; zw = water depth, null = no water */
  function stress(st, z, zw) {
    let sv = 0;
    const layer = (a, b, L) => {
      if (b <= a) return;
      if (zw === null || b <= zw) sv += L.gamma * (b - a);
      else if (a >= zw) sv += L.gsat * (b - a);
      else sv += L.gamma * (zw - a) + L.gsat * (b - zw);
    };
    if (!st.length) return { sv: 0, u: 0, se: 0 };
    st.forEach((L) => layer(L.top, Math.min(L.bottom, z), L));
    const last = st[st.length - 1]; if (z > last.bottom) layer(last.bottom, z, last);
    const u = zw === null || z <= zw ? 0 : GW * (z - zw);
    return { sv, u, se: sv - u };
  }
  const stratumAt = (st, z) => st.find((L) => z >= L.top && z < L.bottom) || (st.length && z >= st[st.length - 1].bottom ? st[st.length - 1] : st[0]);

  /* SPT and lab results with corrections, by stratum, and the parameters for design.
     opts: { phiMethod, zw } */
  function analyseBorehole(bh, opts = {}) {
    const st = strata(bh), zw = opts.zw !== undefined ? opts.zw : waterLevel(bh), warnings = [];
    const tests = (bh.tests || []).map((t, i) => {
      const depth = num(t.depth); if (depth === null) return null;
      const L = stratumAt(st, depth), s = sptN(t), sv = stress(st, depth, zw);
      const N60 = s.N === null ? null : n60(s.N, depth, bh), n160 = N60 === null ? null : N60 * cn(sv.se);
      const pi = L ? num(L.src.pi) : null;
      return { i, depth, type: t.type || 'SPT', stratum: L ? L.i : null, kind: L ? L.kind : null, ...s, N60, n160, se: sv.se, cuLab: num(t.cu), w: num(t.w),
        phi: L && L.kind === 'granular' && n160 !== null ? phiSand(n160, opts.phiMethod) : null,
        Dr: L && L.kind === 'granular' && n160 !== null ? drSand(n160) : null,
        cuSpt: L && L.kind === 'cohesive' && N60 !== null ? f1(pi) * N60 : null };
    }).filter(Boolean);
    const last = st.length ? st[st.length - 1].bottom : 0;
    tests.forEach((t) => { if (t.depth > last + 1e-9) warnings.push(`Test at ${t.depth} m is below the logged strata (${last} m).`); });
    if (tests.some((t) => t.refusal)) warnings.push('SPT refusal (reported as blows/drive): N is extrapolated to 300 mm and limited to 50 for the correlations.');
    const layers = st.map((L) => {
      const T = tests.filter((t) => t.stratum === L.i), s = L.src, pi = num(s.pi);
      const nK = charValue(T.map((t) => t.N60)), nRaw = charValue(T.map((t) => t.N));
      const d = { gamma: L.gamma, gsat: L.gsat, pi };
      let derived = {};
      if (L.kind === 'granular') {
        const ph = charValue(T.map((t) => t.phi)), dr = charValue(T.map((t) => t.Dr));
        derived = { phi: ph.k, Dr: dr.k, phiStats: ph, drStats: dr, c: 0 };
      } else if (L.kind === 'cohesive') {
        const cuAll = [...T.map((t) => t.cuSpt), ...T.map((t) => t.cuLab)];
        const cu = charValue(cuAll), lab = charValue(T.map((t) => t.cuLab));
        derived = { cu: cu.k, cuStats: cu, cuLab: lab, phi: phiCrit(pi), c: 0, mv: nK.k ? 1 / (f2(pi) * nK.k) : null, f1: f1(pi), f2: f2(pi) };
      }
      // laboratory results in this stratum (opts.lab: [{ id, depth, cu, phi, c, mvAt(p1, p2), cv, Cc }]): used before SPT correlations
      const inL = (opts.lab || []).filter((x) => x.depth !== null && x.depth >= L.top - 1e-9 && x.depth < L.bottom + 1e-9 && (L.kind !== 'rock'));
      const lab = {}, labTests = [];
      if (inL.length) {
        const cuV = inL.map((x) => x.cu).filter((v) => v != null);
        if (L.kind === 'cohesive' && cuV.length) { const c = charValue([...cuV, ...T.map((t) => t.cuLab)]); lab.cu = c.k; lab.cuStats = c; }
        const eff = inL.filter((x) => x.phi != null);
        if (eff.length) { const ph = charValue(eff.map((x) => x.phi)), cc = charValue(eff.map((x) => x.c ?? 0)); lab.phi = ph.k; lab.c = cc.k; }
        if (L.kind === 'cohesive') {
          const mvs = inL.filter((x) => x.mvAt).map((x) => { const sv = stress(st, x.depth, zw).se, p2 = sv + (opts.mvRange ?? 100); return { id: x.id, depth: x.depth, sv, p2, mv: x.mvAt(Math.max(sv, 1), p2), cv: x.cvAt ? x.cvAt(sv, p2) : x.cv }; }).filter((x) => x.mv != null && x.mv > 0);
          if (mvs.length) { const v = mvs.map((x) => x.mv), m = v.reduce((a, b) => a + b, 0) / v.length;
            const sd = v.length >= 3 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) : 0;
            lab.mv = v.length >= 3 ? m + 0.5 * sd : Math.max(...v); lab.mvTests = mvs; }
          const cvs = [...(lab.mvTests || []).map((x) => x.cv), ...inL.filter((x) => !x.mvAt).map((x) => x.cv)].filter((v) => v != null && v > 0); if (cvs.length) lab.cv = Math.min(...cvs);
        }
        inL.forEach((x) => labTests.push(x.id));
      }
      const pick = (key) => num(s[key]) ?? lab[key] ?? (derived[key] ?? null);
      const design = { ...d, cu: L.kind === 'cohesive' ? pick('cu') : null, phi: L.kind === 'rock' ? null : pick('phi'), c: L.kind === 'rock' ? null : pick('c'),
        mv: L.kind === 'cohesive' ? pick('mv') : null, N60: nK.k, N: nRaw.mean, cv: lab.cv ?? null, qa: num(s.qa), qb: num(s.qb), qs: num(s.qs) };
      const from = Object.fromEntries(['cu', 'phi', 'c', 'mv'].map((k) => [k, num(s[k]) !== null ? 'entered' : lab[k] != null ? 'lab' : derived[k] != null ? 'derived' : null]));
      return { ...L, tests: T, nStats: nK, nRaw, derived, lab, labTests, design, from };
    });
    return { strata: layers, tests, zw, depth: last, warnings };
  }

  /* ---------- shallow foundations ---------- */
  const SHAPES = { strip: 'Strip', square: 'Square pad', rect: 'Rectangular pad', circle: 'Circular pad' };
  /* EC7 Annex D bearing factors */
  function factorsN(phiDeg) {
    const t = Math.tan(rad(phiDeg)), Nq = Math.exp(Math.PI * t) * Math.tan(rad(45 + phiDeg / 2)) ** 2;
    return { Nq, Nc: phiDeg > 0 ? (Nq - 1) / t : Math.PI + 2, Ng: 2 * (Nq - 1) * t };
  }
  /* Bearing resistance per unit effective area (kPa), EC7 Annex D.3 (undrained) and D.4 (drained). Base inclination and ground slope not included.
     g: { Bp, Lp (Infinity for a strip), circle, V, H, Ap } soil: { cu, phi, c, q (total overburden), qe (effective overburden), ge (γ' below base) } */
  function undrainedR(g, cu, q) {
    const r = g.circle ? 1 : g.Lp === Infinity ? 0 : g.Bp / g.Lp, sc = g.circle ? 1.2 : 1 + 0.2 * r;
    const hr = g.H && cu > 0 ? g.H / (g.Ap * cu) : 0, ic = hr >= 1 ? 0 : 0.5 * (1 + Math.sqrt(1 - hr));
    return { q: (Math.PI + 2) * cu * sc * ic + q, Nc: Math.PI + 2, sc, ic, terms: { c: (Math.PI + 2) * cu * sc * ic, q } };
  }
  function drainedR(g, phi, c, qe, ge) {
    const { Nq, Nc, Ng } = factorsN(phi), sn = Math.sin(rad(phi)), r = g.circle ? 1 : g.Lp === Infinity ? 0 : g.Bp / g.Lp;
    const sq = 1 + r * sn, sg = 1 - 0.3 * r, sc = (sq * Nq - 1) / (Nq - 1);
    let iq = 1, ig = 1, ic = 1;
    if (g.H) {
      const m = (2 + r) / (1 + r), base = 1 - g.H / (g.V + g.Ap * c / Math.tan(rad(phi)));
      iq = Math.max(0, base) ** m; ig = Math.max(0, base) ** (m + 1); ic = iq - (1 - iq) / (Nc * Math.tan(rad(phi)));
    }
    const tc = c * Nc * sc * ic, tq = qe * Nq * sq * iq, tg = 0.5 * ge * g.Bp * Ng * sg * ig;
    return { q: tc + tq + tg, Nq, Nc, Ng, sq, sg, sc, iq, ig, ic, terms: { c: tc, q: tq, g: tg } };
  }
  /* γ' for the Nγ term with the water table (zw) near the base (depth Df) */
  function gammaBelow(L, Df, Bp, zw) {
    const sub = L.design.gsat - GW;
    if (zw === null || zw >= Df + Bp) return L.design.gamma;
    if (zw <= Df) return sub;
    return sub + ((zw - Df) / Bp) * (L.design.gamma - sub);
  }
  /* EC7 DA1, UK National Annex (Tables A.NA.3, A.NA.4, A.NA.5) */
  const DA1 = [
    { name: 'DA1 Combination 1', gG: 1.35, gQ: 1.5, gphi: 1.0, gc: 1.0, gcu: 1.0 },
    { name: 'DA1 Combination 2', gG: 1.0, gQ: 1.3, gphi: 1.25, gc: 1.25, gcu: 1.4 },
  ];
  const METHODS = { global: 'Global factor of safety (BS 8004)', ec7: 'Eurocode 7, DA1 (UK National Annex)' };

  /* inp: { shape, B, L, Df, eB, eL, G, Q, H, selfWeight, gConc, method, F, zw } ; A = analyseBorehole() result */
  function shallow(inp, A) {
    const out = { warnings: [], ok: false };
    const B = num(inp.B), Df = num(inp.Df) ?? 0, shape = SHAPES[inp.shape] ? inp.shape : 'square';
    if (!B || B <= 0) { out.warnings.push('Enter the foundation width.'); return out; }
    if (!A.strata.length) { out.warnings.push('Enter the strata on the Boreholes tab.'); return out; }
    const strip = shape === 'strip', circle = shape === 'circle';
    const L = strip ? Infinity : shape === 'rect' ? Math.max(num(inp.L) ?? B, B) : B;
    const eB = circle ? 0 : num(inp.eB) ?? 0, eL = circle || strip ? 0 : num(inp.eL) ?? 0;
    if (circle && (num(inp.eB) || num(inp.eL))) out.warnings.push('Eccentricity is not applied to a circular pad.');
    const Bp = B - 2 * eB, Lp = strip ? Infinity : L - 2 * eL;
    if (Bp <= 0 || Lp <= 0) { out.warnings.push('The eccentricity is too large: the effective width is zero.'); return out; }
    if (eB > B / 6 || (!strip && eL > L / 6)) out.warnings.push('The load is outside the middle third: part of the base is in tension. Check overturning and consider a larger base.');
    const A0 = strip ? B : circle ? (Math.PI * B * B) / 4 : B * L, Ap = strip ? Bp : circle ? A0 : Bp * Lp;
    const zw = inp.zw !== undefined && inp.zw !== null && inp.zw !== '' ? num(inp.zw) : A.zw;
    const st = A.strata, base = stratumAt(st, Df + 1e-6), q = stress(st, Df, zw), unit = strip ? 'kN/m' : 'kN';
    const W = inp.selfWeight === false ? 0 : A0 * Df * (num(inp.gConc) ?? 20);
    const G = (num(inp.G) ?? 0) + W, Q = num(inp.Q) ?? 0, H = num(inp.H) ?? 0;
    if (G + Q <= 0) { out.warnings.push('Enter the loads.'); return out; }
    const geom = { B, L, Bp, Lp, A0, Ap, circle, strip, H, V: G + Q, Df, shape, unit };
    const ge = gammaBelow(base, Df, Bp, zw);
    const kind = base.kind, P = base.design, checks = [];
    const weaker = st.filter((s) => s.top > Df && s.top < Df + 1.5 * Bp && ((s.kind === 'cohesive' && P.cu && s.design.cu && s.design.cu < P.cu) || (kind !== 'cohesive' && s.kind === 'cohesive') || (s.kind === base.kind && s.design.phi && P.phi && s.design.phi < P.phi)));
    if (weaker.length) out.warnings.push(`A weaker stratum (${weaker.map((s) => `${s.top}–${s.bottom} m`).join(', ')}) lies within 1.5 B below the base. Check the bearing resistance of that stratum (load spread) or found deeper.`);
    if (zw !== null && zw < Df) out.warnings.push(`Groundwater (${zw} m) is above the founding level: dewatering is needed during construction and the base is designed with buoyant soil weight.`);
    if (kind === 'rock') {
      const qa = P.qa;
      if (qa === null) { out.warnings.push('Enter the presumed allowable bearing value for the rock stratum (Boreholes tab, parameters). BS 8004 gives typical values.'); return { ...out, geom, base, q }; }
      const applied = (G + Q) / Ap;
      checks.push({ name: 'Presumed allowable bearing (rock)', allow: qa, applied, ratio: applied / qa, pass: applied <= qa });
      return { ...out, ok: true, geom, base, q, ge, checks, qAllow: qa, applied, pass: applied <= qa };
    }
    const cases = [];
    if (kind === 'cohesive' && P.cu) cases.push('undrained');
    if (P.phi) cases.push('drained');
    if (!cases.length) { out.warnings.push('No strength parameters for the founding stratum. Enter cu or φ\' on the Boreholes tab.'); return { ...out, geom, base, q }; }
    const run = (c, f) => c === 'undrained' ? { case: c, ...undrainedR({ ...geom, H: H * (f ? f.gQ : 1) }, P.cu / (f ? f.gcu : 1), q.sv) }
      : (() => { const phi = deg(Math.atan(Math.tan(rad(P.phi)) / (f ? f.gphi : 1))); return { case: c, phi, ...drainedR({ ...geom, H: H * (f ? f.gQ : 1), V: f ? f.gG * G + f.gQ * Q : G + Q }, phi, (P.c || 0) / (f ? f.gc : 1), q.se, ge) }; })();
    let qAllow = Infinity;
    if (inp.method === 'ec7') {
      DA1.forEach((f) => cases.forEach((c) => {
        const r = run(c, f), Vd = f.gG * G + f.gQ * Q, Rd = r.q * Ap;
        checks.push({ name: `${f.name}, ${c}`, f, r, Vd, Rd, ratio: Vd / Rd, pass: Vd <= Rd });
      }));
    } else {
      const F = num(inp.F) ?? 3;
      cases.forEach((c) => {
        const r = run(c), q0 = c === 'undrained' ? q.sv : q.se, allow = (r.q - q0) / F + q0, applied = (G + Q) / Ap;
        qAllow = Math.min(qAllow, allow);
        checks.push({ name: c === 'undrained' ? 'Undrained (short term)' : 'Drained (long term)', r, F, allow, applied, ratio: applied / allow, pass: applied <= allow });
      });
    }
    const pass = checks.every((k) => k.pass);
    return { ...out, ok: true, geom, base, q, ge, zw, W, G, Q, checks, pass, applied: (G + Q) / Ap, qAllow: qAllow === Infinity ? null : qAllow, cases };
  }

  /* ---------- settlement ---------- */
  /* Vertical stress increase under the centre (Boussinesq). qn = net pressure, z below base */
  function cornerI(m, n) {
    const m2 = m * m, n2 = n * n, s = Math.sqrt(m2 + n2 + 1);
    return (1 / (4 * Math.PI)) * (((2 * m * n * s) / (m2 + n2 + m2 * n2 + 1)) * ((m2 + n2 + 2) / (m2 + n2 + 1)) + Math.atan2(2 * m * n * s, m2 + n2 + 1 - m2 * n2));
  }
  function dSigma(geom, qn, z) {
    if (z <= 0) return qn;
    if (geom.strip) { const a = 2 * Math.atan(geom.B / (2 * z)); return (qn / Math.PI) * (a + Math.sin(a)); }
    if (geom.circle) { const R = geom.B / 2; return qn * (1 - (1 / (1 + (R / z) ** 2)) ** 1.5); }
    return 4 * qn * cornerI(geom.B / 2 / z, geom.L / 2 / z);
  }
  /* Burland & Burbidge (1985). N = average uncorrected SPT N over z1 = B^0.763 below the base.
     history: 'nc' normally consolidated; 'oc' overconsolidated, or the base of an excavation (σ'p = σ'v0) */
  function burland(geom, qg, se0, A, opts = {}) {
    const B = geom.B, Df = geom.Df, z1 = B ** 0.763;
    const inZone = A.tests.filter((t) => t.N !== null && t.depth >= Df && t.depth <= Df + Math.max(z1, 1)).map((t) => {
      let n = t.N; const L = A.strata.find((s) => s.i === t.stratum);
      if (L && L.soil === 'gravel') n *= 1.25;
      if (L && (L.soil === 'sand' || L.soil === 'silt') && A.zw !== null && t.depth > A.zw && n > 15) n = 15 + 0.5 * (n - 15);
      return n;
    });
    const warnings = [];
    let zone = inZone;
    if (!zone.length) { zone = A.tests.filter((t) => t.N !== null && t.depth >= Df && t.depth <= Df + 2 * B).map((t) => t.N); if (zone.length) warnings.push(`No SPT within z1 = ${z1.toFixed(2)} m of the base: N averaged over 2B.`); }
    if (!zone.length) return { ok: false, warnings: ['No SPT results below the founding level for Burland & Burbidge.'] };
    const N = mean(zone), Ic = 1.71 / N ** 1.4, LB = geom.strip ? Infinity : geom.circle ? 1 : geom.L / geom.B;
    const fs = LB === Infinity ? 1.5625 : ((1.25 * LB) / (LB + 0.25)) ** 2;
    /* granular thickness below the base, down to the first cohesive or rock stratum (the log is assumed to continue below its base) */
    let Hs = Infinity;
    for (const s of A.strata) { if (s.bottom <= Df) continue; if (s.kind !== 'granular') { Hs = Math.max(0, s.top - Df); break; } }
    const fl = Hs < z1 && Hs > 0 ? (Hs / z1) * (2 - Hs / z1) : 1;
    const t = Math.max(3, num(opts.years) ?? 30), dyn = opts.load === 'fluct', R3 = dyn ? 0.7 : 0.3, Rt = dyn ? 0.8 : 0.2, ft = 1 + R3 + Rt * Math.log10(t / 3);
    const oc = opts.history === 'oc', qe = oc ? Math.max(0, qg - (2 / 3) * se0) : qg;
    const s0 = qe * B ** 0.7 * Ic, s = s0 * fs * fl * ft;
    const lim = num(opts.limit) ?? 25, qLim = lim / (B ** 0.7 * Ic * fs * fl * ft) + (oc ? (2 / 3) * se0 : 0);
    return { ok: true, method: 'Burland & Burbidge (1985)', N, z1, Ic, fs, fl, ft, t, qe, s, qLim, limit: lim, n: zone.length, warnings };
  }
  /* One-dimensional settlement of cohesive strata: s = μ Σ mv Δσ' Δz, to the depth where Δσ' < 0.1 qn (at least B below the base) */
  function oedometer(geom, qn, A, opts = {}) {
    const dz = 0.1, Df = geom.Df, warnings = [], rows = [];
    let s = 0, zEnd = Df, mvMissing = false;
    const nMax = Math.ceil((Math.max(A.depth, Df + geom.B) - Df) / dz);
    for (let k = 0; k < nMax; k++) {
      const zm = Df + (k + 0.5) * dz, L = stratumAt(A.strata, zm), ds = dSigma(geom, qn, zm - Df);
      if (zm - Df > geom.B && ds < 0.1 * qn) break;
      let ds1 = 0;
      if (L && L.kind === 'cohesive') { const mv = L.design.mv; if (mv === null) mvMissing = true; else { ds1 = mv * 1e-3 * ds * dz; s += ds1; } }
      zEnd = Df + (k + 1) * dz;
      if (L) { const r = rows[rows.length - 1]; if (r && r.stratum === L.i) { r.to = zEnd; r.s += ds1 * 1000; } else rows.push({ stratum: L.i, kind: L.kind, mv: L.design.mv, from: zEnd - dz, to: zEnd, s: ds1 * 1000 }); }
    }
    if (zEnd >= A.depth - 1e-6 && dSigma(geom, qn, A.depth - Df) >= 0.1 * qn) warnings.push(`The stress increase is still above 10% of the net pressure at the base of the borehole (${A.depth} m). Settlement of deeper strata is not included.`);
    if (mvMissing) warnings.push('mv is not known for one or more cohesive strata in the influence zone: enter it (oedometer test) on the Boreholes tab.');
    const mu = num(opts.mu) ?? 1.0;
    return { ok: true, method: 'One-dimensional (mv) with Boussinesq stresses', sOed: s * 1000, mu, s: s * 1000 * mu, zEnd, rows, warnings };
  }
  function settlement(res, A, opts = {}) {
    if (!res.ok || !res.base) return null;
    const g = res.geom, qg = (res.G + res.Q) / g.A0, qn = Math.max(0, qg - res.q.sv);
    if (res.base.kind === 'granular') return { ...burland(g, qg - (res.zw !== null && res.zw < g.Df ? GW * (g.Df - res.zw) : 0), res.q.se, A, opts), qg, qn };
    if (res.base.kind === 'cohesive') return { ...oedometer(g, qn, A, opts), qg, qn, limit: num(opts.limit) ?? 25 };
    return { ok: false, warnings: ['Settlement on rock is not calculated.'] };
  }

  /* ---------- piles ---------- */
  const PILE_TYPES = { bored: 'Bored, cast in place (FHWA 1999)', driven: 'Driven displacement (API RP 2A)' };
  /* API RP 2A-WSD (2000) Table 6.4.3-1: by relative density. δ (deg), shaft limit (kPa), Nq, base limit (kPa) */
  const API_SAND = [
    { dr: 15, name: 'Very loose', delta: 15, fmax: 47.8, Nq: 8, qmax: 1900 },
    { dr: 35, name: 'Loose', delta: 20, fmax: 67.0, Nq: 12, qmax: 2900 },
    { dr: 65, name: 'Medium dense', delta: 25, fmax: 81.3, Nq: 20, qmax: 4800 },
    { dr: 85, name: 'Dense', delta: 30, fmax: 95.7, Nq: 40, qmax: 9600 },
    { dr: 101, name: 'Very dense', delta: 35, fmax: 114.8, Nq: 50, qmax: 12000 },
  ];
  const apiRow = (Dr, soil) => (soil === 'gravel' ? API_SAND[4] : API_SAND.find((r) => (Dr ?? 50) < r.dr) || API_SAND[4]);
  /* inp: { type, shape ('circle'|'square'), D (m), head (m below ground), toe (m), alpha (optional override), F, Fs, Fb, load, zw } */
  function pile(inp, A, toeOverride) {
    const out = { warnings: [], ok: false };
    const D = num(inp.D), head = num(inp.head) ?? 0, toe = toeOverride ?? num(inp.toe), type = PILE_TYPES[inp.type] ? inp.type : 'bored';
    if (!D || D <= 0) { out.warnings.push('Enter the pile diameter.'); return out; }
    if (!toe || toe <= head) { out.warnings.push('Enter a toe depth below the cut-off level.'); return out; }
    if (!A.strata.length) { out.warnings.push('Enter the strata on the Boreholes tab.'); return out; }
    if (toe > A.depth + 1e-9) out.warnings.push(`The toe (${toe} m) is below the base of the borehole (${A.depth} m): the lowest stratum is assumed to continue.`);
    const sq = inp.shape === 'square', per = sq ? 4 * D : Math.PI * D, Ab = sq ? D * D : (Math.PI * D * D) / 4;
    const zw = inp.zw !== undefined && inp.zw !== null && inp.zw !== '' ? num(inp.zw) : A.zw, dz = 0.1, aOver = num(inp.alpha);
    const segs = {}; let Qs = 0;
    for (let z = head; z < toe - 1e-9; z += dz) {
      const h = Math.min(dz, toe - z), zm = z + h / 2, L = stratumAt(A.strata, zm), P = L.design, sv = stress(A.strata, zm, zw).se;
      let fs = 0, note = '', coef = null;
      if (L.kind === 'cohesive') {
        const cu = P.cu || 0;
        if (type === 'bored') {
          const r = cu / 101.3, a = aOver ?? (r <= 1.5 ? 0.55 : Math.max(0.45, 0.55 - 0.1 * (r - 1.5)));
          const excluded = zm < 1.5 || zm > toe - D; fs = excluded ? 0 : a * cu; note = 'α'; coef = excluded ? null : a; if (excluded) note = 'α (top 1.5 m and bottom 1 D excluded)';
        } else {
          const psi = sv > 0 ? cu / sv : 1, a = aOver ?? Math.min(1, psi <= 1 ? 0.5 * psi ** -0.5 : 0.5 * psi ** -0.25); fs = a * cu; note = 'α'; coef = a;
        }
      } else if (L.kind === 'granular') {
        if (type === 'bored') {
          let b = Math.min(1.2, Math.max(0.25, 1.5 - 0.245 * Math.sqrt(zm)));
          const n = P.N60; if (n !== null && n < 15) b *= n / 15;
          fs = Math.min(200, b * sv); note = 'β'; coef = b;
        } else {
          const r = apiRow(L.derived.Dr, L.soil); fs = Math.min(r.fmax, 1.0 * sv * Math.tan(rad(r.delta))); note = `K tan δ (K = 1.0, δ = ${r.delta}°)`; coef = Math.tan(rad(r.delta));
        }
      } else { fs = P.qs || 0; if (P.qs === null) note = 'enter shaft resistance for rock'; }
      const dQ = fs * per * h; Qs += dQ;
      const k = L.i; segs[k] = segs[k] || { stratum: L, from: z, to: z + h, Q: 0, fsSum: 0, len: 0, notes: new Set(), coefs: [] };
      segs[k].to = z + h; segs[k].Q += dQ; segs[k].fsSum += fs * h; segs[k].len += h; if (note) segs[k].notes.add(note); if (coef !== null) segs[k].coefs.push(coef);
    }
    const T = stratumAt(A.strata, toe - 1e-6), PT = T.design, svT = stress(A.strata, toe, zw).se;
    let qb = 0, bnote = '';
    if (T.kind === 'cohesive') { qb = Math.min(9 * (PT.cu || 0), 3830); bnote = 'qb = 9 cu'; }
    else if (T.kind === 'granular') {
      if (type === 'bored') { const n = Math.min(PT.N60 ?? 0, 50); qb = 57.5 * n; if (D > 1.27) qb *= 1.27 / D; bnote = `qb = 57.5 N60 (N60 = ${n.toFixed(0)})${D > 1.27 ? ', × 1.27/D' : ''}`; }
      else { const r = apiRow(T.derived.Dr, T.soil); qb = Math.min(r.qmax, r.Nq * svT); bnote = `qb = Nq σ'v, Nq = ${r.Nq} (${r.name.toLowerCase()})`; }
    } else { qb = PT.qb || 0; bnote = PT.qb === null ? 'enter base resistance for rock' : 'entered for rock'; if (PT.qb === null) out.warnings.push('Enter the ultimate base and shaft resistance for the rock stratum on the Boreholes tab.'); }
    const Qb = qb * Ab, Qu = Qs + Qb, F = num(inp.F) ?? 2.5, Fs = num(inp.Fs) ?? 1.5, Fb = num(inp.Fb) ?? 3.0;
    const Qa = Math.min(Qu / F, Qs / Fs + Qb / Fb), load = num(inp.load);
    if (T.kind === 'granular' && type === 'bored') out.warnings.push('Bored pile bases in sand need a clean base: specify base cleaning and inspection.');
    return { ok: true, type, D, head, toe, per, Ab, Qs, Qb, Qu, qb, bnote, F, Fs, Fb, Qa, load, pass: load === null ? null : load <= Qa, zw,
      segs: Object.values(segs).map((s) => { const lo = s.coefs.length ? Math.min(...s.coefs) : null, hi = s.coefs.length ? Math.max(...s.coefs) : null;
        return { stratum: s.stratum, from: s.from, to: s.to, Q: s.Q, len: s.len, fs: s.len ? s.fsSum / s.len : 0, method: [...s.notes].join('; '),
          coef: lo === null ? '' : hi - lo < 0.005 ? lo.toFixed(2) : `${lo.toFixed(2)}–${hi.toFixed(2)}` }; }), toeStratum: T, warnings: out.warnings };
  }
  /* Capacity against toe depth, for choosing the pile length */
  function pileCurve(inp, A, step = 0.5) {
    const D = num(inp.D), head = num(inp.head) ?? 0; if (!D || !A.strata.length) return [];
    const pts = [], start = Math.ceil((head + Math.max(3 * D, 2)) / step) * step;
    for (let z = start; z <= Math.max(A.depth, num(inp.toe) || 0) + 1e-9; z += step) { const r = pile(inp, A, z); if (r.ok) pts.push({ toe: z, Qu: r.Qu, Qa: r.Qa, Qs: r.Qs, Qb: r.Qb }); }
    return pts;
  }

  const api = { SOILS, KINDS, PHI_METHODS, SHAPES, METHODS, DA1, PILE_TYPES, API_SAND, sptN, rodFactor, holeFactor, n60, cn, drSand, phiSand, f1, f2, phiCrit, charValue,
    strata, waterLevel, stress, stratumAt, analyseBorehole, factorsN, undrainedR, drainedR, shallow, cornerI, dSigma, burland, oedometer, settlement, pile, pileCurve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoFound = api;
})(typeof window !== 'undefined' ? window : globalThis);

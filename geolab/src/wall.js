/* GeoLab retaining walls and culvert headwalls. No DOM; used by the page and the tests.
     Walls:    mass concrete or masonry gravity walls and reinforced concrete cantilever walls, described by a base slab
               (width B, thickness tb, toe) and a stem (height Hs, top and bottom thickness, back face vertical). Total height
               H = Hs + tb.
     Pressure: Rankine on the vertical plane through the heel (virtual back), with a sloping backfill (Ka for slope β,
               thrust parallel to the surface), or Coulomb on the wall back with wall friction δ (gravity walls);
               σa = Ka σ′v + u, integrated over the height, with a uniform surcharge q and an optional water level in the
               backfill (drained backfill with weepholes is assumed otherwise); passive resistance in front of the toe
               optional (Rankine Kp, often ignored or halved).
     Checks:   sliding (V tan δb + ca B′, or cu B′ on clay) ÷ horizontal force ≥ 1.5; overturning about the toe ≥ 2.0;
               resultant in the middle third (e ≤ B/6); bearing pressure qmax = V/B (1 + 6e/B) against an allowable value, or
               the bearing resistance of BS EN 1997-1 Annex D on the effective width B′ = B − 2e with load inclination
               (factor 3 on the ultimate). Surcharge on the heel counts only for bearing (unfavourable), not for sliding or
               overturning. Global factors as commonly used in BS 8002 practice; CIRIA C760 and BS EN 1997-1 give the
               limit state alternatives. */
(function (root) {
  'use strict';
  const GF = typeof module !== 'undefined' && module.exports ? require('./found.js') : root.GeoFound;
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const rad = (d) => (d * Math.PI) / 180, GW = 9.81;

  /* Rankine active coefficient for a backfill sloping at β (thrust parallel to the slope), and passive */
  function kaRankine(phi, beta) {
    const b = rad(beta || 0), p = rad(phi), cb = Math.cos(b), cp = Math.cos(p);
    if (beta >= phi) return null;
    const r = Math.sqrt(cb * cb - cp * cp);
    return (cb * (cb - r)) / (cb + r);
  }
  const kpRankine = (phi) => Math.tan(rad(45 + phi / 2)) ** 2;
  /* Coulomb active coefficient, vertical back, wall friction δ, backfill slope β */
  function kaCoulomb(phi, delta, beta) {
    const p = rad(phi), d = rad(delta || 0), b = rad(beta || 0);
    if (beta >= phi) return null;
    const s = Math.sqrt((Math.sin(p + d) * Math.sin(p - b)) / (Math.cos(d) * Math.cos(b)));
    return (Math.cos(p) ** 2) / (Math.cos(d) * (1 + s) ** 2);
  }

  function analyse(inp) {
    inp = inp || {}; const w = [];
    const B = num(inp.B), tb = num(inp.tb) ?? 0, toe = num(inp.toe) ?? 0, Hs = num(inp.Hs), tt = num(inp.tt), ts = num(inp.ts) ?? num(inp.tt);
    if (!(B > 0) || !(Hs > 0) || !(tt > 0)) return { ok: false, warnings: ['Enter the wall height, base width and stem thickness.'] };
    const heel = B - toe - ts; if (heel < -1e-9) return { ok: false, warnings: ['The toe and the stem are wider than the base.'] };
    const H = Hs + tb, gc = num(inp.gc) ?? 24;
    const g = num(inp.gamma) ?? 19, gs = num(inp.gsat) ?? g + 1, phi = num(inp.phi) ?? 30, beta = num(inp.beta) ?? 0, q = num(inp.q) ?? 0;
    const method = inp.method === 'coulomb' ? 'coulomb' : 'rankine', delta = num(inp.delta) ?? (method === 'coulomb' ? (2 / 3) * phi : beta);
    const Ka = method === 'coulomb' ? kaCoulomb(phi, delta, beta) : kaRankine(phi, beta);
    if (Ka === null) return { ok: false, warnings: ['The backfill slope must be flatter than the angle of friction of the backfill.'] };
    // the plane the pressure acts on: virtual back through the heel (Rankine) or the back of the stem (Coulomb)
    const xb = method === 'coulomb' ? toe + ts : B, Hv = H + (method === 'coulomb' ? 0 : heel * Math.tan(rad(beta)));
    const thrustAngle = method === 'coulomb' ? delta : beta, hw = num(inp.hw); // water level above the underside of the base
    // integrate σa = Ka σ′v + u over the height
    const n = 200; let Pe = 0, Me = 0, Pw = 0, Mw = 0;
    for (let k = 0; k < n; k++) {
      const z = (k + 0.5) * (Hv / n), y = Hv - z, dz = Hv / n; // depth below the top, height above the base
      const wet = hw !== null && y < hw, dryDepth = hw !== null ? Math.min(z, Math.max(0, Hv - hw)) : z, sv = q + g * dryDepth + (gs - GW) * Math.max(0, z - dryDepth);
      const u = wet ? GW * (hw - y) : 0;
      Pe += Ka * sv * dz; Me += Ka * sv * dz * y; Pw += u * dz; Mw += u * dz * y;
    }
    const PaH = Pe * Math.cos(rad(thrustAngle)) + Pw, PaV = Pe * Math.sin(rad(thrustAngle)), yP = (Me * Math.cos(rad(thrustAngle)) + Mw) / PaH;
    // weights (per m run) and their lever arms about the toe
    const parts = [];
    const stemFront = ts - tt; // front face battered by this much over the stem height (back face vertical)
    parts.push({ name: 'Stem (rectangle)', W: gc * tt * Hs, x: toe + stemFront + tt / 2 });
    if (stemFront > 1e-9) parts.push({ name: 'Stem (front batter)', W: gc * 0.5 * stemFront * Hs, x: toe + (2 / 3) * stemFront });
    if (tb > 0) parts.push({ name: 'Base slab', W: gc * B * tb, x: B / 2 });
    if (method === 'rankine' && heel > 1e-9) {
      parts.push({ name: 'Soil over the heel', W: g * heel * Hs, x: toe + ts + heel / 2 });
      if (beta > 0) parts.push({ name: 'Soil wedge (sloping fill)', W: g * 0.5 * heel * heel * Math.tan(rad(beta)), x: toe + ts + (2 / 3) * heel });
    }
    const Df = num(inp.Df) ?? tb, front = Math.max(0, Df - tb);
    if (front > 0 && toe > 0 && inp.toeSoil !== false && inp.toeSoil !== 'false') parts.push({ name: 'Soil over the toe', W: g * toe * front, x: toe / 2 });
    parts.push({ name: 'Earth pressure, vertical component', W: PaV, x: xb });
    const Qheel = method === 'rankine' && heel > 0 ? q * heel : 0;
    // passive resistance in front, over the founding depth
    const pas = inp.passive === 'full' ? 1 : inp.passive === 'half' ? 0.5 : 0, Kp = kpRankine(num(inp.phiF) ?? phi), Pp = pas * 0.5 * Kp * g * Df * Df;
    const V = parts.reduce((s, p) => s + p.W, 0), MR = parts.reduce((s, p) => s + p.W * p.x, 0) + Pp * (Df / 3), MO = PaH * yP;
    // surcharge thrust is included in PaH; surcharge on the heel only for bearing
    const Vb = V + Qheel, Mb = MR + Qheel * (toe + ts + heel / 2);
    const xR = (Mb - MO) / Vb, e = B / 2 - xR, Bp = B - 2 * Math.abs(e);
    const qmax = e <= B / 6 ? (Vb / B) * (1 + (6 * Math.abs(e)) / B) : (2 * Vb) / (3 * Math.max(1e-6, xR)), qmin = e <= B / 6 ? (Vb / B) * (1 - (6 * Math.abs(e)) / B) : 0;
    // foundation
    const und = inp.undrained === true || inp.undrained === 'true', phiF = num(inp.phiF) ?? 30, cF = num(inp.cF) ?? 0, cuF = num(inp.cuF), gF = num(inp.gF) ?? 19;
    const dbF = num(inp.dbFactor) ?? 2 / 3, caF = num(inp.caFactor) ?? 0.5;
    const resist = und && cuF !== null ? cuF * Bp : V * Math.tan(rad(phiF * dbF)) + caF * cF * Bp;
    const FSs = (resist + Pp) / PaH, FSo = MR / MO;
    let bearing;
    const qa = num(inp.qa);
    if (qa !== null) bearing = { mode: 'allowable', qa, applied: qmax, ok: qmax <= qa + 1e-9 };
    else {
      const geo = { Bp: Math.max(Bp, 0.01), Lp: Infinity, V: Vb, H: PaH, Ap: Math.max(Bp, 0.01) }, qOver = gF * Df;
      const r = und && cuF !== null ? GF.undrainedR(geo, cuF, qOver) : GF.drainedR(geo, phiF, cF, qOver, gF);
      const applied = Vb / geo.Bp, F = r.q / applied;
      bearing = { mode: 'ultimate', qult: r.q, applied, F, ok: F >= 3 - 1e-9, r };
    }
    const req = { slide: num(inp.FSslide) ?? 1.5, over: num(inp.FSover) ?? 2.0 };
    const checks = [
      { k: 'slide', lbl: 'Sliding', v: FSs, lim: `≥ ${req.slide}`, ok: FSs >= req.slide - 1e-9 },
      { k: 'over', lbl: 'Overturning', v: FSo, lim: `≥ ${req.over}`, ok: FSo >= req.over - 1e-9 },
      { k: 'e', lbl: 'Eccentricity e (m)', v: e, lim: `≤ B/6 = ${(B / 6).toFixed(2)}`, ok: Math.abs(e) <= B / 6 + 1e-9 },
      bearing.mode === 'allowable' ? { k: 'q', lbl: 'Maximum bearing pressure (kPa)', v: qmax, lim: `≤ ${qa}`, ok: bearing.ok } : { k: 'q', lbl: 'Bearing: ultimate / applied on B′', v: bearing.F, lim: '≥ 3.0', ok: bearing.ok },
    ];
    if (heel < 0.05 && method === 'rankine' && inp.kind === 'cantilever') w.push('A cantilever wall needs a heel to hold the soil that stabilises it.');
    if (method === 'coulomb' && heel > 0.05) w.push('Coulomb pressure acts on the back of the stem: the soil over the heel is not counted. Use Rankine on the virtual back for a cantilever wall.');
    if (hw !== null) w.push(`Water ${hw} m above the base behind the wall: water pressure included. Provide drainage (weepholes and a filter) wherever possible.`);
    if (!pas) w.push('Passive resistance in front of the toe is ignored (it may be removed by excavation or erosion).');
    return { ok: true, H, B, tb, toe, ts, tt, Hs, heel, Ka, Kp, method, delta, beta, Hv, PaH, PaV, Pe, Pw, yP, parts, V, Vb, MR, MO, Pp, xR, e, Bp, qmax, qmin, FSs, FSo, bearing, checks, pass: checks.every((c) => c.ok), req, und, warnings: w };
  }

  /* typical proportions: cantilever B ≈ 0.5–0.7 H, toe ≈ B/3, stem 200–300 mm at the top; gravity B ≈ 0.5–0.7 H, top 0.3–0.6 m */
  function proportion(kind, H) {
    if (!(H > 0)) return null;
    if (kind === 'gravity') return { tb: 0, B: +(0.6 * H).toFixed(2), toe: 0, tt: Math.max(0.3, +(0.15 * H).toFixed(2)), ts: +(0.6 * H).toFixed(2), Hs: H };
    const tb = Math.max(0.3, +(0.1 * H).toFixed(2)), B = +(0.6 * H).toFixed(2);
    return { tb, B, toe: +(B / 3).toFixed(2), tt: 0.25, ts: Math.max(0.3, +(0.1 * H).toFixed(2)), Hs: +(H - tb).toFixed(2) };
  }
  /* the narrowest base (step 0.05 m) that passes */
  function narrowest(inp) {
    for (let B = 0.5; B <= 15 + 1e-9; B += 0.05) { const x = { ...inp, B: String(+B.toFixed(2)) };
      if (inp.kind === 'gravity') x.ts = x.B; else x.toe = String(+(B / 3).toFixed(2));
      const r = analyse(x); if (r.ok && r.pass) return { B: +B.toFixed(2), r }; }
    return null;
  }

  function example() {
    return { kind: 'cantilever', title: 'Retaining wall at the road widening, km 3+100 (example)', Hs: '3.6', tb: '0.4', B: '3.2', toe: '1.0', tt: '0.25', ts: '0.35', gc: '24', method: 'rankine', delta: '',
      gamma: '19', gsat: '20', phi: '32', beta: '0', q: '10', hw: '', Df: '1.0', toeSoil: true, passive: 'half',
      undrained: false, gF: '19', phiF: '30', cF: '5', cuF: '', dbFactor: '0.67', caFactor: '0.5', qa: '', FSslide: '1.5', FSover: '2.0',
      code: 'ec2', fck: '30', fcu: '37', fyk: '500', cs: '45', cb: '75', ct: '45', psi2: '0' };
  }

  /* ================= Reinforcement of a cantilever wall: BS EN 1992-1-1:2004 + UK National Annex =================
     Actions:  ultimate limit state STR by BS EN 1997-1 Design Approach 1 (cl. 2.4.7.3.4.2) with the UK National Annex
               factors: Combination 1, A1 + M1 (γG 1.35, γQ 1.5, φ′ unfactored) and Combination 2, A2 + M2 (γG 1.0, γQ 1.3,
               tan φ′d = tan φ′k / 1.25) (Tables A.NA.3 and A.NA.4). All permanent actions from the backfill and the wall take
               the same factor (single source, BS EN 1990 Table A1.2(B) note 3); the surcharge over the heel is taken present and
               absent and the worse governs. Passive resistance is ignored. Quasi-permanent: γ = 1, ψ2 Q (BS EN 1990 6.5.3).
     Sections: stem at the top of the base (tension at the back face), toe at the front face of the stem (tension at the
               bottom), heel at the back face of the stem (tension at the top, from the soil, slab and surcharge less the
               bearing pressure under the heel). Bearing pressure linear under the factored resultant (triangular if e > B/6).
     Bending:  cl. 3.1.7 rectangular stress block with αcc = 0.85 (UK NA): K = M/(b d² fck) ≤ K′ = 0.167 (no compression steel),
               z = d/2 [1 + √(1 − 3.53 K)] ≤ 0.95 d, As = M/(fyd z), fyd = fyk/1.15 (Table 2.1N).
     Minimum:  cl. 9.2.1.1(1) eq. 9.1N As,min = 0.26 fctm/fyk b d ≥ 0.0013 b d (via 9.3.1.1(1)); cl. 7.3.2 eq. 7.1 crack
               control minimum As,min σs = kc k fct,eff Act with kc 0.4, k 1.0 (h ≤ 300) to 0.65 (h ≥ 800), σs = fyk.
     Spacing:  main bars ≤ 3h and ≤ 400 mm, secondary ≤ 3.5h and ≤ 450 mm (cl. 9.3.1.1(3)); secondary ≥ 20% of the main
               steel (cl. 9.3.1.1(2)); stem horizontal bars ≥ 25% of the vertical steel or 0.001 Ac (cl. 9.6.3(1), UK NA),
               spacing ≤ 400 mm (9.6.3(2)); stem vertical steel ≥ 0.002 Ac in all (cl. 9.6.2(1), UK NA).
     Cracking: cl. 7.3.3 Table 7.3N maximum bar spacing for wk = 0.3 mm (UK NA Table NA.4), σs = fyd (Mqp/MEd)(As,req/As,prov).
     Shear:    cl. 6.2.2 eq. 6.2a/b VRd,c = [CRd,c k (100 ρl fck)^⅓] b d ≥ vmin b d, CRd,c = 0.18/γc, k = 1 + √(200/d) ≤ 2,
               ρl ≤ 0.02, vmin = 0.035 k^1.5 fck^½; no shear reinforcement (VEd taken at the face, conservatively).
     Anchorage: cl. 8.4.2 fbd = 2.25 η1 η2 fctd, fctd = αct 0.7 fctm/γc (αct 1.0, UK NA), η1 0.7 for top bars of a base over
               250 mm; cl. 8.4.3 lb,rqd = (φ/4)(σsd/fbd); laps l0 = α6 lb,rqd, α6 = 1.5 (cl. 8.7.3, all bars lapped at one section).
     Deflection: cl. 7.4.2 eq. 7.16a/b with K = 0.4 (cantilever, Table 7.4N), × 500/(fyk As,req/As,prov) (eq. 7.17).
     Curtailment: half of the stem bars may stop where the moment, shifted by al = d (cl. 9.2.1.3(2)), is within the capacity
               of the other half, plus the anchorage length. Concrete properties fctm = 0.30 fck^⅔ (Table 3.1). */
  const BARS = [10, 12, 16, 20, 25, 32], barA = (p) => (Math.PI * p * p) / 4;
  const fctmOf = (fck) => (fck <= 50 ? 0.3 * fck ** (2 / 3) : 2.12 * Math.log(1 + (fck + 8) / 10));
  const TAB73 = [[160, 300], [200, 250], [240, 200], [280, 150], [320, 100], [360, 50]];
  function crackSpacing(ss) { // Table 7.3N, wk = 0.3 mm
    if (ss <= 160) return 300; if (ss > 360) return 0;
    for (let k = 1; k < TAB73.length; k++) if (ss <= TAB73[k][0]) { const [a, sa] = TAB73[k - 1], [b, sb] = TAB73[k]; return sa + ((ss - a) / (b - a)) * (sb - sa); }
    return 0;
  }
  /* bending of a 1 m wide slab section, cl. 6.1 / 3.1.7 */
  function flexure(o) {
    const M = o.M, h = o.h, c = o.c, fck = o.fck, fyk = o.fyk ?? 500, phi = o.phi, d = o.d ?? h - c - phi / 2, b = 1000, fyd = fyk / 1.15, fctm = fctmOf(fck);
    const K = (Math.max(M, 0) * 1e6) / (b * d * d * fck), Kp = 0.167, over = K > Kp;
    const z = over ? null : Math.min(0.95 * d, (d / 2) * (1 + Math.sqrt(1 - 3.53 * K)));
    const AsReq = over ? null : (Math.max(M, 0) * 1e6) / (fyd * z);
    const AsMin = Math.max((0.26 * fctm * b * d) / fyk, 0.0013 * b * d);
    const kh = h <= 300 ? 1 : h >= 800 ? 0.65 : 1 - (0.35 * (h - 300)) / 500, AsCrack = (0.4 * kh * fctm * b * (h / 2)) / fyk;
    return { d, K, Kp, over, z, AsReq, AsMin, AsCrack, fctm, fyd };
  }
  /* shear resistance without shear reinforcement, eq. 6.2a/b, per m */
  function vrdc(d, As, fck) {
    const k = Math.min(2, 1 + Math.sqrt(200 / d)), rho = Math.min(0.02, As / (1000 * d)), vmin = 0.035 * k ** 1.5 * Math.sqrt(fck);
    const v = Math.max(0.12 * k * Math.cbrt(100 * rho * fck), vmin);
    return { k, rho, vmin, v, V: (v * 1000 * d) / 1000 };
  }
  const lbRqd = (phi, ssd, fctm, eta1) => (phi / 4) * (ssd / (2.25 * eta1 * 1 * ((0.7 * fctm) / 1.5)));
  /* the least steel arrangement (spacing in 25 mm steps, 100 mm or more) that carries the section */
  function chooseMain(o) {
    const smax = Math.min(3 * o.h, 400), out = [];
    for (const phi of o.bars || BARS) {
      const fl = flexure({ ...o, phi }); if (fl.over || fl.d <= 0) continue;
      const need = Math.max(fl.AsReq, fl.AsMin, o.tension ? fl.AsCrack : 0);
      for (let s = Math.floor(smax / 25) * 25; s >= 100; s -= 25) {
        const As = (1000 * barA(phi)) / s; if (As < need - 1e-9) continue;
        const ss = fl.fyd * (o.Mqp / Math.max(o.M, 1e-9)) * (fl.AsReq / As), sCr = crackSpacing(ss), sh = vrdc(fl.d, As, o.fck);
        out.push({ phi, s, As, need, fl, ss, sCr, crackOk: s <= sCr + 1e-9, sh, shearOk: o.V <= sh.V + 1e-9 }); break;
      }
    }
    if (!out.length) return null;
    const good = out.filter((x) => x.crackOk && x.shearOk), pool = good.length ? good : out;
    // least steel; within 5% of it, the widest spacing (fewer bars to fix)
    const least = Math.min(...pool.map((x) => x.As)), pick = pool.filter((x) => x.As <= 1.05 * least + 1e-9).sort((a, b) => b.s - a.s || a.As - b.As)[0];
    return { ...pick, smax, alts: out };
  }
  function chooseNominal(Areq, smax, bars) {
    let best = null;
    for (const phi of bars || [10, 12, 16]) for (let s = Math.floor(smax / 25) * 25; s >= 100; s -= 25) { const As = (1000 * barA(phi)) / s; if (As >= Areq - 1e-9) { if (!best || As < best.As - 1e-9) best = { phi, s, As }; break; } }
    return best;
  }

  /* factored effects of one combination: stem, toe and heel moments and shears per m run */
  function effects(inp, r, cmb) {
    const gG = cmb.gE ?? cmb.gG, gW = cmb.gW ?? cmb.gG, gQ = cmb.gQ, qOn = cmb.qHeel;
    const g = num(inp.gamma) ?? 19, gs = num(inp.gsat) ?? g + 1, phik = num(inp.phi) ?? 30, beta = num(inp.beta) ?? 0, q = num(inp.q) ?? 0, gc = num(inp.gc) ?? 24, hw = num(inp.hw);
    const phid = (Math.atan(Math.tan(rad(phik)) / cmb.gPhi) * 180) / Math.PI;
    const deltaK = r.method === 'coulomb' ? (num(inp.delta) ?? (2 / 3) * phik) : beta;
    const delta = r.method === 'coulomb' ? (Math.atan(Math.tan(rad(deltaK)) / cmb.gPhi) * 180) / Math.PI : beta;
    const Ka = r.method === 'coulomb' ? kaCoulomb(phid, delta, beta) : kaRankine(phid, beta);
    if (Ka === null) return null;
    const ca = Math.cos(rad(delta)), sa = Math.sin(rad(delta));
    // horizontal pressure at depth z below a surface at height top (above the underside of the base)
    const pH = (z, top) => { const y = top - z, dry = hw !== null ? Math.min(z, Math.max(0, top - hw)) : z, sv = g * dry + (gs - GW) * Math.max(0, z - dry), u = hw !== null && y < hw ? GW * (hw - y) : 0;
      return { e: gG * Ka * sv * ca + gQ * Ka * q * ca, ev: gG * Ka * sv * sa + gQ * Ka * q * sa, u: gG * u }; };
    // stem: cantilever from the top of the base
    const n = 240, Hs = r.Hs, top = r.tb + r.Hs;
    const stemM = (z0) => { let M = 0, V = 0; const dz = z0 / n; for (let k = 0; k < n; k++) { const z = (k + 0.5) * dz, p = pH(z, top); M += (p.e + p.u) * dz * (z0 - z); V += (p.e + p.u) * dz; } return { M, V }; };
    // whole wall: thrust on the virtual back (or the stem back), weights, bearing pressure
    let PH = 0, MH = 0, PV = 0; const dzv = r.Hv / n;
    for (let k = 0; k < n; k++) { const z = (k + 0.5) * dzv, p = pH(z, r.Hv); PH += (p.e + p.u) * dzv; MH += (p.e + p.u) * dzv * (r.Hv - z); PV += p.ev * dzv; }
    const xb = r.method === 'coulomb' ? r.toe + r.ts : r.B;
    const wParts = r.parts.filter((p) => !/Earth pressure/.test(p.name));
    let V = wParts.reduce((s, p) => s + gW * p.W, 0) + PV, Mt = wParts.reduce((s, p) => s + gW * p.W * p.x, 0) + PV * xb;
    const xh = r.toe + r.ts, Qh = qOn && r.method === 'rankine' ? gQ * q * r.heel : 0;
    V += Qh; Mt += Qh * (xh + r.heel / 2);
    const xR = (Mt - MH) / V, B = r.B; if (!(xR > 0)) return { bad: true, Ka };
    if (!(xR < B)) return { bad: true, Ka };
    // qmax: pressure at the toe, qmin: at the heel (linear; triangular when the resultant is outside the middle third)
    const e = B / 2 - xR, triT = e > B / 6, triH = e < -B / 6, xH = B - xR;
    const qmax = triT ? (2 * V) / (3 * xR) : triH ? 0 : (V / B) * (1 + (6 * e) / B), qmin = triH ? (2 * V) / (3 * xH) : triT ? 0 : (V / B) * (1 - (6 * e) / B);
    const qAt = (x) => (triT ? Math.max(0, qmax * (1 - x / (3 * xR))) : triH ? Math.max(0, qmin * (1 - (B - x) / (3 * xH))) : qmax + ((qmin - qmax) * x) / B);
    // toe: upward bearing less the slab and the soil over the toe
    const Df = num(inp.Df) ?? r.tb, front = Math.max(0, Df - r.tb), toeSoil = inp.toeSoil !== false && inp.toeSoil !== 'false';
    const wToe = gW * (gc * r.tb + (toeSoil ? g * front : 0));
    let Mtoe = 0, Vtoe = 0; if (r.toe > 0) { const dx = r.toe / n; for (let k = 0; k < n; k++) { const x = (k + 0.5) * dx, net = qAt(x) - wToe; Mtoe += net * dx * (r.toe - x); Vtoe += net * dx; } }
    // heel: soil, slab, wedge and surcharge down, bearing up; earth pressure vertical component at the heel end (Rankine)
    let Mheel = 0, Vheel = 0; if (r.heel > 0) { const dx = r.heel / n, tb = Math.tan(rad(beta));
      for (let k = 0; k < n; k++) { const x = xh + (k + 0.5) * dx, down = gW * (gc * r.tb + (r.method === 'rankine' ? g * (r.Hs + (x - xh) * tb) : 0)) + (qOn && r.method === 'rankine' ? gQ * q : 0), net = down - qAt(x); Mheel += net * dx * (x - xh); Vheel += net * dx; }
      if (r.method === 'rankine') { Mheel += PV * r.heel; Vheel += PV; } }
    return { Ka, phid, stem: stemM(Hs), stemAt: stemM, V, PH, xR, e, qmax, qmin, toe: { M: Mtoe, V: Vtoe }, heel: { M: Mheel, V: Vheel } };
  }

  function design(inp) {
    inp = inp || {}; const w = [];
    if (inp.kind === 'gravity') return { ok: false, gravity: true, warnings: ['A mass concrete or masonry gravity wall carries the earth pressure by its weight and is not reinforced. For a reinforced concrete headwall choose the reinforced concrete cantilever type.'] };
    const r = analyse(inp); if (!r.ok) return { ok: false, warnings: r.warnings };
    if (!r.pass) return { ok: false, stab: r, warnings: [`The wall does not pass its stability checks (${r.checks.filter((c) => !c.ok).map((c) => c.lbl.toLowerCase().split(' (')[0]).join(', ')}). Make it stable first: the reinforcement is designed for a stable wall.`] };
    if (inp.code === 'bs8110') return design8110(inp, r);
    const fck = num(inp.fck) ?? 30, fyk = num(inp.fyk) ?? 500, cs = num(inp.cs) ?? 40, cb = num(inp.cb) ?? 50, ct = num(inp.ct) ?? cs, psi2 = num(inp.psi2) ?? 0;
    if (!(fck >= 12 && fck <= 90)) return { ok: false, warnings: ['Enter the concrete strength fck (12–90 N/mm²).'] };
    const CMB = [{ k: 'C1', lbl: 'DA1-C1 (A1 + M1)', gG: 1.35, gQ: 1.5, gPhi: 1.0 }, { k: 'C2', lbl: 'DA1-C2 (A2 + M2)', gG: 1.0, gQ: 1.3, gPhi: 1.25 }];
    const cases = []; for (const c of CMB) for (const qHeel of [true, false]) { const ef = effects(inp, r, { ...c, qHeel }); if (ef && !ef.bad) cases.push({ ...c, qHeel, ef }); }
    if (!cases.length) return { ok: false, warnings: ['The factored resultant falls outside the base: widen the base.'] };
    const qp = [true, false].map((qHeel) => effects(inp, r, { gG: 1, gQ: psi2, gPhi: 1, qHeel })).filter((x) => x && !x.bad);
    const env = (get) => { let best = null; for (const c of cases) { const v = get(c.ef); if (!best || v.M > best.M) best = { ...v, cmb: c }; } return best; };
    const envQp = (get) => Math.max(0, ...qp.map((e) => get(e).M));
    const H = (m) => m * 1000;
    const loc = [];
    const stemE = env((e) => e.stem), toeE = env((e) => e.toe), heelE = env((e) => e.heel);
    const mk = (key, lbl, face, E, Mqp, h, c, etaTop) => {
      const M = Math.max(0, E.M), V = Math.abs(env((e) => ({ M: Math.abs(e[key].V) })).M);
      const ch = chooseMain({ M, V, Mqp, h, c, fck, fyk, tension: true });
      const o = { key, lbl, face, M, V, Mqp, h, c, cmb: E.cmb.lbl, ch };
      if (!ch) { o.fail = `${lbl}: K exceeds K′ = 0.167 for every bar size: make the section thicker (no compression steel in a wall).`; return o; }
      o.lb = lbRqd(ch.phi, ch.fl.fyd * Math.min(1, ch.fl.AsReq / ch.As) || 0, ch.fl.fctm, etaTop && h > 250 ? 0.7 : 1);
      o.lbd = Math.max(o.lb, 0.3 * o.lb, 10 * ch.phi, 100); o.l0 = Math.max(1.5 * o.lb, 0.3 * 1.5 * o.lb, 15 * ch.phi, 200);
      const sec = chooseNominal(0.2 * ch.As, Math.min(3.5 * h, 450)); o.sec = sec; return o;
    };
    loc.push(mk('stem', 'Stem, at the top of the base', 'back (earth) face, vertical', stemE, envQp((e) => e.stem), H(r.ts), cs, false));
    if (r.toe > 0) loc.push(mk('toe', 'Toe, at the front face of the stem', 'bottom face, transverse to the wall', toeE, envQp((e) => e.toe), H(r.tb), cb, false));
    if (r.heel > 0) { if (heelE.M > 0) loc.push(mk('heel', 'Heel, at the back face of the stem', 'top face, transverse to the wall', heelE, envQp((e) => e.heel), H(r.tb), ct, true));
      else w.push('The heel bends upwards (bearing pressure exceeds the load on it): its tension face is the bottom, which the toe bars carried through the base cover.'); }
    const fails = loc.filter((l) => l.fail).map((l) => l.fail);
    const stem = loc[0];
    let extra = {};
    if (stem.ch) {
      const ch = stem.ch, hS = H(r.ts), hT = H(r.tt), Ac = (hS * 1000), dS = ch.fl.d;
      // stem front face vertical (9.6.2(1), total ≥ 0.002 Ac) and horizontals each face (9.6.3(1))
      const frontV = chooseNominal(Math.max(0.002 * Ac - ch.As, 1e-6), Math.min(3 * hS, 400));
      const AsV = ch.As + frontV.As, AsHtot = Math.max(0.25 * AsV, 0.001 * Ac), horiz = chooseNominal(Math.max(AsHtot / 2, 0.2 * ch.As), 400);
      // deflection of the stem as a cantilever, cl. 7.4.2
      const rho0 = Math.sqrt(fck) * 1e-3, rho = Math.max(ch.fl.AsReq, 1e-9) / (1000 * dS), Kc = 0.4;
      const ld = rho <= rho0 ? Kc * (11 + (1.5 * Math.sqrt(fck) * rho0) / rho + 3.2 * Math.sqrt(fck) * (rho0 / rho - 1) ** 1.5) : Kc * (11 + (1.5 * Math.sqrt(fck) * rho0) / rho);
      const ldLim = ld * Math.min(1.5, 500 / (fyk * (ch.fl.AsReq / ch.As))), ldAct = H(r.Hs) / dS;
      // curtailment: lowest height where half the bars suffice (moment shifted by al = d)
      let yCut = null; const Mhalf = (y) => { const t = hS - ((hS - hT) * y) / r.Hs, d = t - cs - ch.phi / 2, fl = flexure({ M: 1, h: t, c: cs, fck, fyk, phi: ch.phi }); const As = ch.As / 2, x = (As * fl.fyd) / (0.85 * fck / 1.5 * 0.8 * 1000), z = Math.min(0.95 * d, d - 0.4 * x); return (As * fl.fyd * z) / 1e6; };
      const top = r.Hs, stemAt = stemE.cmb.ef.stemAt;
      for (let y = 0; y <= top + 1e-9; y += 0.05) { const z0 = top - y, Mz = stemAt(Math.max(0, z0 + dS / 1000)).M; if (Mz <= Mhalf(y)) { yCut = y; break; } }
      const cut = yCut !== null && yCut + stem.lbd / 1000 < top - 0.3 ? +(Math.ceil((yCut + stem.lbd / 1000) * 20) / 20).toFixed(2) : null;
      extra = { frontV, horiz, AsV, AsHtot, ld: { rho, rho0, basic: ld, lim: ldLim, act: ldAct, ok: ldAct <= ldLim + 1e-9 }, cut };
      if (!(ldAct <= ldLim + 1e-9)) w.push(`Stem span/depth ${ldAct.toFixed(1)} exceeds the cl. 7.4.2 limit ${ldLim.toFixed(1)} for a cantilever: thicken the stem, or calculate the deflection at the top of the wall (cl. 7.4.3) and confirm it is acceptable.`);
      if (stem.lbd / 1000 > r.tb - cb / 1000 - 0.05) w.push(`The stem bars need ${Math.round(stem.lbd)} mm anchorage, more than the base depth: bend them into the base (L-bars along the bottom of the base) or use starter bars lapped ${Math.round(stem.l0)} mm above the kicker.`);
    }
    loc.forEach((l) => { if (l.ch && !l.ch.shearOk) fails.push(`${l.lbl}: VEd ${l.V.toFixed(1)} kN/m exceeds VRd,c ${l.ch.sh.V.toFixed(1)} kN/m: thicken the section (walls and bases are normally designed without shear links).`);
      if (l.ch && !l.ch.crackOk) w.push(`${l.lbl}: steel stress ${l.ch.ss.toFixed(0)} N/mm² under quasi-permanent load needs bars at ${Math.max(0, Math.floor(l.ch.sCr))} mm or closer (Table 7.3N); no arrangement meets it with shear and bending together.`); });
    if (cb < 75) w.push(`Base bottom cover ${cb} mm: cl. 4.4.1.3(4) asks for at least 75 mm where concrete is cast directly against soil, 40 mm (plus the tolerance) on blinding.`);
    w.push('Early-age thermal and shrinkage cracking (BS EN 1992-3, CIRIA C766) is not checked: it often governs the horizontal bars of long walls cast onto an older base.');
    return { ok: true, code: 'ec2', stab: r, fck, fyk, cs, cb, ct, psi2, cases, loc, fails, pass: !fails.length, ...extra, warnings: w };
  }

  /* ================= Reinforcement to BS 8110-1:1997 (with Amendment 3, 2005: γm = 1.15 for reinforcement) =================
     Loads:    cl. 2.4.3.1, Table 2.1: earth and water pressure 1.4, dead load 1.4 adverse or 1.0 beneficial, imposed 1.6;
               both dead load factors are run, with the surcharge on the heel present and absent; φ′ unfactored.
     Bending:  cl. 3.4.4.4: K = M/(b d² fcu) ≤ K′ = 0.156, z = d [0.5 + √(0.25 − K/0.9)] ≤ 0.95 d, As = M/(0.87 fy z).
     Minimum:  Table 3.25: 0.13% b h for high yield bars in a rectangular section, in both directions of a slab.
     Spacing:  cl. 3.12.11.2.7: clear spacing ≤ 3d and ≤ 750 mm; where h > 250 mm, clear spacing ≤ 47 000/fs ≤ 300 mm
               (cl. 3.12.11.2.4), fs = (2/3) fy As,req/As,prov (Table 3.10 note 2, βb = 1).
     Shear:    cl. 3.5.5.2, Table 3.8: vc = 0.79 (100As/bd)^⅓ (400/d)^¼ / 1.25 × (fcu/25)^⅓, 100As/bd ≤ 3, 400/d ≥ 1,
               fcu ≤ 40; v = V/bd ≤ vc for a slab without links (Table 3.16), v ≤ 0.8√fcu and 5 N/mm² (cl. 3.4.5.2).
     Deflection: Table 3.9 basic span/effective depth 7 for a cantilever, × Table 3.10 factor
               0.55 + (477 − fs)/(120 (0.9 + M/bd²)) ≤ 2.0.
     Anchorage: cl. 3.12.8.4: lb = 0.87 fy φ / (4 fbu), fbu = β √fcu, β = 0.5 for type 2 deformed bars in tension
               (Table 3.26); laps = lb, × 1.4 for top bars of a base (cl. 3.12.8.13), ≥ 15φ and 300 mm.
     Curtailment: cl. 3.12.9.1: bars extend beyond the point where they are no longer needed by at least d or 12φ.
     Nominal and distribution bars at 300 mm or closer (practice, within the 3d / 750 mm rule). The span/depth rule is
     advisory: cl. 3.4.6.1 allows the deflection to be calculated instead. */
  function flexure8110(o) {
    const M = Math.max(o.M, 0), h = o.h, fcu = o.fcu, fy = o.fy ?? 500, phi = o.phi, d = o.d ?? h - o.c - phi / 2, b = 1000;
    const K = (M * 1e6) / (b * d * d * fcu), Kp = 0.156, over = K > Kp;
    const z = over ? null : Math.min(0.95 * d, d * (0.5 + Math.sqrt(0.25 - K / 0.9)));
    const AsReq = over ? null : (M * 1e6) / (0.87 * fy * z), AsMin = 0.0013 * b * h;
    return { d, K, Kp, over, z, AsReq, AsMin, AsCrack: 0, fyd: 0.87 * fy };
  }
  function vc8110(d, As, fcu) {
    const p = Math.min(3, Math.max(0.15, (100 * As) / (1000 * d))), dd = Math.max(1, 400 / d), f = Math.min(40, fcu);
    const v = (0.79 * Math.cbrt(p) * dd ** 0.25 / 1.25) * Math.cbrt(f / 25);
    return { p, v, vmax: Math.min(0.8 * Math.sqrt(fcu), 5), V: (v * 1000 * d) / 1000 };
  }
  const lb8110 = (phi, fy, fcu) => (0.87 * fy * phi) / (4 * 0.5 * Math.sqrt(fcu));
  function chooseMain8110(o) {
    const out = [];
    for (const phi of BARS) {
      const fl = flexure8110({ ...o, phi }); if (fl.over || fl.d <= 0) continue;
      const need = Math.max(fl.AsReq, fl.AsMin), smax = Math.min(3 * fl.d + phi, 750 + phi);
      for (let s = Math.floor(smax / 25) * 25; s >= 100; s -= 25) {
        const As = (1000 * barA(phi)) / s; if (As < need - 1e-9) continue;
        const fs = (2 / 3) * o.fy * (fl.AsReq / As), clearMax = o.h > 250 ? Math.min(300, 47000 / Math.max(fs, 1e-9)) : Infinity, sCr = Math.min(clearMax + phi, smax), sh = vc8110(fl.d, As, o.fcu);
        const vv = (o.V * 1000) / (1000 * fl.d);
        out.push({ phi, s, As, need, fl, ss: fs, sCr, crackOk: s <= sCr + 1e-9, sh, shearOk: vv <= sh.v + 1e-9 && vv <= sh.vmax }); break;
      }
    }
    if (!out.length) return null;
    const good = out.filter((x) => x.crackOk && x.shearOk), pool = good.length ? good : out;
    // least steel; within 5% of it, the widest spacing (fewer bars to fix)
    const least = Math.min(...pool.map((x) => x.As)), pick = pool.filter((x) => x.As <= 1.05 * least + 1e-9).sort((a, b) => b.s - a.s || a.As - b.As)[0];
    return { ...pick, alts: out };
  }
  function design8110(inp, r) {
    const w = [], fcu = num(inp.fcu) ?? 37, fy = num(inp.fyk) ?? 500, cs = num(inp.cs) ?? 40, cb = num(inp.cb) ?? 50, ct = num(inp.ct) ?? cs;
    if (!(fcu >= 20 && fcu <= 105)) return { ok: false, warnings: ['Enter the concrete cube strength fcu (20–105 N/mm²).'] };
    const CMB = [{ k: 'A', lbl: '1.4 earth + 1.4 dead + 1.6 imposed', gE: 1.4, gW: 1.4, gQ: 1.6, gPhi: 1 }, { k: 'B', lbl: '1.4 earth + 1.0 dead + 1.6 imposed', gE: 1.4, gW: 1.0, gQ: 1.6, gPhi: 1 }];
    const cases = []; for (const c of CMB) for (const qHeel of [true, false]) { const ef = effects(inp, r, { ...c, qHeel }); if (ef && !ef.bad) cases.push({ ...c, qHeel, ef }); }
    if (!cases.length) return { ok: false, warnings: ['The factored resultant falls outside the base: widen the base.'] };
    const env = (get) => { let best = null; for (const c of cases) { const v = get(c.ef); if (!best || v.M > best.M) best = { ...v, cmb: c }; } return best; };
    const H = (m) => m * 1000, loc = [], fails = [];
    const mk = (key, lbl, face, E, h, c, top) => {
      const M = Math.max(0, E.M), V = Math.abs(env((e) => ({ M: Math.abs(e[key].V) })).M), ch = chooseMain8110({ M, V, h, c, fcu, fy });
      const o = { key, lbl, face, M, V, h, c, cmb: E.cmb.lbl, ch };
      if (!ch) { o.fail = `${lbl}: K exceeds K′ = 0.156 for every bar size: make the section thicker.`; return o; }
      o.lb = lb8110(ch.phi, fy, fcu); o.lbd = o.lb; o.l0 = Math.max(o.lb * (top ? 1.4 : 1), 15 * ch.phi, 300);
      o.sec = chooseNominal(0.0013 * 1000 * h, 300); return o;
    };
    const stemE = env((e) => e.stem), toeE = env((e) => e.toe), heelE = env((e) => e.heel);
    loc.push(mk('stem', 'Stem, at the top of the base', 'back (earth) face, vertical', stemE, H(r.ts), cs, false));
    if (r.toe > 0) loc.push(mk('toe', 'Toe, at the front face of the stem', 'bottom face, transverse to the wall', toeE, H(r.tb), cb, false));
    if (r.heel > 0) { if (heelE.M > 0) loc.push(mk('heel', 'Heel, at the back face of the stem', 'top face, transverse to the wall', heelE, H(r.tb), ct, true));
      else w.push('The heel bends upwards (bearing pressure exceeds the load on it): its tension face is the bottom, which the toe bars carried through the base cover.'); }
    loc.forEach((l) => { if (l.fail) fails.push(l.fail); });
    const stem = loc[0]; let extra = {};
    if (stem.ch) {
      const ch = stem.ch, hS = H(r.ts), hT = H(r.tt), dS = ch.fl.d;
      const frontV = chooseNominal(0.0013 * 1000 * hS, 300), horiz = chooseNominal(0.0013 * 1000 * hS, 300);
      const fs = (2 / 3) * fy * (ch.fl.AsReq / ch.As), Mbd = (stem.M * 1e6) / (1000 * dS * dS), mf = Math.min(2, 0.55 + (477 - fs) / (120 * (0.9 + Mbd)));
      const lim = 7 * mf, act = H(r.Hs) / dS;
      let yCut = null; const Mhalf = (y) => { const t = hS - ((hS - hT) * y) / r.Hs, d = t - cs - ch.phi / 2, As = ch.As / 2, x = (0.87 * fy * As) / (0.45 * fcu * 0.9 * 1000), z = Math.min(0.95 * d, d - 0.45 * x); return (0.87 * fy * As * z) / 1e6; };
      const top = r.Hs, stemAt = stemE.cmb.ef.stemAt, ext = Math.max(dS, 12 * ch.phi) / 1000;
      for (let y = 0; y <= top + 1e-9; y += 0.05) { if (stemAt(top - y).M <= Mhalf(y)) { yCut = y; break; } }
      const cut = yCut !== null && yCut + ext < top - 0.3 ? +(Math.ceil((yCut + ext) * 20) / 20).toFixed(2) : null;
      extra = { frontV, horiz, AsV: ch.As + frontV.As, ld: { basic: 7, mf, fs, lim, act, ok: act <= lim + 1e-9 }, cut };
      if (!(act <= lim + 1e-9)) w.push(`Stem span/effective depth ${act.toFixed(1)} exceeds the BS 8110 limit ${lim.toFixed(1)} (Tables 3.9 and 3.10, cantilever): thicken the stem, or calculate the deflection at the top of the wall (cl. 3.4.6.1 and BS 8110-2 section 3) and confirm it is acceptable.`);
      if (stem.lbd / 1000 > r.tb - cb / 1000 - 0.05) w.push(`The stem bars need ${Math.round(stem.lbd)} mm anchorage (cl. 3.12.8.4), more than the base depth: bend them into the base (L-bars along the bottom of the base) or use starter bars lapped ${Math.round(stem.l0)} mm above the kicker.`);
    }
    loc.forEach((l) => { if (l.ch && !l.ch.shearOk) fails.push(`${l.lbl}: v = ${((l.V * 1000) / (1000 * l.ch.fl.d)).toFixed(2)} N/mm² exceeds vc ${l.ch.sh.v.toFixed(2)} N/mm² (Table 3.8): thicken the section (walls and bases are normally designed without shear links).`);
      if (l.ch && !l.ch.crackOk) w.push(`${l.lbl}: bar spacing exceeds the cl. 3.12.11.2 limit of ${Math.floor(l.ch.sCr)} mm and no arrangement meets it with shear and bending together.`); });
    if (cb < 75) w.push(`Base bottom cover ${cb} mm: BS 8110 cl. 3.3.1.4 asks for at least 75 mm where concrete is cast against earth, 40 mm on blinding.`);
    w.push('Early-age thermal and shrinkage cracking (BS 8007, CIRIA C766) is not checked: it often governs the horizontal bars of long walls cast onto an older base.');
    return { ok: true, code: 'bs8110', stab: r, fcu, fck: fcu, fyk: fy, cs, cb, ct, psi2: null, cases, loc, fails, pass: !fails.length, ...extra, warnings: w };
  }

  const api = { kaRankine, kpRankine, kaCoulomb, analyse, proportion, narrowest, example, design, flexure, vrdc, chooseMain, crackSpacing, fctmOf, lbRqd, BARS, flexure8110, vc8110, lb8110 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoWall = api;
})(typeof window !== 'undefined' ? window : globalThis);

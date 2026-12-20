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
      undrained: false, gF: '19', phiF: '30', cF: '5', cuF: '', dbFactor: '0.67', caFactor: '0.5', qa: '', FSslide: '1.5', FSover: '2.0' };
  }

  const api = { kaRankine, kpRankine, kaCoulomb, analyse, proportion, narrowest, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoWall = api;
})(typeof window !== 'undefined' ? window : globalThis);

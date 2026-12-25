// Retaining walls: earth pressure coefficients, forces, sliding, overturning, eccentricity, bearing
const assert = require('assert');
const W = require('../src/wall.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// coefficients
near(W.kaRankine(30, 0), 1 / 3, 1e-12, 'Ka 30°'); near(W.kpRankine(30), 3, 1e-12, 'Kp 30°'); near(W.kaCoulomb(30, 0, 0), 1 / 3, 1e-12, 'Coulomb δ = 0');
near(W.kaCoulomb(30, 20, 0), 0.2973, 0.0005, 'Coulomb δ 20°'); near(W.kaRankine(30, 20), 0.4142, 0.0005, 'Rankine β 20°'); assert.strictEqual(W.kaRankine(30, 35), null);
// example: H 4 m, φ′ 32°, γ 19, q 10: Pa = ½ Ka γ H² + Ka q H
{ const r = W.analyse(W.example()), Ka = W.kaRankine(32, 0); near(r.PaH, 0.5 * Ka * 19 * 16 + Ka * 10 * 4, 0.05, 'thrust'); near(r.yP, (0.5 * Ka * 19 * 16 * 4 / 3 + Ka * 10 * 4 * 2) / r.PaH, 0.01, 'height of the thrust');
  near(r.FSo, r.MR / r.MO, 1e-12, 'overturning'); near(r.e, r.B / 2 - (r.MR + 10 * r.heel * (r.toe + r.ts + r.heel / 2) - r.MO) / r.Vb, 1e-9, 'eccentricity'); assert.ok(r.pass); assert.strictEqual(r.parts.find((p) => p.name === 'Soil over the heel').W, 19 * r.heel * 3.6); }
// rigid block by hand: gravity wall 2 m × 1 m concrete, no slab, φ′ 30° backfill γ 18, no surcharge, foundation φ′ 30° with δb = φ′
{ const r = W.analyse({ kind: 'gravity', Hs: '2', tb: '0', B: '1', toe: '0', tt: '1', ts: '1', gc: '24', method: 'rankine', gamma: '18', phi: '30', beta: '0', q: '0', Df: '0', phiF: '30', cF: '0', dbFactor: '1', qa: '200' });
  const Pa = 0.5 * (1 / 3) * 18 * 4, Wt = 24 * 2; near(r.PaH, Pa, 0.01, 'Pa'); near(r.FSs, (Wt * Math.tan(Math.PI / 6)) / Pa, 0.01, 'sliding'); near(r.FSo, (Wt * 0.5) / (Pa * 2 / 3), 0.01, 'overturning');
  near(r.e, 0.5 - (Wt * 0.5 - Pa * 2 / 3) / Wt, 1e-3, 'e'); near(r.qmax, (Wt / 1) * (1 + 6 * r.e), 0.5, 'qmax'); assert.strictEqual(r.bearing.mode, 'allowable'); }
// water behind the wall adds the hydrostatic force and reduces the factors
{ const a = W.analyse(W.example()), b = W.analyse({ ...W.example(), hw: '2' }); assert.ok(b.Pw > 0 && b.FSs < a.FSs && b.FSo < a.FSo); near(b.Pw, 0.5 * 9.81 * 4, 0.05, 'water force'); }
// undrained foundation: sliding on cu B′
{ const r = W.analyse({ ...W.example(), undrained: true, cuF: '40' }); near(r.FSs, (40 * r.Bp + r.Pp) / r.PaH, 1e-9, 'undrained sliding'); }
// sloping backfill: thrust inclined, vertical component counted
{ const r = W.analyse({ ...W.example(), beta: '15' }); assert.ok(r.PaV > 0 && r.parts.some((p) => /wedge/.test(p.name))); }
// sizing
{ const n = W.narrowest({ ...W.example(), passive: 'none' }); assert.ok(n && n.r.pass && n.B > 3); const p = W.proportion('cantilever', 4); assert.ok(p.B === 2.4 && p.toe === 0.8); }
assert.strictEqual(W.analyse({}).ok, false);

// ---------- reinforcement, BS EN 1992-1-1 + UK NA ----------
// published worked example: The Concrete Centre, Worked Examples to Eurocode 2 Vol. 1 (CCIP-041), Example 3.1 simply supported
// one-way slab, 175 mm, C30/37, cnom 25 mm, H12: MEd = 12.3 × 4.8²/8 = 35.4 kNm/m, d = 175 − 25 − 12/2 = 144 mm,
// K = 0.057, z ≈ 0.95 d, As,req ≈ 595 mm²/m, As,min = 216 mm²/m (eq. 9.1N); H12 @ 175 (646 mm²/m) provided.
{ const fl = W.flexure({ M: 12.3 * 4.8 ** 2 / 8, h: 175, c: 25, fck: 30, fyk: 500, phi: 12 });
  near(12.3 * 4.8 ** 2 / 8, 35.4, 0.05, 'Example 3.1 MEd'); near(fl.d, 144, 1e-9, 'Example 3.1 d'); near(fl.K, 0.057, 0.0005, 'Example 3.1 K'); near(fl.z, 0.95 * 144, 0.5, 'Example 3.1 z (0.947 d by the formula)');
  near(fl.AsReq, 595, 3, 'Example 3.1 As,req (597 with z = 0.947 d)'); near(fl.AsMin, 216, 1.5, 'Example 3.1 As,min'); assert.ok(1000 * Math.PI * 36 / 175 >= fl.AsReq, 'H12 @ 175 carries it'); near(1000 * Math.PI * 36 / 175, 646, 0.5, 'H12 @ 175'); }
near(W.fctmOf(30), 2.896, 0.001, 'fctm C30/37 Table 3.1'); near(W.fctmOf(60), 4.35, 0.01, 'fctm C60/75');
// lever arm below 0.95d and the K′ limit
{ const fl = W.flexure({ M: 150, h: 250, c: 40, fck: 30, phi: 16 }); near(fl.z, (fl.d / 2) * (1 + Math.sqrt(1 - 3.53 * fl.K)), 1e-9, 'z'); assert.ok(fl.z < 0.95 * fl.d); assert.ok(W.flexure({ M: 400, h: 250, c: 40, fck: 30, phi: 16 }).over); }
// VRd,c eq. 6.2a/b by hand: d 300, ρ 0.5%, C30: k = 1.816, v = 0.12 k (100 × 0.005 × 30)^⅓ = 0.5376 MPa
{ const v = W.vrdc(300, 1500, 30); near(v.k, 1 + Math.sqrt(2 / 3), 1e-9, 'k'); near(v.v, 0.12 * v.k * Math.cbrt(15), 1e-9, 'vRd,c'); near(v.V, v.v * 300, 1e-9, 'VRd,c kN/m');
  const lo = W.vrdc(300, 10, 30); near(lo.v, 0.035 * lo.k ** 1.5 * Math.sqrt(30), 1e-9, 'vmin'); }
// Table 7.3N (wk 0.3 mm)
near(W.crackSpacing(150), 300, 0, '7.3N ≤ 160'); near(W.crackSpacing(220), 225, 1e-9, '7.3N interpolated'); near(W.crackSpacing(360), 50, 0, '7.3N 360'); assert.strictEqual(W.crackSpacing(400), 0);
// anchorage cl. 8.4: H12 at fyd in C30, good bond: fbd = 2.25 × 0.7 × 2.896/1.5 = 3.04, lb,rqd = 12/4 × 434.8/3.04 = 429 mm
near(W.lbRqd(12, 500 / 1.15, W.fctmOf(30), 1), (12 / 4) * (500 / 1.15) / (2.25 * 0.7 * W.fctmOf(30) / 1.5), 1e-9, 'lb,rqd'); near(W.lbRqd(12, 500 / 1.15, W.fctmOf(30), 1), 429, 1, 'lb,rqd value');
// the example wall: stem moment by hand, DA1-C1 governs: 1.35 Ka γ Hs³/6 + 1.5 Ka q Hs²/2
{ const d = W.design(W.example()), Ka = W.kaRankine(32, 0), Hs = 3.6, st = d.loc.find((l) => l.key === 'stem');
  assert.ok(d.ok && d.pass, 'example designs'); near(st.M, 1.35 * Ka * 19 * Hs ** 3 / 6 + 1.5 * Ka * 10 * Hs ** 2 / 2, 0.05, 'stem MEd');
  near(st.V, 1.35 * Ka * 19 * Hs ** 2 / 2 + 1.5 * Ka * 10 * Hs, 0.05, 'stem VEd'); near(st.Mqp, Ka * 19 * Hs ** 3 / 6, 0.05, 'stem Mqp (ψ2 = 0)');
  // DA1-C2: Ka on tan φ′d = tan 32° / 1.25
  const Ka2 = W.kaRankine(Math.atan(Math.tan(32 * Math.PI / 180) / 1.25) * 180 / Math.PI, 0), c2 = d.cases.find((c) => c.k === 'C2').ef.stem.M; near(c2, Ka2 * 19 * Hs ** 3 / 6 + 1.3 * Ka2 * 10 * Hs ** 2 / 2, 0.05, 'stem C2');
  for (const l of d.loc) { const c = l.ch; assert.ok(c.As >= Math.max(c.fl.AsReq, c.fl.AsMin) - 1e-9 && c.s <= Math.min(3 * l.h, 400) && c.s % 25 === 0 && c.shearOk && c.crackOk, l.key); }
  assert.ok(d.horiz.As * 2 >= Math.max(0.25 * d.AsV, 0.001 * 350 * 1000) - 1e-9 && d.horiz.s <= 400, '9.6.3'); assert.ok(d.AsV >= 0.002 * 350 * 1000 - 1e-9, '9.6.2'); assert.ok(d.cut > 0 && d.cut < 3.6, 'curtailment'); }
// toe by hand: no surcharge, uniform γG = 1.35 → bearing pressure is 1.35 × the characteristic trapezium; toe moment in closed form
{ const inp = { ...W.example(), q: '0', toeSoil: false, passive: 'none' }, r = W.analyse(inp), d = W.design(inp), ef = d.cases.find((c) => c.k === 'C1').ef;
  near(ef.qmax, 1.35 * (r.Vb / r.B) * (1 + 6 * r.e / r.B), 0.05, 'ULS toe pressure'); near(ef.qmin, 1.35 * (r.Vb / r.B) * (1 - 6 * r.e / r.B), 0.05, 'ULS heel pressure');
  const L = r.toe, q1 = ef.qmax, q2 = q1 + (ef.qmin - ef.qmax) * L / r.B, w0 = 1.35 * 24 * r.tb;
  near(ef.toe.M, q2 * L * L / 2 + (q1 - q2) * L * L / 3 - w0 * L * L / 2, 0.05, 'toe MEd');
  // heel: soil + slab down, trapezium up, measured from the back of the stem
  const x0 = r.toe + r.ts, Lh = r.heel, qa = q1 + (ef.qmin - q1) * x0 / r.B, wd = 1.35 * (24 * r.tb + 19 * r.Hs);
  near(ef.heel.M, wd * Lh * Lh / 2 - (qa * Lh * Lh / 2 + (ef.qmin - qa) * Lh * Lh / 3), 0.05, 'heel MEd'); }
// a gravity wall is not reinforced; an unstable wall is not designed
assert.strictEqual(W.design({ ...W.example(), kind: 'gravity' }).gravity, true);
{ const d = W.design({ ...W.example(), B: '1.6', toe: '0.5' }); assert.strictEqual(d.ok, false); assert.ok(/stability/.test(d.warnings[0])); }
// a thin, heavily loaded stem fails in bending or shear and says so
{ const d = W.design({ ...W.example(), ts: '0.15', tt: '0.15', B: '3.6', toe: '1.2' }); assert.ok(d.ok && !d.pass && d.fails.length); }
// a slender stem passes bending but is flagged by the span/depth rule (advisory: the deflection may be calculated instead)
{ const d = W.design({ ...W.example(), ts: '0.2', tt: '0.2', B: '3.6', toe: '1.2' }); assert.ok(d.ok && !d.ld.ok && d.warnings.some((x) => /7\.4\.2/.test(x))); }

// ---------- BS 8110-1:1997 ----------
// Table 3.8 published values of vc (fcu 25): d ≥ 400: 0.34, 0.40, 0.50, 0.57, 0.63, 0.72, 0.80, 0.91; d = 125: 0.45, 0.53, 0.67, 0.77, 0.84, 0.97, 1.06, 1.22
{ const ps = [0.15, 0.25, 0.5, 0.75, 1, 1.5, 2, 3], d400 = [0.34, 0.40, 0.50, 0.57, 0.63, 0.72, 0.80, 0.91], d125 = [0.45, 0.53, 0.67, 0.77, 0.84, 0.97, 1.06, 1.22];
  ps.forEach((p, k) => { near(W.vc8110(400, p * 4000, 25).v, d400[k], 0.006, `Table 3.8 d 400, ${p}%`); near(W.vc8110(125, p * 1250, 25).v, d125[k], 0.006, `Table 3.8 d 125, ${p}%`); });
  near(W.vc8110(400, 4000, 40).v, 0.63 * Math.cbrt(40 / 25), 0.006, 'Table 3.8 note: fcu 40'); near(W.vc8110(400, 4000, 50).v, W.vc8110(400, 4000, 40).v, 1e-12, 'fcu capped at 40'); }
// cl. 3.4.4.4 by hand: M 165 kNm/m, h 500, d 440, fcu 30, fy 500: K = 0.0284, z = 0.95 d, As = M / (0.87 fy z)
{ const fl = W.flexure8110({ M: 165, h: 500, d: 440, fcu: 30, fy: 500, phi: 16 }); near(fl.K, 165e6 / (1000 * 440 * 440 * 30), 1e-12, 'K'); near(fl.z, 0.95 * 440, 1e-9, 'z 0.95d');
  near(fl.AsReq, 165e6 / (0.87 * 500 * 418), 1e-6, 'As'); near(fl.AsMin, 650, 1e-9, 'Table 3.25 0.13% bh');
  const f2 = W.flexure8110({ M: 600, h: 500, d: 440, fcu: 30, fy: 500, phi: 16 }); near(f2.z, 440 * (0.5 + Math.sqrt(0.25 - f2.K / 0.9)), 1e-9, 'z below 0.95d'); assert.ok(W.flexure8110({ M: 1000, h: 500, d: 440, fcu: 30, phi: 16 }).over, 'K′ 0.156'); }
// cl. 3.12.8.4: lb = 0.87 × 500 × 16 / (4 × 0.5 √30) = 635 mm
near(W.lb8110(16, 500, 30), 635.3, 0.5, 'BS 8110 anchorage');
// the example wall to BS 8110: stem moment 1.4 × earth + 1.6 × surcharge
{ const d = W.design({ ...W.example(), code: 'bs8110' }), Ka = W.kaRankine(32, 0), Hs = 3.6, st = d.loc.find((l) => l.key === 'stem');
  assert.ok(d.ok && d.code === 'bs8110' && d.pass, 'BS 8110 example designs'); near(st.M, 1.4 * Ka * 19 * Hs ** 3 / 6 + 1.6 * Ka * 10 * Hs ** 2 / 2, 0.05, 'BS 8110 stem M');
  for (const l of d.loc) { const c = l.ch; assert.ok(c.As >= Math.max(c.fl.AsReq, 0.0013 * 1000 * l.h) - 1e-9 && c.shearOk && c.crackOk && c.s <= c.sCr + 1e-9, l.key); }
  const toeA = d.cases.find((c) => c.k === 'A' && !c.qHeel).ef, toeB = d.cases.find((c) => c.k === 'B' && !c.qHeel).ef; assert.ok(toeA.toe.M > toeB.toe.M, 'heavier dead load raises the toe moment'); }

console.log('WALL TESTS PASSED');

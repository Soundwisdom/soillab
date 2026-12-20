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

console.log('WALL TESTS PASSED');

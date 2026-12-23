// Bridge waterway: Ghana Road Design Guide (2023) section 13.7 (Bradley backwater, scour, riprap)
const assert = require('assert');
const B = require('../src/bridge.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const G = 9.81;

// section geometry: a 10 m wide, 2 m deep rectangle (vertical walls) and a V
{ const p = B.section([{ x: 0, z: 5 }, { x: 0.001, z: 0 }, { x: 10, z: 0 }, { x: 10.001, z: 5 }]); const s = B.props(p, 2, 0, 10.001); near(s.A, 20, 0.01, 'rectangle area'); near(s.T, 10, 0.01, 'top width'); near(s.P, 14, 0.01, 'wetted perimeter'); }
{ const p = B.section([{ x: 0, z: 2 }, { x: 4, z: 0 }, { x: 8, z: 2 }]); const s = B.props(p, 1, 0, 8); near(s.A, 2, 1e-9, 'V area (half depth)'); near(s.T, 4, 1e-9, 'V top width'); near(s.dmax, 1, 1e-9, 'V depth'); }
// normal stage of a wide rectangular channel: Q = (1/n) A R^(2/3) S^½
{ const pts = [{ x: 0, z: 10 }, { x: 0.01, z: 0 }, { x: 50, z: 0 }, { x: 50.01, z: 10 }]; const p = B.section(pts), b = { xL: 0, xR: 50.01 }, n = { nL: 0.035, nC: 0.035, nR: 0.035 };
  const WL = B.normalStage(p, 100, 0.001, b, n), A = 50 * WL, R = A / (50 + 2 * WL); near((A * R ** (2 / 3) * Math.sqrt(0.001)) / 0.035, 100, 0.05, 'Manning normal stage'); }
// digitised charts: Figure 13.81 base curves, Figure 13.82 σ, Figure 13.80 α2
near(B.kb(0.5, 'spill', 30), 1.147, 1e-9, 'Kb spill-through M 0.5'); near(B.kb(1, 'w90', 30), 0, 1e-9, 'Kb at M = 1'); assert.ok(B.kb(0.6, 'w90', 30) > B.kb(0.6, 'w30', 30) && B.kb(0.6, 'w30', 30) > B.kb(0.6, 'spill', 30), 'curve order');
near(B.kb(0.6, 'w90', 80), B.kb(0.6, 'spill', 80), 1e-12, 'over 60 m long: the lower curve for every abutment type');
near(B.sigma(1, 'single'), 1, 1e-12, 'σ = 1 at M = 1'); assert.ok(B.sigma(0.6, 'hpile') < B.sigma(0.6, 'single'), 'σ order');
near(B.alpha2(2.6, 1), 2.6, 1e-12, 'α2 = α1 at M = 1'); near(B.alpha2(2.6, 0.72), 2.13, 0.03, 'Figure 13.80 dashed example (α1 2.6 → α2 about 2.13)');
// Table 13.56
near(B.k2pier(0, 8), 1, 1e-12, 'K2 aligned'); near(B.k2pier(30, 8), 2.5, 1e-12, 'K2 30° L/a 8'); near(B.k2pier(45, 6), (2.3 + 3.3) / 2, 1e-12, 'K2 interpolated');
// fall velocity of 0.2 mm sand about 0.025 m/s (Figure 13.106 range)
assert.ok(B.fallVelocity(0.0002) > 0.018 && B.fallVelocity(0.0002) < 0.032);

// the worked example
const e = B.example(), r = B.check(e);
assert.ok(r.ok, 'example runs'); const d = r.d;
// bridge opening ratio and backwater by hand from the returned quantities
near(d.M, d.Qb / d.Q, 1e-9, 'M = Qb/Q'); near(d.Qa + d.Qb + d.Qc, d.Q, 1e-9, 'flow split');
near(d.Kstar, d.Kb + d.dKp + d.dKe, 1e-12, 'K* (eq. 13.123)'); near(d.dKp, d.sigma * B.PIERS.wall.slope * d.J, 1e-12, 'ΔKp = σ ΔK (eq. 13.122)');
near(d.h1, d.Kstar * d.alpha2 * d.Vn2 ** 2 / (2 * G) + d.alpha1 * ((d.An2 / d.A4) ** 2 - (d.An2 / d.A1) ** 2) * d.Vn2 ** 2 / (2 * G), 1e-5, 'eq. 13.114');
near(d.upWL, d.WL + d.h1, 1e-12, 'upstream level');
assert.ok(r.c && r.c.h1 > d.h1, 'the check flood makes more backwater'); assert.ok(r.gov === r.c, 'backwater judged at the check flood');
assert.ok(r.bwOk && r.fbOk && r.pass, 'example passes');
near(r.fb, 106.0 - d.upWL, 1e-12, 'freeboard');
// scour equations by hand
{ const s = r.sc; assert.ok(s.ok);
  near(s.y2live, s.y1 * (s.Q2 / d.Qch) ** (6 / 7) * (s.W1 / s.W2) ** s.k1, 1e-9, 'Laursen live-bed (eq. 13.142)');
  near(s.y2clear, (0.0077 * s.Q2 ** 2 / ((1.25 * 0.0008) ** (2 / 3) * s.W2 ** 2)) ** (3 / 7), 1e-9, 'clear-water (eq. 13.144)');
  const q = s.piers[0], raw = 2 * 1.0 * 1 * 1.1 * 1.0 ** 0.65 * q.y ** 0.35 * q.Fr ** 0.43; near(q.ys, Math.min(raw, 2.4 * 1.0), 1e-9, 'HEC-18 pier scour with the 2.4a cap');
  const a = s.abL; assert.ok(a.blocked); near(a.ys, a.ya * (2.27 * 0.55 * 1 * (a.L / a.ya) ** 0.43 * a.Fr ** 0.61 + 1), 1e-9, 'Froehlich (eq. 13.150)');
  near(s.d50pier, 0.692 * (1.5 * 1.7 * d.Vn2) ** 2 / (1.65 * 2 * G), 1e-9, 'pier riprap (eq. 13.156)');
  assert.ok(s.pierLevel < Math.min(...d.piers.map((p) => p.zb)), 'scour level below the bed'); }
// shortest opening: meets the limit, and 2 m shorter does not
{ const s = B.shortestOpening(e); assert.ok(s); assert.ok(s.r.gov.h1 <= 0.5 + 1e-9);
  const t = B.check({ ...e, aL: String(s.aL + 1), aR: String(s.aR - 1) }); assert.ok(t.gov.h1 > 0.5, 'one step shorter fails'); assert.ok(s.soffit >= s.r.d.upWL + 1.5 - 1e-9); }
// a short opening fails and warns of pressure flow when the soffit is low
{ const t = B.check({ ...e, aL: '100', aR: '126', soffit: '104.0' }); assert.ok(!t.bwOk && t.pressure && !t.pass); }
// missing data
assert.strictEqual(B.check({ points: [] }).ok, false); assert.strictEqual(B.check({ ...e, Q: '', Qc: '' }).ok, false);
assert.strictEqual(B.check({ ...e, D50: '' }).sc.ok, false);
console.log('bridge tests passed');
